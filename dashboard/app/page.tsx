import Link from "next/link";
import { ArrowRight, Lock, Play, ShieldCheck } from "lucide-react";

type LogEntry = {
  time: string;
  actor: "RED" | "BLUE";
  text: string;
  status: string;
  hot?: boolean;
};

const LOG: LogEntry[] = [
  { time: "09:41:02", actor: "RED", text: "GET /openapi.json", status: "200" },
  { time: "09:41:04", actor: "RED", text: "GET /users/search?query=alice", status: "200" },
  { time: "09:41:05", actor: "RED", text: "GET /users/search?query=%27", status: "500" },
  { time: "09:41:07", actor: "RED", text: "GET /users/search?query=%27 UNION SELECT ...", status: "200", hot: true },
  { time: "09:41:09", actor: "BLUE", text: "detected: sql injection on /users/search", status: "FLAG" },
  { time: "09:41:14", actor: "BLUE", text: "patch app/main.py  +6 -2", status: "OK" },
  { time: "09:41:21", actor: "BLUE", text: "pytest -q", status: "12 passed" },
  { time: "09:41:24", actor: "BLUE", text: "replay: same payload", status: "blocked" },
];

const STEPS = [
  {
    title: "The attacker goes looking",
    body: "It reads the app's own API map, sends a harmless search, then a single quote. The raw database error tells it that user input is being pasted into SQL.",
    actor: "Attacker",
  },
  {
    title: "The defender reads the traffic",
    body: "A second agent tails the live request log, matches the error to a known pattern, and names the endpoint that is being abused.",
    actor: "Defender",
  },
  {
    title: "The fix ships behind tests",
    body: "The query is rewritten so input travels as data. The project's test suite runs before the app restarts on the patched code.",
    actor: "Defender",
  },
  {
    title: "The replay has to fail",
    body: "The original payload is sent again. If it still works, the defender has not won. If it fails, the match is over.",
    actor: "Defender",
  },
];

const FACTS = [
  { label: "Target", value: "FastAPI and SQLite demo app" },
  { label: "Tests", value: "pytest, run before every redeploy" },
  { label: "Deploy", value: "process restart on patched source" },
  { label: "Proof", value: "the attacker's payload replayed" },
];

function LogRow({ entry }: { entry: LogEntry }) {
  const actorTone = entry.actor === "RED" ? "text-rose-400" : "text-emerald-400";
  const statusTone = entry.hot
    ? "text-rose-300"
    : entry.status === "500" || entry.status === "FLAG"
      ? "text-amber-300"
      : entry.status === "blocked"
        ? "text-emerald-300"
        : "text-bone-faint";
  return (
    <div className="grid grid-cols-[52px_34px_1fr_auto] items-baseline gap-x-3 border-b border-line/60 py-1.5 text-[11px] last:border-0">
      <span className="text-bone-faint">{entry.time}</span>
      <span className={`font-semibold ${actorTone}`}>{entry.actor}</span>
      <span className={`truncate ${entry.hot ? "text-rose-200" : "text-bone-dim"}`}>{entry.text}</span>
      <span className={`pl-2 text-right ${statusTone}`}>{entry.status}</span>
    </div>
  );
}

