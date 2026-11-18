"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Play, RotateCcw, ShieldHalf } from "lucide-react";
import AttackGraph from "@/components/AttackGraph";
import BlueTerminal from "@/components/BlueTerminal";
import LogStrip from "@/components/LogStrip";
import PatchPanel from "@/components/PatchPanel";
import RedTerminal from "@/components/RedTerminal";
import ResultBanner from "@/components/ResultBanner";
import { useWarRoom } from "@/lib/useWarRoom";

const STATUS_TONE: Record<string, string> = {
  idle: "border-zinc-700 text-zinc-400",
  running: "border-amber-500/60 text-amber-300",
  secured: "border-emerald-500/60 text-emerald-300",
  compromised: "border-rose-500/60 text-rose-300",
  timeout: "border-amber-500/60 text-amber-300",
  error: "border-rose-500/60 text-rose-300",
};

function Chip({ label, tone = "zinc" }: { label: string; tone?: "zinc" | "emerald" | "rose" }) {
  const tones = {
    zinc: "border-zinc-800 text-zinc-500",
    emerald: "border-emerald-500/40 text-emerald-300",
    rose: "border-rose-500/40 text-rose-300",
  };
  return (
    <span className={`border px-2 py-1 uppercase tracking-[0.15em] ${tones[tone]}`}>{label}</span>
  );
}

export default function Page() {
  const { connected, hint, state, events, start, reset } = useWarRoom();
  const running = state.status === "running";
  const notice = hint ?? (connected ? null : "orchestrator link offline — a sleeping free instance can take ~1 min to wake.");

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

  const redEvents = useMemo(
    () => events.filter((event) => ["red.step", "red.thought", "red.note"].includes(event.type)),
    [events],
  );
  const blueEvents = useMemo(
    () =>
      events.filter((event) =>
        ["blue.step", "blue.alert", "blue.tests", "blue.deploy", "sim.phase", "sim.error", "target.image"].includes(
          event.type,
        ),
      ),
    [events],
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

  return (
    <main className="flex min-h-screen flex-col gap-3 p-3 lg:h-screen lg:overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded border border-zinc-700 bg-zinc-900">
            <ShieldHalf className="h-5 w-5 text-sky-400" />
          </div>
          <div>
            <h1 className="text-lg tracking-[0.25em] text-zinc-100">
              SENTINEL <span className="text-rose-500">//</span> ARENA
            </h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-600">
              autonomous red-vs-blue cyber range
            </p>
          </div>
          <span
            className={`border px-2 py-1 text-[10px] uppercase tracking-[0.18em] ${STATUS_TONE[state.status] ?? STATUS_TONE.idle}`}
          >
            <span
              className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${
                state.status === "running" ? "animate-pulse bg-amber-400" : "bg-current"
              }`}
            />
            {state.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px]">
          <Chip label={`sandbox:${state.sandbox_mode}`} />
          <Chip label={`model:${state.llm_mode}`} />
          <Chip label={connected ? "link:live" : "link:offline"} tone={connected ? "emerald" : "rose"} />
          <Chip label={`t+${(elapsed / 1000).toFixed(1)}s`} />
          <button
            onClick={start}
            disabled={running || !connected}
            title={connected ? "Launch the attack-and-defend run" : "Waiting for the orchestrator WebSocket"}
            className="flex items-center gap-1.5 rounded bg-rose-600 px-3 py-1.5 uppercase tracking-[0.15em] text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            start simulation
          </button>
          <button
            onClick={reset}
            disabled={state.status === "idle"}
            className="flex items-center gap-1.5 rounded border border-zinc-700 px-3 py-1.5 uppercase tracking-[0.15em] text-zinc-300 transition hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            reset sandbox
          </button>
        </div>
      </header>

      {notice ? (
        <div className="border border-amber-500/40 bg-amber-500/5 px-3 py-1.5 text-[10px] uppercase tracking-[0.15em] text-amber-300">
          {notice}
        </div>
      ) : null}

      {state.result ? <ResultBanner result={state.result} /> : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="h-[420px] min-h-0 lg:col-span-3 lg:h-auto">
          <RedTerminal events={redEvents} />
        </div>

        <div className="flex min-h-0 flex-col gap-3 lg:col-span-6">
          <div className="panel scanlines relative h-[300px] shrink-0 overflow-hidden lg:h-[340px]">
            <div className="pointer-events-none absolute left-3 top-2 z-10 text-[9px] uppercase tracking-[0.2em] text-zinc-600">
              network topology
            </div>
            <AttackGraph nodeStates={nodeStates} technique={technique} />
          </div>
          <LogStrip logs={logs} />
        </div>

        <div className="flex min-h-0 flex-col gap-3 lg:col-span-3">
          <div className="h-[420px] min-h-0 flex-1 lg:h-auto">
            <BlueTerminal events={blueEvents} />
          </div>
          <PatchPanel event={patch} />
        </div>
      </div>
    </main>
  );
}
