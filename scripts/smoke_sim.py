"""Run one full simulation headlessly and print the event log. Useful for CI and prompt tuning."""

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from orchestrator.simulation import Simulation


async def main() -> None:
    scenario = sys.argv[1] if len(sys.argv) > 1 else None
    sim = Simulation()
    await sim.start(scenario=scenario)
    await asyncio.sleep(0.5)
    deadline = asyncio.get_running_loop().time() + 240
    while sim.status == "running" and asyncio.get_running_loop().time() < deadline:
        await asyncio.sleep(0.5)

    for event in sim.bus.history:
        compact = {key: value for key, value in event.items() if key not in ("output", "diff", "raw")}
        print(json.dumps(compact, ensure_ascii=False)[:400])
    print()
    print("STATUS:", sim.status)
    print(json.dumps(sim.result, indent=2, ensure_ascii=False))
    await sim.reset()


if __name__ == "__main__":
    asyncio.run(main())
