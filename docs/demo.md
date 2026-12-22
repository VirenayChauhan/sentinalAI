# Recording the SentinelArena demo (30–45 seconds)

Goal: show the full autonomous loop in under a minute — arena opens, match starts, Red breaks in, Blue triages, patches, tests, redeploys, replays the exploit cleanly, verdict lands, result gets shared.

Record **locally**, not against the hosted demo: the hosted arena draws from a shared 24h quota for everyone, and local recording lets you re-take until the take is clean.

## Pre-flight checklist

1. Python venv ready (`pip install -r requirements-dev.txt`) and `npm ci` already run in `dashboard/`.
2. Baseline tests green:

   ```bash
   PYTHONPATH=target python -m pytest target/tests -q    # expect: 9 passed
   ```

3. Live model sanity pass (do **not** record this run). Export your own Groq key in your shell — never commit it, never paste it into files:

   ```bash
   SANDBOX_MODE=local LLM_MODE=groq GROQ_MODEL=openai/gpt-oss-120b GROQ_API_KEY=gsk_... \
     python scripts/smoke_sim.py sqli
   ```

   You should see `STATUS: secured` and `"tests_passed": true, "replay_blocked": true`.
4. Fresh sandbox for the take: the orchestrator restores `target/baseline/` automatically at the start of every run, but confirm `target/` matches the baseline anyway (`git status` clean apart from your working tree).
5. Close messengers, enable Do Not Disturb, 1440×900 browser window, OS scaled so text is legible at 1080p.

## Two terminals to run

Terminal 1 — orchestrator (live model):

```bash
SANDBOX_MODE=local LLM_MODE=groq GROQ_MODEL=openai/gpt-oss-120b GROQ_API_KEY=gsk_... \
  python -m uvicorn orchestrator.main:app --host 127.0.0.1 --port 8000
```

Terminal 2 — dashboard (no Supabase vars → open-demo mode, no sign-in gate):

```bash
cd dashboard && npm run dev      # http://localhost:3001
```

The dashboard talks to `ws://localhost:8000` by default, so no env vars are needed locally.

## Take structure (target ~40s at 1080p)

| Time | Beat | What is on screen |
|---|---|---|
| 0.0–0.5s | Cold open | `localhost:3001` landing — "autonomous attacker vs autonomous defender" headline. Cut to click on **Enter the arena**. |
| 0.5–1.5s | Setup | Arena page; scenario defaults to `sqli`. Press **Start a match**. |
| 1.5–8s | Red's run | Log scrolls: recon → UNION injection → 5xx burst → yellow "breach" alert with the scorecard timer. |
| 8–18s | Blue defends | Blue reads `app/main.py`, shows the parameterized-query diff, pytest `9 passed`, redeploy. |
| 18–24s | Proof | Replay of the stolen exploit comes back clean → **REPLAY BLOCKED** banner. |
| 24–33s | Verdict | Result banner: verdict + chips (`detected_s`, `patch_source`) + **Share** button. Click it, land on `/share` card. |
| 33–40s | Close | Open `/profile` — stats strip (win rate, median detect, replay-blocked tally) — end frame on the repo URL + `sentinal-ai-delta.vercel.app`. |

Record in real time, then in post (CapCut / DaVinci Resolve) apply 2–4× speed ramps to the pytest/redeploy beats so the total lands between 30 and 45 seconds. Add captions; export 1080p30.

## Voiceover (~100 words, conversational pace)

> Two AI agents, one intentionally vulnerable app. Red runs the attack — recon, a SQL injection, the flags table walks out the door. Blue is watching its own logs: the 5xx burst trips the detector, blue reads the source, writes the fix, runs the test suite — nine passed — and redeploys. Then the replay: the same exploit, dead. Replay blocked. Every verdict, timing and patch source is saved to my profile — orange chip means the model wrote the fix itself, not the safety net. Link below; the whole thing is open source.

## Honesty rules (keep your credibility intact)

- Record with `LLM_MODE=groq` if you can. If you fall back to `LLM_MODE=scripted`, caption the video "rehearsed run — the pipeline, not the model"; that take shows plumbing, not model capability.
- Cite only `groq`-mode matches for resume/LinkedIn numbers. Exclude anything saved with the model in silent fallback (`llm_degraded` in run metadata) — those prove the pipeline, not the model.
- Never show `.env`, the Groq key, or the Supabase dashboard in frame.
- Do not claim "fixed in production" — the target is an isolated sandbox that is destroyed and rebuilt every match. Say "the sandbox patched itself and the replay died."

## Where to post it

- LinkedIn: upload the file natively (do not post a bare YouTube link — native video gets far more reach); repo link in the first comment.
- X: same native upload, repo link in-thread.
- YouTube: unlisted, embed on a personal site if you have one.
- Suggested first line: "I built a cyber range where an AI attacks an app and a second AI has to save it — autonomous offense vs autonomous defense, every move visible."
