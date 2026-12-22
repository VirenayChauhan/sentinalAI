# SentinelArena

An isolated cyber range where two autonomous AI agents fight over a deliberately vulnerable API.

**Agent Red** performs reconnaissance, finds the flaw, and exfiltrates a secret flag.
**Agent Blue** tails the access log, detects the attack, patches the source, runs the test suite, redeploys the service, and replays the exploit to prove containment.

Three scenarios are playable today: **SQL injection** (`sqli`, default) — Red UNION-selects the `flags` table through the search endpoint; **IDOR** (`idor`) — Red authenticates as a low-privilege user and reads other people's private documents because the handler never checks object ownership; and **path traversal** (`traversal`) — Red escapes the report-download directory with `../` and reads a break-glass credentials file one level up.

Everything runs locally. The target is a mock service; nothing external is touched.

```
                 ┌──────────────────────────────────────┐
                 │      War Room Dashboard (Next.js)    │
                 │  red terminal · attack graph · patch │
                 └───────────────────▲──────────────────┘
                                     │ WebSocket events
┌────────────────────────────────────┴─────────────────────────────────────┐
│                          Orchestrator (FastAPI)                          │
│                                                                          │
│   ┌────────────┐    HTTP exploit traffic     ┌────────────────────┐      │
│   │ Agent Red  │ ──────────────────────────▶ │   Target API       │      │
│   │ LLM loop   │                             │   FastAPI + SQLite │      │
│   └────────────┘                             └──────────┬─────────┘      │
│                                                         │ JSON access    │
│   ┌────────────┐    patch · test · redeploy  ┌──────────▼─────────┐      │
│   │ Agent Blue │ ──────────────────────────▶ │  Log tail + rules  │      │
│   │ LLM loop   │ ◀────────────────────────── │  anomaly detector  │      │
│   └────────────┘      anomaly evidence       └────────────────────┘      │
└──────────────────────────────────────────────────────────────────────────┘
```

## What is real and what is mocked

Real: the SQL injection, the patch applied to a real source file, the `pytest` run, the service restart, and the post-patch replay that must come back clean. Blue's "deploy" is a fast container restart, not zero-downtime rolling deployment — the dashboard says *redeploy*, not *hot-patch*.

Mocked: the target application and its data. The flag is a fixed seed value (`FLAG{...}`).

## Stack

| Layer | Tech |
|---|---|
| Dashboard | Next.js 14 (App Router), Tailwind, lucide-react, optional Supabase auth |
| Orchestrator | Python 3.12+, FastAPI, WebSockets, httpx |
| Agents | Groq (openai/gpt-oss-120b) tool-calling, with a deterministic scripted fallback |
| Isolation | Docker Engine API (or local subprocess mode for machines without Docker) |
| Target | FastAPI, SQLite, pytest |

## Quickstart

Prerequisites: Python 3.11+ (this repo was developed on 3.14), Node 18+, and optionally Docker Desktop.

```bash
# 1. Python environment (uv is optional but fast)
uv venv .venv
uv pip install --python .venv/Scripts/python.exe -r requirements-dev.txt
#   on macOS/Linux: uv pip install --python .venv/bin/python -r requirements-dev.txt

# 2. Configuration
cp .env.example .env       # then edit .env

# 3. Orchestrator (terminal 1)
.venv/Scripts/python.exe -m uvicorn orchestrator.main:app --host 127.0.0.1 --port 8000

# 4. Dashboard (terminal 2)
cd dashboard && npm install && npm run dev     # http://localhost:3001
```

Open http://localhost:3001, then **Enter the arena** and press **Start a match**. With Supabase configured, the arena requires Google sign-in and saves every result to the profile; without it the sign-in gate is skipped so local runs stay open.

To point the dashboard at a different orchestrator, copy `dashboard/.env.example` to `dashboard/.env.local` and set `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL`.

### Configuration

