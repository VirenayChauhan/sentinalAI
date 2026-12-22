"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bug,
  Cpu,
  Flame,
  KeyRound,
  FolderSearch,
  Play,
  RotateCcw,
  ShieldCheck,
  SquareTerminal,
  Clock,
  Timer,
  Wifi,
  WifiOff,
} from "lucide-react";
import ArenaBackdrop, { type ArenaTheme } from "@/components/ArenaBackdrop";
import { ArenaThemeProvider, useArenaTheme } from "@/components/ArenaTheme";
import ThemeToggle from "@/components/ThemeToggle";
import AttackGraph from "@/components/AttackGraph";
import ChangeCard from "@/components/ChangeCard";
import LiveLog from "@/components/LiveLog";
import NarrativeFeed, { type FeedItem } from "@/components/NarrativeFeed";
import ResultBanner from "@/components/ResultBanner";
import { describeAttack, describeDefense } from "@/lib/narrative";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/useUser";
import { useWarRoom } from "@/lib/useWarRoom";

const STATUS_META: Record<string, { label: string; className: string; dot: string }> = {
  idle: { label: "Waiting", className: "border-line text-bone-faint", dot: "bg-bone-faint" },
  running: { label: "Match in progress", className: "border-brand/40 text-brand", dot: "animate-pulse bg-brand" },
  secured: { label: "Defender won", className: "border-emerald-500/40 text-emerald-300", dot: "bg-emerald-400" },
  compromised: { label: "Attacker won", className: "border-rose-500/40 text-rose-300", dot: "bg-rose-400" },
  timeout: { label: "No result", className: "border-line text-bone-faint", dot: "bg-bone-dim" },
  error: { label: "Interrupted", className: "border-rose-500/40 text-rose-300", dot: "bg-rose-400" },
};

// Per-player budget on top of the arena server's global daily cap. The server
// enforces the real limit; this keeps one player from spending the whole quota.
const RUN_LIMIT = 8;

const SCENARIOS: { id: string; label: string; hint: string; icon: React.ReactNode }[] = [
  {
    id: "sqli",
    label: "SQL injection",
    hint: "Classic UNION-based injection against the user search.",
    icon: <SquareTerminal className="h-3.5 w-3.5" />,
  },
  {
    id: "idor",
    label: "IDOR (BOLA)",
    hint: "Object-level authorization: a signed-in user reads other people's documents.",
    icon: <KeyRound className="h-3.5 w-3.5" />,
  },
  {
    id: "traversal",
    label: "Path traversal",
    hint: "Report download joins its name onto a fixed directory; ../ escapes it.",
    icon: <FolderSearch className="h-3.5 w-3.5" />,
  },
];


export default function ArenaClient({ initialTheme }: { initialTheme: ArenaTheme }) {
  return (
    <ArenaThemeProvider initial={initialTheme}>
      <ArenaGate />
    </ArenaThemeProvider>
  );
}

