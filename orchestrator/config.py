import os
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv() -> None:
    env_path = ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()


@dataclass(frozen=True)
class Settings:
    sandbox_mode: str = os.environ.get("SANDBOX_MODE", "docker")
    llm_mode: str = os.environ.get("LLM_MODE", "groq")
    groq_api_key: str = os.environ.get("GROQ_API_KEY", "")
    groq_model: str = os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b")
    target_port: int = int(os.environ.get("TARGET_PORT", "8001"))
    target_image: str = "sentinel-target:latest"
    target_container: str = "sentinel-target"
    red_max_steps: int = int(os.environ.get("RED_MAX_STEPS", "24"))
    red_step_delay_s: float = float(os.environ.get("RED_STEP_DELAY_S", "0.6"))
    blue_triage_delay_s: float = float(os.environ.get("BLUE_TRIAGE_DELAY_S", "2.5"))
    blue_timeout_s: int = int(os.environ.get("BLUE_TIMEOUT_S", "210"))
    simulation_timeout_s: int = int(os.environ.get("SIMULATION_TIMEOUT_S", "180"))
    # Free-tier Groq and the free Render instance cannot absorb unlimited matches.
    max_runs_per_day: int = int(os.environ.get("MAX_RUNS_PER_DAY", "40"))
    start_cooldown_s: float = float(os.environ.get("START_COOLDOWN_S", "30"))


settings = Settings()
