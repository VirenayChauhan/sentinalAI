"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bug, Cpu, Play, RotateCcw, ShieldCheck, Clock, Wifi, WifiOff } from "lucide-react";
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
  idle: { label: "Waiting", className: "border-zinc-700 text-zinc-400", dot: "bg-zinc-500" },
  running: { label: "Match in progress", className: "border-amber-500/40 text-amber-300", dot: "animate-pulse bg-amber-400" },
  secured: { label: "Defender won", className: "border-emerald-500/40 text-emerald-300", dot: "bg-emerald-400" },
  compromised: { label: "Attacker won", className: "border-rose-500/40 text-rose-300", dot: "bg-rose-400" },
  timeout: { label: "No result", className: "border-zinc-600 text-zinc-400", dot: "bg-zinc-400" },
  error: { label: "Interrupted", className: "border-rose-500/40 text-rose-300", dot: "bg-rose-400" },
};

export default function ArenaPage() {
  const { connected, hint, state, events, start, reset } = useWarRoom();
  const { user, configured } = useUser();
  const running = state.status === "running";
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

  const modelLabel =
    state.llm_mode === "groq"
      ? "Live AI reasoning"
      : state.llm_mode === "scripted"
        ? "Rehearsed agents"
        : "Warming up";
  const guest = configured && !user;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">Live match</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            The attacker vs the defender
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-400">
            One tries to steal data from a deliberately breakable demo app. The other watches the traffic, finds
            the flaw, and proves the fix.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium ${status.className}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
            {status.label}
          </span>
          <button
            onClick={start}
            disabled={running || !connected}
            title={connected ? "Start a fresh match" : "Waiting for the arena server"}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play className="h-4 w-4" />
            {running ? "Match running…" : "Start a match"}
          </button>
          <button
            onClick={reset}
            disabled={state.status === "idle"}
            title="Stop the match and reset the sandbox"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3.5 py-2 text-sm text-zinc-300 transition hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-zinc-500">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          <span className="font-mono">{elapsedSeconds.toFixed(1)}s</span> elapsed
        </span>
        <span className="flex items-center gap-1.5" title={state.llm_mode === "scripted" ? "Set GROQ_API_KEY on the server for live model reasoning." : undefined}>
          <Cpu className="h-3.5 w-3.5" />
          {modelLabel}
        </span>
        <span className={`flex items-center gap-1.5 ${connected ? "text-emerald-400" : "text-amber-400"}`}>
          {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          {connected ? "Connected" : "Connecting"}
        </span>
        {guest ? (
          <Link href="/login?next=/arena" className="text-zinc-500 underline-offset-2 hover:text-zinc-300 hover:underline">
            Watching as a guest — sign in to save your matches
          </Link>
        ) : null}
        {saveState === "failed" ? (
          <span className="text-rose-400">Could not save this result to your profile.</span>
        ) : null}
      </div>

      {notice ? (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3.5 py-2 text-[12.5px] text-amber-200/90">
          {notice}
        </div>
      ) : null}

      {state.result ? <ResultBanner result={state.result} saved={saveState === "saved"} canSave={guest} /> : null}

      <div className="panel scanlines relative mt-4 h-[260px] overflow-hidden sm:h-[300px]">
        <div className="pointer-events-none absolute left-4 top-3 z-10 text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-600">
          What the attacker touches
        </div>
        <AttackGraph nodeStates={nodeStates} technique={technique} />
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
  );
}
