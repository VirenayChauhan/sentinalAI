import Link from "next/link";
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  Database,
  FileCode2,
  GitBranch,
  Lock,
  Play,
  Radar,
  ShieldCheck,
  TestTube2,
} from "lucide-react";

function FlowRow({
  icon,
  title,
  body,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  tone: "rose" | "zinc" | "emerald";
}) {
  const tones = {
    rose: "border-rose-500/30 bg-rose-500/5 text-rose-300",
    zinc: "border-zinc-700 bg-zinc-900/60 text-zinc-300",
    emerald: "border-emerald-500/30 bg-emerald-500/5 text-emerald-300",
  };
  return (
    <div className={`flex items-start gap-3 rounded-xl border p-3 ${tones[tone]}`}>
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/30">
        {icon}
      </span>
      <div>
        <p className="text-sm font-medium text-zinc-100">{title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-400">{body}</p>
      </div>
    </div>
  );
}

const STEPS = [
  {
    icon: Bug,
    title: "The attacker goes looking",
    body: "It maps the app, pokes at the search box, and works out that the database will run whatever it is told.",
    tone: "text-rose-300",
  },
  {
    icon: Radar,
    title: "The defender connects the dots",
    body: "A second AI tails the live request log, recognises the error pattern, and opens the exact file to blame.",
    tone: "text-sky-300",
  },
  {
    icon: ShieldCheck,
    title: "The fix is proven, not promised",
    body: "It rewrites the vulnerable query, runs the tests, redeploys, and replays the attack to confirm it now fails.",
    tone: "text-emerald-300",
  },
];

const REAL = [
  {
    icon: FileCode2,
    title: "Real code",
    body: "Agents read and edit an actual FastAPI service, not a mock animation.",
  },
  {
    icon: Bug,
    title: "Real break-in",
    body: "The flaw is a textbook SQL injection in a user search endpoint.",
  },
  {
    icon: TestTube2,
    title: "Real tests",
    body: "Every patch has to keep the existing test suite green before it ships.",
  },
  {
    icon: GitBranch,
    title: "Real redeploy",
    body: "The service restarts, then the original attack is replayed against the new build.",
  },
];

export default function LandingPage() {
  return (
    <main>
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-4 pb-20 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Live autonomous match
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.06] tracking-tight text-zinc-50 sm:text-5xl lg:text-[3.5rem]">
              An AI tries to break in.
              <br />
              <span className="text-emerald-300">Another AI stops it.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              Two AI agents share one deliberately insecure demo web app. One hunts for a way in. The other
              watches every request, spots the break-in, fixes the code, and proves the fix by running the same
              attack again.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/arena"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
              >
                <Play className="h-4 w-4" />
                Enter the arena
              </Link>
              <Link
                href="#how"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white"
              >
                See how it works
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-4 text-sm text-zinc-500">
              No account needed to watch. Sign in only if you want to keep a record of your matches.
            </p>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 rounded-[2rem] bg-emerald-500/5 blur-2xl" />
            <div className="relative rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 shadow-2xl shadow-black/50">
              <div className="flex items-center justify-between px-1 pb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">
                <span>What a match looks like</span>
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  replay verified
                </span>
              </div>

              <div className="space-y-2">
                <FlowRow
                  tone="rose"
                  icon={<Bug className="h-4 w-4" />}
                  title="The attacker"
                  body="“The search box trusts its input. Let's see what the database does with this.”"
                />
                <div className="ml-7 h-3 w-px bg-zinc-700" />
                <FlowRow
                  tone="zinc"
                  icon={<Database className="h-4 w-4" />}
                  title="The demo app"
                  body="A small user directory. Its search endpoint pastes input straight into a query."
                />
                <div className="ml-7 h-3 w-px bg-zinc-700" />
                <FlowRow
                  tone="emerald"
                  icon={<ShieldCheck className="h-4 w-4" />}
                  title="The defender"
                  body="“The query is built with string concatenation. Sending the value separately closes it.”"
                />
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5 text-sm text-emerald-200/90">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                Same attack replayed after the patch: blocked.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="border-t border-zinc-800/70 bg-zinc-950/40">
        <div className="mx-auto max-w-6xl px-4 py-16 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">How it works</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
              A break-in and a fix, in under a minute.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-zinc-400">
              Every match is a full loop: attack, detection, patch, test, redeploy, replay. You watch it happen
              as it happens.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
                <div className="flex items-center justify-between">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 ${step.tone}`}>
                    <step.icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-medium text-zinc-600">0{index + 1}</span>
                </div>
                <h3 className="mt-4 text-base font-medium text-zinc-100">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-800/70">
        <div className="mx-auto max-w-6xl px-4 py-16 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">Under the hood</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
                Everything is real, except the target.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-zinc-400">
                The agents use the same code, the same tests, and the same deployment loop a small engineering
                team would. The only pretend part is the victim: a tiny demo app, sealed inside a container.
              </p>
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-sky-500/20 bg-sky-500/5 p-4">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                <p className="text-sm leading-relaxed text-sky-100/80">
                  The vulnerable app is reachable only by the agents inside the sandbox. No outside system is
                  ever touched.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {REAL.map((item) => (
                <div key={item.title} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
                  <item.icon className="h-4 w-4 text-zinc-400" />
                  <h3 className="mt-3 text-sm font-medium text-zinc-100">{item.title}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-800/70 bg-zinc-950/40">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
              Ready to watch a match?
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Runs start fresh on demand. Results are live — including the ones where the defender loses.
            </p>
          </div>
          <Link
            href="/arena"
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-5 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-white"
          >
            <Play className="h-4 w-4" />
            Start watching
          </Link>
        </div>
      </section>

      <footer className="border-t border-zinc-800/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-[13px] text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
          <p>Sentinel Arena — an autonomous red-vs-blue security experiment.</p>
          <a
            href="https://github.com/VirenayChauhan/sentinalAI"
            className="text-zinc-500 transition hover:text-zinc-300"
            target="_blank"
            rel="noreferrer"
          >
            Source on GitHub
          </a>
        </div>
      </footer>
    </main>
  );
}
