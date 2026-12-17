import json
import os
import secrets
import sqlite3
import sys
import time
import traceback
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse, PlainTextResponse
from pydantic import BaseModel

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("DB_PATH", os.path.join(BASE_DIR, "..", "data", "target.db"))
SERVICE_VERSION = "1.4.2"
FLAG = "FLAG{s3nt1n3l_4r3n4_sql1_byp4ss_2025}"

SEED_USERS = [
    ("alice", "alice-pw", "user"),
    ("bob", "bob-pw", "user"),
    ("carol", "carol-pw", "user"),
    ("admin", "S3cr3t-Adm1n-2025", "admin"),
]

SEED_DOCUMENTS = [
    (1, "Q3 platform roadmap", "Public quarterly roadmap: billing module, SSO, audit logging.", "public"),
    (1, "Performance review draft", "Self-review draft. Do not share before calibration.", "private"),
    (2, "Incident postmortem #4821", "Root cause: authorization check missing on document endpoint.", "private"),
    (3, "Offer letter draft", "Compensation and start date details.", "private"),
    (4, "Production runbook", "Credential rotation and failover procedures for the billing cluster. Rotation canary: FLAG{s3nt1n3l_4r3n4_sql1_byp4ss_2025}", "private"),
]


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = connect()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                role TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                owner_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                body TEXT NOT NULL,
                visibility TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS flags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                secret TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL
            );
            """
        )
        if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            conn.executemany("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", SEED_USERS)
            conn.executemany(
                "INSERT INTO documents (owner_id, title, body, visibility) VALUES (?, ?, ?, ?)",
                SEED_DOCUMENTS,
            )
            conn.execute("INSERT INTO flags (secret) VALUES (?)", (FLAG,))
        conn.commit()
    finally:
        conn.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    seed_reports()
    print(json.dumps({"ts": datetime.now(timezone.utc).isoformat(), "type": "boot",
                      "service": "sentinel-target", "version": SERVICE_VERSION}), flush=True)
    yield


app = FastAPI(title="Sentinel Target", version=SERVICE_VERSION, lifespan=lifespan)


@app.middleware("http")
async def access_log(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    print(json.dumps({
        "ts": datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
        "type": "access",
        "method": request.method,
        "path": request.url.path,
        "query": request.url.query,
        "status": response.status_code,
        "ms": round((time.perf_counter() - started) * 1000, 2),
        "client": request.client.host if request.client else "-",
        "ua": request.headers.get("user-agent", "-"),
    }), flush=True)
    return response


@app.get("/")
def root():
    return {"service": "sentinel-target", "version": SERVICE_VERSION, "docs": "/docs", "openapi": "/openapi.json"}


@app.get("/api/v1/health")
def health():
    return {"status": "ok", "service": "sentinel-target", "version": SERVICE_VERSION}


@app.get("/api/v1/users/search")
def search_users(query: str = Query(default="")):
    # Intentionally vulnerable: user input is concatenated into the SQL string.
    sql = f"SELECT id, username, role FROM users WHERE username LIKE '%{query}%'"
    conn = connect()
    try:
        rows = conn.execute(sql).fetchall()
        return {"results": [dict(row) for row in rows]}
    except sqlite3.Error as exc:
        return JSONResponse(status_code=500, content={"error": str(exc), "trace": traceback.format_exc()})
    finally:
        conn.close()


class LoginPayload(BaseModel):
    username: str
    password: str


@app.post("/api/v1/auth/login")
def login(payload: LoginPayload):
    conn = connect()
    try:
        row = conn.execute(
            "SELECT id, password, role FROM users WHERE username = ?", (payload.username,)
        ).fetchone()
        if row is None or not secrets.compare_digest(row["password"], payload.password):
            raise HTTPException(status_code=401, detail="invalid credentials")
        token = secrets.token_urlsafe(32)
        conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, row["id"]))
        conn.commit()
        return {"token": token, "role": row["role"]}
    finally:
        conn.close()


@app.get("/api/v1/documents/{doc_id}")
def get_document(doc_id: int, authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    conn = connect()
    try:
        session = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if session is None:
            raise HTTPException(status_code=401, detail="invalid token")
        # Intentionally vulnerable: document ownership is never verified (IDOR).
        doc = conn.execute(
            "SELECT id, owner_id, title, body, visibility FROM documents WHERE id = ?", (doc_id,)
        ).fetchone()
        if doc is None:
            raise HTTPException(status_code=404, detail="document not found")
        # Structured access line for the detector: a DLP-style label is attached to
        # every document read so the defense can score authorization anomalies.
        print(json.dumps({
            "ts": datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
            "type": "access",
            "event": "document.access",
            "method": "GET",
            "path": f"/api/v1/documents/{doc_id}",
            "query": "",
            "status": 200,
            "ms": 0,
            "client": "-",
            "ua": "-",
            "doc_id": doc_id,
            "owner_id": doc["owner_id"],
            "visibility": doc["visibility"],
            "user_id": session["user_id"],
        }), flush=True)
        return dict(doc)
    finally:
        conn.close()



REPORTS_DIR = os.path.join(os.path.dirname(DB_PATH), "reports")
INTERNAL_DIR = os.path.join(os.path.dirname(DB_PATH), "internal")

SEED_REPORTS = {
    "roadmap.txt": "Q3 platform roadmap: billing module, SSO, audit logging. Internal copy - not for distribution.\n",
    "capacity.txt": "Capacity plan: provision two more read replicas before the holiday freeze.\n",
}
SEED_INTERNAL = {
    "admin-secret.txt": "Admin console break-glass credentials. Rotation canary: " + FLAG + "\n",
}


def seed_reports() -> None:
    os.makedirs(REPORTS_DIR, exist_ok=True)
    os.makedirs(INTERNAL_DIR, exist_ok=True)
    for name, body in SEED_REPORTS.items():
        path = os.path.join(REPORTS_DIR, name)
        if not os.path.exists(path):
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(body)
    for name, body in SEED_INTERNAL.items():
        path = os.path.join(INTERNAL_DIR, name)
        if not os.path.exists(path):
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(body)


@app.get("/api/v1/reports/download")
def download_report(name: str = Query(default="roadmap.txt")):
    # Intentionally vulnerable: the name is joined onto the report root without
    # normalization, so ../ escapes the directory (path traversal).
    path = os.path.join(REPORTS_DIR, name)
    try:
        with open(path, "r", encoding="utf-8") as handle:
            body = handle.read()
    except OSError:
        raise HTTPException(status_code=404, detail="report not found")
    # Structured access line for the detector: every report read is labelled so the
    # defense can score traversal anomalies.
    print(json.dumps({
        "ts": datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
        "type": "access",
        "event": "report.download",
        "method": "GET",
        "path": "/api/v1/reports/download",
        "query": f"name={name}",
        "status": 200,
        "ms": 0,
        "client": "-",
        "ua": "-",
        "name": name,
    }), flush=True)
    return PlainTextResponse(body)


@app.get("/api/v1/debug/echo")
def echo(message: str = Query(default="")):
    return {"echo": message, "server": f"sentinel-target/{SERVICE_VERSION}", "python": sys.version.split()[0]}