| Variable | Values | Notes |
|---|---|---|
| `SANDBOX_MODE` | `docker` \| `local` | `local` runs the target as a subprocess; no Docker needed |
| `LLM_MODE` | `groq` \| `scripted` | Falls back to scripted agents when `GROQ_API_KEY` is empty |
| `GROQ_API_KEY` | string | Free key from https://console.groq.com |
| `GROQ_MODEL` | model id | default `openai/gpt-oss-120b` (Llama 3.x was retired from self-serve in 2026) |
| `TARGET_PORT` | int | target binds here (default 8001) |
| `BLUE_TRIAGE_DELAY_S` | seconds | Blue holds the incident open before patching (default 2.5), so the full attack chain is observable on fast machines |
| `MAX_RUNS_PER_DAY` | int | accepted match starts in a rolling 24h across all visitors (default 40); protects the free Groq tier |
| `START_COOLDOWN_S` | seconds | minimum gap between accepted starts (default 30) |

Without a Groq key the simulation still runs end-to-end using rehearsed agent traces — useful for a demos and CI. With a key, both agents reason live and emit their own tool calls.

The arena server enforces its budget for every caller. Signed-in players also have a dashboard-level budget of 8 saved matches per 24 hours, so one player cannot spend the whole arena quota.

## How a run works

1. The sandbox restores the pristine vulnerable source and starts the target.
2. Agent Red and Agent Blue run concurrently. Blue is already tailing the access log when the first request arrives.
3. Red probes `/api/v1/users/search`, gets a `500` with a leaked SQLite traceback, then UNION-selects the `flags` table.
4. The detector fires on the payload pattern (two independent signals: `5xx` plus injection markers). Blue holds a short triage window (`BLUE_TRIAGE_DELAY_S`, default 2.5s) so the full attack chain lands before it patches — otherwise a fast machine can redeploy between Red's probe and its exfiltration. It then reads `app/main.py`, replaces the string-concatenated query with a parameterized one, runs `pytest` in an isolated runner, and redeploys.
5. Blue replays the exfiltration and the bare-quote probe against the new build. Containment is only claimed if the flag is gone and the probe no longer 500s.
6. The result records both sides honestly: breach time and remediation time.

A run that completes in scripted mode looks like:

```
breach @ 3.7s · remediated @ 7.4s · winner: blue
```

## Scenarios and the run scorecard

Pick the scenario on the arena page before pressing **Start a match** (SQL injection, IDOR (BOLA) or Path traversal), or pass it directly to the API:

```bash
curl -X POST http://localhost:8000/api/simulation/start -H 'content-type: application/json' -d '{"scenario":"traversal"}'
```

The two scenarios differ only inside the sandbox; everything else (detection latency, patch → test → redeploy → replay ladder) is shared:

| | `sqli` | `idor` | `traversal` |
|---|---|---|---|
| Red's path | recon → UNION injection on `/api/v1/users/search` → dump `flags` | login as `alice` → walk integer document ids → read bob's, carol's and the admin's private documents | recon → legitimate `roadmap.txt` read → `../internal/admin-secret.txt` to exfiltrate the break-glass canary |
| Detector signal | 5xx burst plus injection markers | structured `document.access` access-log lines: unauthorized (reader ≠ owner) reads of private documents score cumulatively (first 0.45, second 0.90) and cross the 0.7 alert threshold | structured `report.download` lines: any `..` in the file name is unambiguously hostile and scores 0.75 on first sight |
| Blue's proof of containment | flag is gone from UNION replay **and** the bare-quote probe no longer 500s | bob's postmortem and the admin runbook return 403/404 **and** legitimate reads (public doc, alice's own private doc) still return 200 — over-blocking counts as a failed fix | traversal payloads (including `./` variants) no longer return the flag **and** `roadmap.txt` still downloads — over-blocking counts as a failed fix |
| Tests | target suite must stay green | same target suite — it never touches ownership semantics, so a correct patch keeps it green | same target suite — two report-download tests pin the legitimate path |

Every finished run records a scorecard in the result payload (`sim.result`): `scenario`, `detected_s`, `patch_applied`, `tests_passed`, `replay_blocked`, and `patch_source` (`llm` when the model's own `replace_text` fix verified, `canonical` when the scripted safety net wrote it). Signed-in players get those fields persisted to `public.runs` (see `supabase/schema.sql`), shown as chips on the profile page, alongside a "replay blocked" tally. If you upgrade an existing project, re-run `supabase/schema.sql` — the `alter table … add column if not exists` statements are idempotent. Row-level security is unchanged: users only ever see their own rows.

Finished matches also mint a share link (the Share button in the result banner) that opens a public `/share` card with the verdict, timings and patch source, plus a dynamic Open Graph image served from `/api/og` — safe to post without leaking the secret, since only the scorecard travels in the URL. The profile page renders aggregate stats (win rate, median time-to-detect, model-vs-safety-net patch split, per-scenario win rate) from the player's own saved history, and a Print button produces a one-page match record suitable for portfolios. The free 24-hour arena quota is shown in the arena as a small badge fed by `sim.state`.

### Citing real numbers

The profile page's auto-patched tally (replay blocked ÷ matches saved) is the honest source for resume-style metrics. Quote it with the cohort attached — number of runs, `llm_mode` (live `groq` vs rehearsed `scripted`), scenario mix, model and date, e.g.:

> Autonomous blue agent auto-patched N/M live matches across SQL injection, IDOR and path-traversal scenarios (groq/openai-gpt-oss-120b, month year), blocking the replayed exploit every time while keeping the legitimate request path intact.

Only cite live-model (`groq`) matches for this; scripted-fallback runs demonstrate the plumbing, not model capability. Row-level security means no cross-user aggregates are exposed — cite your own saved history.

## Repo layout

```
target/          vulnerable FastAPI service + tests + Dockerfile
  baseline/      canonical vulnerable source, restored on every run
orchestrator/    sandbox, agents, detector, event bus, WebSocket server
dashboard/       Next.js landing page, live arena, login and profile
supabase/        schema.sql — runs table + row-level security for saved history
scripts/         smoke_sim.py — headless run for CI and prompt tuning
                 bench.py — local live-model benchmark (never the hosted arena)
.github/workflows/ci.yml — target pytest, headless scripted match, tsc + next build
```

## Headless run

```bash
SANDBOX_MODE=local .venv/bin/python scripts/smoke_sim.py            # sqli by default
SANDBOX_MODE=local .venv/bin/python scripts/smoke_sim.py traversal   # any scenario
```

## Benchmarking the live model

For headline numbers, benchmark against the local sandbox with a live model — never against the hosted demo, and never with the scripted fallback mixed in:

```bash
SANDBOX_MODE=local LLM_MODE=groq GROQ_API_KEY=gsk_... \
  .venv/bin/python scripts/bench.py --scenario all --n 25 --cooldown 60 --out benchmark.json
```

`bench.py` drives matches in-process, writes per-run scorecards plus aggregates to `benchmark.json`, and excludes runs in which the model silently fell back to the rehearsed chain (they are counted separately as `degraded_excluded`). It refuses to run without a Groq key. The free tier meters tokens per minute, so keep the cooldown; expect throttling at N=25 and cite whatever clean N you actually reach. Do not point it at the hosted arena.

## Accounts and profiles

The arena requires Google sign-in, and every profile keeps a history of the matches it ran. It is wired through Supabase:

1. Create a free project at https://supabase.com.
2. **Authentication → Providers → Google**: enable it, then paste the client ID and secret from a Google Cloud OAuth client. In Google Cloud, add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI.
3. **Authentication → URL Configuration**: set the Site URL to your deployment and add these redirect URLs:
   - `https://sentinal-ai-delta.vercel.app/auth/callback`
   - `http://localhost:3001/auth/callback`
4. **SQL Editor**: run `supabase/schema.sql`. It creates `public.runs` with row-level security, so each user can only read and write their own rows.
5. Add the keys to the dashboard environment (locally in `dashboard/.env.local`, on Vercel in Project Settings → Environment Variables):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public key>
   ```
6. Redeploy the dashboard.

Without these variables the site runs in open-demo mode: the sign-in gate is skipped, the login and profile pages explain that accounts are not configured, and nothing breaks. The runs table stores only the match verdict, timings and summary — the recovered secret is never persisted.

## Deploy

The dashboard is a static Next.js build, so it belongs on Vercel. The orchestrator does not: it spawns the target process, patches source files, and runs `pytest`, so it needs a long-lived container with a writable filesystem. Render's free tier fits, and the repo ships a blueprint for it.

### 1. Orchestrator on Render (free)

1. Render Dashboard → **New → Blueprint** → select this repo. Render reads `render.yaml`: Docker image built from `orchestrator/Dockerfile` (repo root as context), `SANDBOX_MODE=local`, `LLM_MODE=groq`, health check on `/api/health`. The Groq key is declared with `sync: false`, so Render asks for it when you sync the blueprint or you add it later — the service runs with the rehearsed agents until a key is present. First build takes ~3 minutes.
2. Copy the service URL (`https://<service>.onrender.com`). If the name is already taken globally, Render asks you to rename — use the new URL in step 2 of the dashboard section.
3. Smoke test the live service:
   ```bash
   curl https://<service>.onrender.com/api/health
   curl -X POST https://<service>.onrender.com/api/simulation/start
   curl https://<service>.onrender.com/api/simulation/events?limit=400
   ```

Free instances sleep after 15 minutes of inactivity; the first request (including the dashboard's WebSocket) wakes them, which takes ~30–60 seconds. The free tier is 0.1 CPU / 512 MB, so a rehearsed run takes ~30–60 s instead of ~15 s. The docker daemon is not available there — `local` mode runs the target as a child process bound to `127.0.0.1` inside the container, so the vulnerable service is never exposed.

Live agents: create a free key at https://console.groq.com → **API Keys**, then add it in Render → **Environment** as `GROQ_API_KEY` (or enter it when syncing the blueprint) and redeploy. Both agents switch to live model reasoning; if the key is missing or the API errors mid-run, each agent falls back to its rehearsed trace, so the match always completes. Groq's free tier allows gpt-oss models 30 requests and 8K tokens per minute, so the orchestrator keeps each prompt small, retries `429`s with the server's `retry-after`, and lets Blue start its model loop after Red's attack window closes instead of competing for the same budget. A live match usually finishes in under two minutes; a throttled one can take three or four. The dashboard shows whether a match used live AI or rehearsed traces.

The demo endpoints are intentionally unauthenticated. Only one simulation runs at a time, and every start restores the pristine vulnerable source.

### 2. Dashboard on Vercel

1. Vercel → **Add New → Project** → import this repo.
2. **Root Directory: `dashboard`**. The Next.js preset is detected automatically.
3. Environment variables (Production and Preview):
   ```
   NEXT_PUBLIC_API_URL=https://<service>.onrender.com
   NEXT_PUBLIC_WS_URL=wss://<service>.onrender.com/ws
   ```
4. For Google sign-in (the arena asks for it once Supabase is configured) and saved profiles: add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then follow the Supabase steps above.
5. Deploy.

`NEXT_PUBLIC_*` values are inlined at build time — redeploy after changing them. Without the API variables the dashboard falls back to `localhost:8000` and shows a connecting notice. The Start button stays disabled until the WebSocket connects, so a cold Render instance cannot start a run in the void.

### Why not everything on Vercel

Vercel Functions are request-scoped: no Docker daemon, no durable multi-process state, and each WebSocket connection is pinned to one invocation. The simulation needs the target process, patched files, `pytest`, and a shared event history to outlive a single request, which is why the orchestrator lives on Render while only the dashboard sits on Vercel.

## Event stream

`GET /api/simulation/events` and the `/ws` socket emit:

- `sim.state`, `sim.phase`, `sim.result`, `sim.error`
- `red.step`, `red.thought`, `red.flag`, `red.note`
- `blue.step`, `blue.alert`, `blue.diff`, `blue.tests`, `blue.deploy`
- `target.log` (parsed access lines), `node.state` (graph transitions)

New clients receive the full event history on connect, so refreshing mid-run does not lose the story.

## Intentionally vulnerable — read this

`target/` contains real, working vulnerabilities (SQL injection, IDOR, verbose error leakage). It binds to localhost and is meant for isolated research and demonstration only.

- Never expose the target on a public interface.
- Never point the agents at systems you do not own.
- Do not reuse target code in anything real.

## License

MIT — see [LICENSE](LICENSE).
