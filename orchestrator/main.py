from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect

import os

from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .simulation import Simulation

app = FastAPI(title="SentinelArena Orchestrator", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

simulation = Simulation()


@app.get("/")
def root():
    return {"service": "sentinel-orchestrator", "ws": "/ws", "state": "/api/simulation/state"}


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "sandbox_mode": settings.sandbox_mode,
        "llm_mode": simulation.llm_mode,
        "commit": os.environ.get("RENDER_GIT_COMMIT", "dev")[:7],
    }


@app.get("/api/simulation/state")
def state():
    return simulation.state()


@app.get("/api/simulation/events")
def events(limit: int = 200):
    return {"events": simulation.bus.history[-limit:]}


@app.post("/api/simulation/start")
async def start(request: Request):
    body = {}
    try:
        body = await request.json()
    except Exception:
        pass
    hard = body.get("hard_mode") if isinstance(body, dict) else None
    scenario = body.get("scenario") if isinstance(body, dict) else None
    return await simulation.start(
        hard_mode=bool(hard) if hard is not None else None,
        scenario=scenario if isinstance(scenario, str) else None,
    )


@app.post("/api/simulation/reset")
async def reset():
    return await simulation.reset()


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    queue = simulation.bus.subscribe()
    try:
        await websocket.send_json({"type": "sim.state", **simulation.state()})
        for event in list(simulation.bus.history):
            await websocket.send_json(event)
        while True:
            event = await queue.get()
            await websocket.send_json(event)
    except WebSocketDisconnect:
        pass
    finally:
        simulation.bus.unsubscribe(queue)
