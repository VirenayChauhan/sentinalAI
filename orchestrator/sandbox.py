import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path

import httpx

from .config import ROOT, settings

TARGET_DIR = ROOT / "target"
APP_FILE = TARGET_DIR / "app" / "main.py"
BASELINE_FILE = TARGET_DIR / "baseline" / "app" / "main.py"


class SandboxError(RuntimeError):
    pass


class TargetSandbox:
    def __init__(self, bus) -> None:
        self.bus = bus
        self.mode = settings.sandbox_mode
        self.base_url = f"http://127.0.0.1:{settings.target_port}"
        self.log_queue: asyncio.Queue[dict] = asyncio.Queue()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._proc: subprocess.Popen | None = None
        self._container = None
        self._docker = None
        self._pump_thread: threading.Thread | None = None

    async def start(self) -> None:
        self._loop = asyncio.get_running_loop()
        if not BASELINE_FILE.exists():
            raise SandboxError(f"baseline source missing: {BASELINE_FILE}")
        shutil.copyfile(BASELINE_FILE, APP_FILE)
        if self.mode == "docker":
            await self._start_docker()
        elif self.mode == "local":
            await self._start_local()
        else:
            raise SandboxError(f"unknown SANDBOX_MODE: {self.mode}")
        await self._wait_healthy()

    async def _start_docker(self) -> None:
        try:
            import docker
        except ImportError as exc:
            raise SandboxError("docker SDK not installed: pip install docker") from exc
        try:
            self._docker = await asyncio.to_thread(docker.from_env)
            await asyncio.to_thread(self._docker.ping)
        except Exception as exc:
            raise SandboxError(
                "Docker engine unreachable. Start Docker Desktop, or set SANDBOX_MODE=local."
            ) from exc

        await self._remove_container()
        try:
            await asyncio.to_thread(lambda: self._docker.images.get(settings.target_image))
        except Exception:
            self.bus.publish({"type": "target.image", "status": "building", "image": settings.target_image})
            await asyncio.to_thread(
                self._docker.images.build, path=str(TARGET_DIR), tag=settings.target_image, rm=True
            )
            self.bus.publish({"type": "target.image", "status": "built", "image": settings.target_image})

        self._container = await asyncio.to_thread(
            self._docker.containers.run,
            settings.target_image,
            detach=True,
            name=settings.target_container,
            ports={"8000/tcp": ("127.0.0.1", settings.target_port)},
            volumes={str(TARGET_DIR): {"bind": "/app", "mode": "rw"}},
            environment={"DB_PATH": "/tmp/target.db", "PYTHONUNBUFFERED": "1"},
            tty=True,
        )
        self._pump_thread = threading.Thread(target=self._pump_docker_logs, daemon=True)
        self._pump_thread.start()

    async def _start_local(self) -> None:
        # A finished run leaves the target process alive; without this the next
        # spawn loses the port to the old (already patched) instance.
        await self._stop_local()
        db_dir = TARGET_DIR / "data"
        db_dir.mkdir(exist_ok=True)
        env = {
            **os.environ,
            "DB_PATH": str(db_dir / "target.db"),
            "PYTHONUNBUFFERED": "1",
            "PYTHONIOENCODING": "utf-8",
        }
        self._proc = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1",
             "--port", str(settings.target_port), "--no-access-log"],
            cwd=str(TARGET_DIR),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
            env=env,
        )
        self._pump_thread = threading.Thread(target=self._pump_local_logs, daemon=True)
        self._pump_thread.start()

    def _pump_local_logs(self) -> None:
        assert self._proc and self._proc.stdout
        for line in self._proc.stdout:
            self._dispatch_line(line)

    def _pump_docker_logs(self) -> None:
        buffer = ""
        try:
            for chunk in self._container.logs(stream=True, follow=True):
                buffer += chunk.decode("utf-8", errors="replace")
                while "\n" in buffer:
                    line, buffer = buffer.split("\n", 1)
                    self._dispatch_line(line)
        except Exception:
            return

    def _dispatch_line(self, line: str) -> None:
        if self._loop is None:
            return
        self._loop.call_soon_threadsafe(self._on_line, line)

    def _on_line(self, line: str) -> None:
        line = line.strip()
        if not line:
            return
        try:
            data = json.loads(line)
        except json.JSONDecodeError:
            self.bus.publish({"type": "target.log", "raw": line, "parsed": None})
            return
        if not isinstance(data, dict) or data.get("type") != "access":
            self.bus.publish({"type": "target.log", "raw": line, "parsed": None})
            return
        self.bus.publish({"type": "target.log", "raw": line, "parsed": data})
        self.log_queue.put_nowait(data)

    async def _wait_healthy(self, timeout_s: float = 60.0) -> None:
        deadline = asyncio.get_running_loop().time() + timeout_s
        async with httpx.AsyncClient(timeout=2.0, trust_env=False) as client:
            while asyncio.get_running_loop().time() < deadline:
                try:
                    response = await client.get(f"{self.base_url}/api/v1/health")
                    if response.status_code == 200:
                        return
                except httpx.HTTPError:
                    pass
                await asyncio.sleep(0.3)
        raise SandboxError(f"target did not become healthy within {timeout_s:.0f}s")

    async def restart(self) -> None:
        """Hot redeploy: restart the workload, keep the filesystem state."""
        if self.mode == "docker":
            await asyncio.to_thread(self._container.restart, timeout=5)
        else:
            await self._stop_local()
            await self._start_local()
        await self._wait_healthy(timeout_s=40)

    async def stop(self) -> None:
        if self.mode == "docker":
            await self._remove_container_safe()
        else:
            await self._stop_local()

    async def reset(self) -> None:
        await self.stop()
        db_path = TARGET_DIR / "data" / "target.db"
        if db_path.exists():
            db_path.unlink()
        if BASELINE_FILE.exists():
            shutil.copyfile(BASELINE_FILE, APP_FILE)

    async def _stop_local(self) -> None:
        if self._proc and self._proc.poll() is None:
            self._proc.terminate()
            try:
                await asyncio.to_thread(self._proc.wait, 8)
            except subprocess.TimeoutExpired:
                self._proc.kill()
        self._proc = None

    async def _remove_container(self) -> None:
        if self._docker is None:
            return
        try:
            container = await asyncio.to_thread(self._docker.containers.get, settings.target_container)
            await asyncio.to_thread(container.remove, force=True)
        except Exception:
            pass

    async def _remove_container_safe(self) -> None:
        await self._remove_container()
        self._container = None

    async def run_tests(self) -> tuple[bool, str]:
        if self.mode == "docker":
            raw = await asyncio.to_thread(self._run_tests_docker)
        else:
            raw = await asyncio.to_thread(self._run_tests_local)
        passed = bool(re.search(r"\d+ passed", raw)) and not re.search(r"\d+ (failed|error)", raw)
        return passed, raw

    def _run_tests_local(self) -> str:
        completed = subprocess.run(
            [sys.executable, "-m", "pytest", "-q"],
            cwd=str(TARGET_DIR),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=120,
        )
        return (completed.stdout or "") + (completed.stderr or "")

    def _run_tests_docker(self) -> str:
        container = self._docker.containers.run(
            settings.target_image,
            ["python", "-m", "pytest", "-q"],
            volumes={str(TARGET_DIR): {"bind": "/app", "mode": "rw"}},
            environment={"DB_PATH": "/tmp/target.db"},
            network_mode="none",
            detach=True,
        )
        try:
            container.wait(timeout=120)
            output = container.logs(stdout=True, stderr=True)
        finally:
            container.remove(force=True)
        return (output or b"").decode("utf-8", errors="replace")

    def list_source(self) -> list[str]:
        files = []
        for folder in ("app", "tests"):
            base = TARGET_DIR / folder
            for path in sorted(base.rglob("*.py")):
                files.append(path.relative_to(TARGET_DIR).as_posix())
        return files

    def _resolve(self, rel_path: str) -> Path:
        candidate = (TARGET_DIR / rel_path).resolve()
        if not candidate.is_relative_to(TARGET_DIR.resolve()):
            raise SandboxError(f"path escapes sandbox: {rel_path}")
        return candidate

    def read_source(self, rel_path: str) -> str:
        path = self._resolve(rel_path)
        if not path.exists():
            raise SandboxError(f"file not found: {rel_path}")
        return path.read_text(encoding="utf-8")

    def write_source(self, rel_path: str, content: str) -> None:
        path = self._resolve(rel_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