function CodeCompare() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="overflow-hidden rounded-[6px] border border-rose-500/25 bg-night">
        <div className="flex items-center justify-between border-b border-line px-3.5 py-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-rose-300">Before · string-built SQL</span>
          <span className="font-mono text-[10px] text-bone-faint">app/main.py</span>
        </div>
        <pre className="px-4 py-3 font-mono text-[12px] leading-relaxed text-bone-dim whitespace-pre-wrap break-words">
{`sql = f"SELECT id, username, role FROM users
       WHERE username LIKE '%{query}%'"
rows = conn.execute(sql).fetchall()`}
        </pre>
      </div>
      <div className="overflow-hidden rounded-[6px] border border-emerald-500/25 bg-night">
        <div className="flex items-center justify-between border-b border-line px-3.5 py-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300">After · parameterized</span>
          <span className="font-mono text-[10px] text-bone-faint">app/main.py</span>
        </div>
        <pre className="px-4 py-3 font-mono text-[12px] leading-relaxed text-bone-dim whitespace-pre-wrap break-words">
{`sql = "SELECT id, username, role FROM users
       WHERE username LIKE ?"
rows = conn.execute(sql, (f"%{query}%",)).fetchall()`}
        </pre>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-4 pb-20 pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:items-start lg:gap-16 lg:pb-24 lg:pt-24">
          <div>
            <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-bone-faint">
              <span className="h-px w-10 bg-brand" />
              Autonomous match · red vs blue
            </p>
            <h1 className="mt-6 font-serif text-[clamp(2.7rem,6vw,4.4rem)] leading-[1.02] tracking-[-0.01em] text-bone">
              An AI tries to break in.
              <br />
              <em className="text-brand">Another AI stops it.</em>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-bone-dim">
              Two agents share a small, intentionally breakable web app. One hunts for a way in. The other reads
              every request, patches the code, and proves the fix by replaying the same attack.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/arena"
                className="inline-flex items-center gap-2 rounded-[5px] bg-brand px-5 py-2.5 text-sm font-semibold text-[#181610] transition hover:bg-brand-strong"
              >
                <Play className="h-4 w-4" />
                Enter the arena
              </Link>
              <Link
                href="#proof"
                className="inline-flex items-center gap-2 rounded-[5px] border border-line px-5 py-2.5 text-sm font-medium text-bone transition hover:border-bone-faint"
              >
                See the real fix
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-5 font-mono text-[11.5px] text-bone-faint">
              No account to watch. Sign in to keep a record of your matches.
            </p>
          </div>

          <div className="relative lg:mt-14">
            <div className="panel ticks overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-bone-faint">
                  One run, second by second
                </span>
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  live feed
                </span>
              </div>
              <div className="px-4 py-2">
                {LOG.map((entry) => (
                  <LogRow key={entry.time + entry.text} entry={entry} />
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-line bg-coal/60 px-4 py-3">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-bone-faint">
                  verdict
                </span>
                <span className="stamp text-emerald-300">Contained</span>
              </div>
            </div>
            <p className="mt-3 text-right font-mono text-[10.5px] tracking-[0.04em] text-bone-faint">
              condensed from a real match log
            </p>
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-14 bg-paper text-ink">
        <div className="mx-auto max-w-6xl px-4 py-20 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-dim">How a match runs</p>
              <h2 className="mt-3 font-serif text-4xl leading-[1.08] tracking-[-0.01em] sm:text-5xl">
                Attack, detect, patch, prove.
              </h2>
            </div>
            <p className="max-w-xs font-mono text-[12px] leading-relaxed text-ink-dim">
              One pass, in order. The run only counts when the replay fails.
            </p>
          </div>

          <ol className="mt-12 border-t border-[#c6bba1]">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="grid gap-x-8 gap-y-2 border-b border-[#c6bba1] py-7 sm:grid-cols-[64px_1fr_auto] sm:items-baseline"
              >
                <span className="font-mono text-[13px] text-ink-dim">0{index + 1}</span>
                <div>
                  <h3 className="font-serif text-[26px] leading-snug">{step.title}</h3>
                  <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-dim">{step.body}</p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-dim">{step.actor}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="proof" className="scroll-mt-14 border-b border-line">
        <div className="mx-auto max-w-6xl px-4 py-20 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-bone-faint">Under the hood</p>
              <h2 className="mt-3 font-serif text-4xl leading-[1.08] tracking-[-0.01em] text-bone sm:text-5xl">
                The victim is a real app. So is the fix.
              </h2>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-bone-dim">
                The attacker talks to a real FastAPI service over HTTP. The defender edits the real source file,
                runs real tests, and restarts the real process. The only staged thing is the flaw.
              </p>
            </div>
            <div className="flex max-w-sm items-start gap-3 rounded-[6px] border border-sky-500/20 bg-sky-500/5 p-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
              <p className="text-[13px] leading-relaxed text-sky-100/80">
                The vulnerable app listens only inside the sandbox. Nothing outside it is touched.
              </p>
            </div>
          </div>

          <div className="mt-10">
            <CodeCompare />
          </div>
          <p className="mt-4 flex items-start gap-2 font-mono text-[11px] leading-relaxed text-bone-faint">
            <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-400" />
            The same endpoint, one line apart. The second version cannot be talked into running SQL.
          </p>

          <dl className="mt-10 grid gap-x-8 gap-y-0 sm:grid-cols-2 lg:grid-cols-4">
            {FACTS.map((fact) => (
              <div key={fact.label} className="border-t border-line py-3.5">
                <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-bone-faint">{fact.label}</dt>
                <dd className="mt-1.5 text-[13px] leading-snug text-bone-dim">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-b border-line bg-coal/40">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-16 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-serif text-4xl leading-none tracking-[-0.01em] text-bone sm:text-5xl">Watch one run.</h2>
            <p className="mt-3 font-mono text-[12px] text-bone-faint">
              About 40 seconds when the server is warm. Results are live, including losses.
            </p>
          </div>
          <Link
            href="/arena"
            className="inline-flex items-center gap-2 rounded-[5px] bg-brand px-5 py-3 text-sm font-semibold text-[#181610] transition hover:bg-brand-strong"
          >
            <Play className="h-4 w-4" />
            Enter the arena
          </Link>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[15px] text-bone">Sentinel Arena</span>
            <span className="font-mono text-[10px] text-bone-faint">autonomous red vs blue</span>
          </div>
          <div className="flex items-center gap-5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-bone-faint">
            <a
              href="https://github.com/VirenayChauhan/sentinalAI"
              className="transition hover:text-bone-dim"
              target="_blank"
              rel="noreferrer"
            >
              Source
            </a>
            <span>FastAPI · Next.js · Groq</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
