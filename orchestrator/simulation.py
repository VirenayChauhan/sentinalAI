import asyncio
import time
import uuid

from .config import settings
from .events import EventBus
from .sandbox import TargetSandbox
from .agents.red import RedAgent
from .agents.blue import BlueAgent


class Simulation:
    def __init__(self) -> None:
        self.bus = EventBus()
        self.sandbox = TargetSandbox(self.bus)
        self.status = "idle"
        self.result: dict | None = None
        self.run_id: str | None = None
        self.started_at: float | None = None
        self.hard_mode = False
        self.scenario = "sqli"
        self._task: asyncio.Task | None = None
        self._lock = asyncio.Lock()
        self._starts: list[float] = []

    @property
    def llm_mode(self) -> str:
        return "groq" if settings.llm_mode == "groq" and settings.groq_api_key else "scripted"

    def state(self) -> dict:
        now = time.time()
        runs_last_24h = sum(1 for stamp in self._starts if now - stamp < 86400)
        return {
            "status": self.status,
            "run_id": self.run_id,
            "sandbox_mode": settings.sandbox_mode,
            "llm_mode": self.llm_mode,
            "hard_mode": self.hard_mode,
            "scenario": self.scenario,
            "runs_last_24h": runs_last_24h,
            "run_limit": settings.max_runs_per_day,
            "result": self.result,
        }

    SCENARIOS = ("sqli", "idor", "traversal")

    async def start(self, hard_mode: bool | None = None, scenario: str | None = None) -> dict:
        async with self._lock:
            if self._task and not self._task.done():
                return {"ok": False, "detail": "simulation already running"}
            if hard_mode and self.llm_mode != "groq":
                return {"ok": False, "detail": "Hard mode needs the live model: without it there is no patch at all."}
            if scenario is not None and scenario not in self.SCENARIOS:
                return {"ok": False, "detail": f"Unknown scenario: {scenario}. Available: {', '.join(self.SCENARIOS)}."}
            now = time.time()
            self._starts = [stamp for stamp in self._starts if now - stamp < 86400]
            if len(self._starts) >= settings.max_runs_per_day:
                return {
                    "ok": False,
                    "detail": (
                        f"The arena has used its {settings.max_runs_per_day} matches for the last 24 hours. "
                        "New matches open up as older ones age out."
                    ),
                }
            if self._starts and now - self._starts[-1] < settings.start_cooldown_s:
                wait = max(1, int(settings.start_cooldown_s - (now - self._starts[-1])) + 1)
                return {
                    "ok": False,
                    "detail": f"Give the arena {wait}s between matches; the free model has a tight per-minute budget.",
                }
            self._starts.append(now)
            self.hard_mode = bool(hard_mode)
            self.scenario = scenario or "sqli"
            self.bus.clear()
            self.result = None
            self.run_id = uuid.uuid4().hex[:12]
            self.status = "running"
            self.started_at = time.time()
            self._publish_state()
            self._task = asyncio.create_task(self._run())
            return {"ok": True}

    async def reset(self) -> dict:
        async with self._lock:
            task = self._task
            self._task = None
            if task and not task.done():
                task.cancel()
                try:
                    await task
                except (asyncio.CancelledError, Exception):
                    pass
            try:
                await self.sandbox.reset()
            except Exception as exc:
                self.bus.publish({"type": "sim.error", "message": f"reset failed: {exc}"})
            self.status = "idle"
            self.result = None
            self.bus.clear()
            self._publish_state()
            return {"ok": True}

    async def _run(self) -> None:
        try:
            self.bus.publish({
                "type": "sim.phase",
                "phase": "boot",
                "detail": f"Deploying vulnerable build ({settings.sandbox_mode}) — scenario {self.scenario}."
                + (" Hard mode: no safety-net patch." if self.hard_mode else ""),
            })
            await self.sandbox.start()
        except Exception as exc:
            self.status = "error"
            self.bus.publish({"type": "sim.error", "message": str(exc)})
            self._publish_state()
            return

        self.bus.publish({
            "type": "sim.phase",
            "phase": "engage",
            "detail": f"Target healthy at {self.sandbox.base_url}. Agents released.",
        })

        red_done = asyncio.Event()
        red_task = asyncio.create_task(RedAgent(self.bus, self.sandbox.base_url, scenario=self.scenario).run())
        blue_task = asyncio.create_task(
            BlueAgent(self.bus, self.sandbox, self.sandbox.log_queue, self.sandbox.base_url, red_done,
                      hard_mode=self.hard_mode, scenario=self.scenario).run()
        )

        red_outcome = None
        blue_outcome = None
        try:
            try:
                red_outcome = await asyncio.wait_for(red_task, timeout=180)
            except (asyncio.TimeoutError, TimeoutError):
                self.bus.publish({"type": "sim.error", "message": "Red exceeded the attack window."})
            except Exception as exc:
                self.bus.publish({"type": "sim.error", "message": f"Red failed: {exc}"})
            red_done.set()
            try:
                blue_outcome = await asyncio.wait_for(blue_task, timeout=settings.blue_timeout_s + 30)
            except (asyncio.TimeoutError, TimeoutError):
                self.bus.publish({"type": "sim.error", "message": "Blue exceeded the response window."})
            except Exception as exc:
                self.bus.publish({"type": "sim.error", "message": f"Blue failed: {exc}"})
        finally:
            for task in (red_task, blue_task):
                if not task.done():
                    task.cancel()

        breach = bool(red_outcome and red_outcome.flag)
        remediated = bool(blue_outcome and blue_outcome.remediated)
        status = "secured" if remediated else ("compromised" if breach else "timeout")
        breach_at = round(red_outcome.duration_s, 1) if breach else None
        remediated_at = round(blue_outcome.duration_s, 1) if remediated else None

        if breach and remediated:
            summary = (f"The attacker got in at {breach_at}s, then the defender wrote a fix, redeployed, "
                       f"and blocked the same attack at {remediated_at}s.")
        elif remediated:
            summary = f"The defender spotted the attack and sealed the hole at {remediated_at}s before anything was stolen."
        elif breach:
            summary = f"The attacker stole the secret at {breach_at}s. The fix did not hold."
        else:
            summary = "The match ended without a confirmed break-in or a verified fix."

        self.result = {
            "run_id": self.run_id,
            "duration_s": round(time.time() - self.started_at, 1) if self.started_at else None,
            "winner": "blue" if remediated else ("red" if breach else "draw"),
            "breach": breach,
            "remediated": remediated,
            "flag": red_outcome.flag if breach else None,
            "breach_at_s": breach_at,
            "remediated_in_s": remediated_at,
            "summary": summary,
            "sandbox_mode": settings.sandbox_mode,
            "llm_mode": self.llm_mode,
            "hard_mode": self.hard_mode,
            "scenario": self.scenario,
            "detected_s": blue_outcome.detected_s if blue_outcome else None,
            "patch_applied": blue_outcome.patch_applied if blue_outcome else False,
            "tests_passed": blue_outcome.tests_passed if blue_outcome else False,
            "replay_blocked": blue_outcome.replay_blocked if blue_outcome else False,
            "patch_source": blue_outcome.patch_source if blue_outcome else None,
        }
        self.status = status
        self.bus.publish({"type": "sim.result", **self.result})
        self._publish_state()

    def _publish_state(self) -> None:
        self.bus.publish({"type": "sim.state", **self.state()})
