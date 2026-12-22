"""Benchmark the live model across the three arena scenarios, honestly.

Runs N matches per scenario against a *local* sandbox using the configured LLM
(default groq), collects the run scorecard, and prints a summary suitable for
citation. Rules baked in:

- Never points at a hosted arena server; it drives the Simulation in-process.
- Refuses to run without a Groq key (LLM_MODE=groq with GROQ_API_KEY).
- Runs in which the model silently fell back to the rehearsed chain
  (rate-limit or error mid-run) are excluded from the headline stats and
  reported separately as "degraded".
- Output: raw JSON per run + aggregate stats, written to --out. The secret
  flag is stripped from the output.

Usage:
    SANDBOX_MODE=local LLM_MODE=groq GROQ_API_KEY=gsk_... python scripts/bench.py \
        --scenario all --n 25 --cooldown 60 --out benchmark.json
"""

import argparse
import asyncio
import json
import statistics
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from orchestrator.config import settings
from orchestrator.simulation import Simulation

DEGRADED_MARKERS = ("Falling back", "Model link degraded")


async def one(scenario: str, cooldown: float, deadline_s: float) -> dict:
    await asyncio.sleep(cooldown)
    sim = Simulation()
    started = asyncio.get_running_loop().time()
    await sim.start(scenario=scenario)
    deadline = started + deadline_s
    while sim.status == "running" and asyncio.get_running_loop().time() < deadline:
        await asyncio.sleep(0.5)
    result = dict(sim.result or {})
    result.pop("flag", None)
    history = sim.bus.history
    result["llm_degraded"] = any(
        any(marker in str(event.get("text", "")) for marker in DEGRADED_MARKERS)
        for event in history
    )
    result.setdefault("scenario", scenario)
    await sim.reset()
    return result


def summarize(rows: list[dict]) -> dict:
    clean = [r for r in rows if not r.get("llm_degraded")]
    degraded = len(rows) - len(clean)
    if not clean:
        return {"n": 0, "degraded": degraded}
    detected = [r["detected_s"] for r in clean if r.get("detected_s") is not None]
    llm_patched = sum(1 for r in clean if r.get("patch_source") == "llm")
    return {
        "n": len(clean),
        "degraded_excluded": degraded,
        "blue_wins": sum(1 for r in clean if r.get("winner") == "blue"),
        "breached": sum(1 for r in clean if r.get("breach")),
        "remediated": sum(1 for r in clean if r.get("remediated")),
        "replay_blocked": sum(1 for r in clean if r.get("replay_blocked")),
        "tests_passed": sum(1 for r in clean if r.get("tests_passed")),
        "llm_authored_patch": llm_patched,
        "safety_net_patch": sum(1 for r in clean if r.get("patch_source") == "canonical"),
        "median_detected_s": round(statistics.median(detected), 2) if detected else None,
    }


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scenario", default="all", choices=("sqli", "idor", "traversal", "all"))
    parser.add_argument("--n", type=int, default=25, help="runs per scenario (default 25)")
    parser.add_argument("--cooldown", type=float, default=60.0,
                        help="seconds between runs, to stay under Groq free-tier limits (default 60)")
    parser.add_argument("--deadline", type=float, default=300.0, help="per-run timeout in seconds")
    parser.add_argument("--out", default="benchmark.json")
    args = parser.parse_args()

    if settings.llm_mode != "groq" or not settings.groq_api_key:
        sys.exit("Refusing to benchmark: set LLM_MODE=groq and GROQ_API_KEY (live model), "
                 "otherwise the runs fall back to rehearsed traces and prove nothing.")

    scenarios = ("sqli", "idor", "traversal") if args.scenario == "all" else (args.scenario,)
    rows: list[dict] = []
    for scenario in scenarios:
        for i in range(1, args.n + 1):
            row = await one(scenario, args.cooldown, args.deadline)
            rows.append(row)
            print(f"{scenario} {i}/{args.n}: winner={row.get('winner')} "
                  f"detected_s={row.get('detected_s')} replay_blocked={row.get('replay_blocked')} "
                  f"patch_source={row.get('patch_source')} degraded={row['llm_degraded']}", flush=True)

    summary = {s: summarize([r for r in rows if r.get("scenario") == s]) for s in scenarios}
    summary["overall"] = summarize(rows)
    report = {"model": settings.groq_model, "scenario_count": args.n,
              "per_scenario": summary, "runs": rows}
    Path(args.out).write_text(json.dumps(report, indent=2))
    print("\n=== benchmark summary (degraded runs excluded) ===")
    for name, stats in summary.items():
        print(name, json.dumps(stats))
    print(f"\nRaw report written to {args.out}")


if __name__ == "__main__":
    asyncio.run(main())