function ArenaGate() {
  const { user, loading, configured } = useUser();
  const router = useRouter();
  const denied = configured && !user;

  useEffect(() => {
    if (!loading && denied) router.replace("/login?next=/arena");
  }, [loading, denied, router]);

  if (loading || denied) {
    return (
      <main className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-center px-4 py-24">
        <div className="w-full max-w-sm rounded-[6px] border border-line bg-coal/70 px-6 py-10 text-center">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-bone-faint">
            {loading ? "Checking your session" : "Sign-in required"}
          </p>
          <p className="mt-2 text-sm text-bone-dim">
            {loading ? "One moment." : "The arena is for signed-in players. Taking you to the sign-in page."}
          </p>
          {denied ? (
            <Link
              href="/login?next=/arena"
              className="mt-5 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-brand transition hover:text-brand-strong"
            >
              Sign in
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </main>
    );
  }

  return <ArenaRoom />;
}

function ArenaRoom() {
  const { connected, hint, state, events, start, reset } = useWarRoom();
  const { user } = useUser();
  const { theme } = useArenaTheme();
  const running = state.status === "running";
  const [hardMode, setHardMode] = useState(false);
  const [scenario, setScenario] = useState<string>("sqli");
  const hardModeLocked = state.llm_mode === "scripted";
  const status = STATUS_META[state.status] ?? STATUS_META.idle;

  const notice = hint ?? (connected ? null : "Connecting to the arena server. A sleeping free instance can take about a minute to wake.");

  const startRef = useRef<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (state.status === "running") {
      if (startRef.current === null) startRef.current = Date.now();
      const timer = setInterval(() => setElapsed(Date.now() - (startRef.current ?? Date.now())), 100);
      return () => clearInterval(timer);
    }
    if (state.status === "idle") {
      startRef.current = null;
      setElapsed(0);
    }
  }, [state.status]);

  const elapsedSeconds = running ? elapsed / 1000 : (state.result?.duration_s ?? 0);

  const handleStart = () => {
    if (quotaBlocked) return;
    start(hardMode, scenario);
  };

  const redEvents = useMemo(
    () => events.filter((event) => ["red.step", "red.thought", "red.note"].includes(event.type)),
    [events],
  );
  const blueEvents = useMemo(
    () =>
      events.filter((event) =>
        ["blue.step", "blue.alert", "blue.tests", "blue.deploy", "sim.phase", "sim.error"].includes(event.type),
      ),
    [events],
  );

  const attackerItems = useMemo<FeedItem[]>(
    () =>
      redEvents
        .map((event) => {
          const narrative = describeAttack(event);
          return narrative ? { id: event.id, ...narrative } : null;
        })
        .filter(Boolean) as FeedItem[],
    [redEvents],
  );
  const defenderItems = useMemo<FeedItem[]>(
    () =>
      blueEvents
        .map((event) => {
          const narrative = describeDefense(event);
          return narrative ? { id: event.id, ...narrative } : null;
        })
        .filter(Boolean) as FeedItem[],
    [blueEvents],
  );

  const logs = useMemo(() => events.filter((event) => event.type === "target.log" && event.parsed), [events]);
  const patch = useMemo(() => [...events].reverse().find((event) => event.type === "blue.diff"), [events]);
  const technique = useMemo(
    () =>
      [...events]
        .reverse()
        .find((event) => event.type === "red.step" && event.technique && event.technique !== "RECON")?.technique,
    [events],
  );
  const nodeStates = useMemo(
    () =>
      events.reduce<Record<string, string>>(
        (acc, event) => (event.type === "node.state" ? { ...acc, [event.node]: event.state } : acc),
        {},
      ),
    [events],
  );

  const savedRuns = useRef<Set<string>>(new Set());
  const [saveState, setSaveState] = useState<"idle" | "saved" | "failed">("idle");
  const [runsUsed, setRunsUsed] = useState<number | null>(null);

  useEffect(() => {
    const result = state.result;
    const runId = result?.run_id;
    if (!result || !runId || !user) return;
    if (savedRuns.current.has(runId)) {
      setSaveState("saved");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    savedRuns.current.add(runId);
    void supabase
      .from("runs")
      .upsert(
        {
          user_id: user.id,
          run_id: runId,
          winner: result.winner,
          breach: result.breach,
          remediated: result.remediated,
          breach_at_s: result.breach_at_s,
          remediated_in_s: result.remediated_in_s,
          summary: result.summary,
          sandbox_mode: result.sandbox_mode,
          llm_mode: result.llm_mode,
          scenario: result.scenario,
          hard_mode: result.hard_mode,
          detected_s: result.detected_s,
          patch_applied: result.patch_applied,
          tests_passed: result.tests_passed,
          replay_blocked: result.replay_blocked,
          patch_source: result.patch_source,
        },
        { onConflict: "user_id,run_id" },
      )
      .then(({ error }) => {
        if (error) {
          savedRuns.current.delete(runId);
          setSaveState("failed");
        } else {
          setSaveState("saved");
        }
      });
  }, [state.result, user]);

  useEffect(() => {
    if (state.status === "running") setSaveState("idle");
  }, [state.status]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) {
      setRunsUsed(null);
      return;
    }
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    let active = true;
    void supabase
      .from("runs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", since)
      .then(({ count, error }) => {
        if (active && !error) setRunsUsed(count ?? 0);
      });
    return () => {
      active = false;
    };
  }, [user, state.result, saveState]);

  const quotaBlocked = runsUsed !== null && runsUsed >= RUN_LIMIT;

  const modelLabel =
    state.llm_mode === "groq"
      ? "Live model"
      : state.llm_mode === "scripted"
        ? "Scripted fallback"
        : "Warming up";

  return (
    <>
      <ArenaBackdrop theme={theme} phase={state.status} hostile={hardMode} />

      {/* No stacking z-index here: the page must stay below the ink overlay (z-45)
          while the toggle itself paints above it; DOM order keeps this above the backdrop. */}
      <main data-theme={theme} className="relative mx-auto w-full max-w-6xl px-4 pb-16 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-bone-faint">
              <span className="h-px w-8 bg-brand" />
              Live match
            </p>
            <h1 className="mt-3 font-serif text-3xl leading-tight tracking-[-0.01em] text-bone sm:text-4xl">
              The attacker vs the defender
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-bone-dim">
              One tries to steal data from a deliberately breakable demo app. The other watches the traffic, finds
              the flaw, and proves the fix.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] ${status.className}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
            <ThemeToggle />
            <div
              role="group"
              aria-label="Scenario"
              className="flex rounded-[4px] border border-line p-0.5"
            >
              {SCENARIOS.map((item) => {
                const active = scenario === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.hint}
                    aria-pressed={active}
                    disabled={running}
                    onClick={() => setScenario(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] transition disabled:cursor-not-allowed disabled:opacity-40 max-sm:py-2 ${
                      active ? "bg-raised text-bone" : "text-bone-faint hover:text-bone-dim"
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setHardMode((value) => !value)}
              disabled={running || hardModeLocked}
              aria-pressed={hardMode}
              title={
                hardModeLocked
                  ? "Hard mode needs the live model; the scripted fallback only knows the canned patch."
                  : "No safety-net patch: the defender must write and verify its own fix or lose."
              }
              className={`inline-flex items-center gap-2 rounded-[4px] border px-3 py-2 font-mono text-[10.5px] uppercase tracking-[0.12em] transition disabled:cursor-not-allowed disabled:opacity-40 max-sm:py-2.5 ${
                hardMode
                  ? "border-rose-500/40 bg-rose-500/[0.08] text-rose-300"
                  : "border-line text-bone-faint hover:border-bone-faint hover:text-bone-dim"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Hard mode
            </button>
            <button
              onClick={handleStart}
              disabled={running || !connected || quotaBlocked}
              title={
                quotaBlocked
                  ? `Daily match limit reached: ${RUN_LIMIT} per player in 24 hours`
                  : connected
                    ? "Start a fresh match"
                    : "Waiting for the arena server"
              }
              className="ignite inline-flex items-center gap-2 rounded-[5px] bg-brand px-4 py-2 text-sm font-semibold text-[#181610] transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-40 max-sm:w-full max-sm:justify-center max-sm:py-2.5"
            >
              <Play className="h-4 w-4" />
              {running ? "Match running…" : "Start a match"}
            </button>
            <button
              onClick={reset}
              disabled={state.status === "idle"}
              title="Stop the match and reset the sandbox"
              className="inline-flex items-center gap-2 rounded-[5px] border border-line px-3.5 py-2 text-sm text-bone-dim transition hover:border-bone-faint hover:text-bone disabled:cursor-not-allowed disabled:opacity-40 max-sm:w-full max-sm:justify-center max-sm:py-2.5"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>

        {hardMode ? (
          <p className="mt-3 border-l-2 border-rose-500/40 pl-3 font-mono text-[11.5px] leading-relaxed text-bone-dim">
            Hard mode: the defender writes its own patch and must prove the replay is blocked. There is no
            safety-net fix, so the attacker can win.
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11.5px] text-bone-faint">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span className="tabular-nums">{elapsedSeconds.toFixed(1)}s</span> elapsed
          </span>
          <span className="flex items-center gap-1.5" title={state.llm_mode === "scripted" ? "Set GROQ_API_KEY on the server for live model reasoning." : undefined}>
            <Cpu className="h-3.5 w-3.5" />
            {modelLabel}
          </span>
          <span className="flex items-center gap-1.5 text-bone-dim" title="Scenario in play">
            <SquareTerminal className="h-3.5 w-3.5" />
            {SCENARIOS.find((item) => item.id === state.scenario)?.label ?? state.scenario}
          </span>
          {state.hard_mode ? (
            <span className="flex items-center gap-1.5 text-rose-300">
              <Flame className="h-3.5 w-3.5" />
              Hard mode, no safety net
            </span>
          ) : null}
          <span className={`flex items-center gap-1.5 ${connected ? "text-emerald-400" : "text-brand"}`}>
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? "Connected" : "Connecting"}
          </span>
          {state.runs_last_24h !== null && state.run_limit !== null ? (
            <span className="flex items-center gap-1.5" title="Starts the arena server has accepted in the rolling 24-hour window (shared quota)">
              <Cpu className="h-3.5 w-3.5" />
              arena <span className="tabular-nums">{state.runs_last_24h}/{state.run_limit}</span> · 24h
            </span>
          ) : null}
          {runsUsed !== null ? (
            <span className="flex items-center gap-1.5" title={`${RUN_LIMIT} matches per player per 24 hours`}>
              <Timer className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {runsUsed} / {RUN_LIMIT}
              </span>
              matches · 24h
            </span>
          ) : null}
          {saveState === "failed" ? (
            <span className="text-rose-400">Could not save this result to your profile.</span>
          ) : null}
        </div>

        {notice ? (
          <div className="mt-4 rounded-[6px] border border-brand/25 bg-brand/[0.06] px-3.5 py-2.5 font-mono text-[11.5px] leading-relaxed text-brand">
            {notice}
          </div>
        ) : null}

        {quotaBlocked ? (
          <div className="mt-4 rounded-[6px] border border-brand/25 bg-brand/[0.06] px-3.5 py-2.5 font-mono text-[11.5px] leading-relaxed text-brand">
            You have used all {RUN_LIMIT} matches allowed per player in 24 hours. The oldest slot frees up as earlier
            matches age out.
          </div>
        ) : null}

        {state.result ? <ResultBanner result={state.result} saved={saveState === "saved"} /> : null}

        <div className="panel scanlines relative mt-5 h-[260px] overflow-hidden sm:h-[300px]">
          <div className="pointer-events-none absolute left-4 top-3 z-10 font-mono text-[10px] uppercase tracking-[0.18em] text-bone-faint">
            What the attacker touches
          </div>
          <AttackGraph nodeStates={nodeStates} technique={technique} theme={theme} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="order-1 lg:order-1 lg:col-span-4">
            <NarrativeFeed
              items={attackerItems}
              title="The attacker"
              subtitle="Trying to break in"
              empty="The attacker has not moved yet. Start a match to watch it case the app."
              icon={<Bug className="h-4 w-4" />}
              accent="rose"
            />
          </div>

          <div className="order-2 flex flex-col gap-3 lg:order-3 lg:col-span-4">
            <NarrativeFeed
              items={defenderItems}
              title="The defender"
              subtitle="Watching, then fixing"
              empty="The defender is waiting for the match to begin."
              icon={<ShieldCheck className="h-4 w-4" />}
              accent="emerald"
            />
          </div>

          <div className="order-3 flex flex-col gap-3 lg:order-2 lg:col-span-4">
            <ChangeCard event={patch} />
            <LiveLog logs={logs} />
          </div>
        </div>
      </main>
    </>
  );
}
