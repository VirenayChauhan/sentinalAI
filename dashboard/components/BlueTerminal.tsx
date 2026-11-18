"use client";

import { useEffect, useRef } from "react";
import type { WarEvent } from "@/lib/types";

const STATUS_STYLES: Record<string, string> = {
  MONITORING: "border-zinc-600 text-zinc-300",
  ANOMALY_DETECTED: "border-amber-500/60 text-amber-300",
  MITIGATING: "border-sky-500/60 text-sky-300",
  RESOLVED: "border-emerald-500/60 text-emerald-300",
  FAILED: "border-rose-500/60 text-rose-300",
};

function Entry({ event }: { event: WarEvent }) {
  switch (event.type) {
    case "blue.step": {
      const style = STATUS_STYLES[event.status] ?? STATUS_STYLES.MONITORING;
      return (
        <div>
          <div className="flex items-baseline gap-2">
            <span className={`border px-1 py-px text-[9px] uppercase tracking-wider ${style}`}>
              {String(event.status).replace("_", " ")}
            </span>
          </div>
          <div className="mt-0.5 text-zinc-400">{event.thought}</div>
        </div>
      );
    }
    case "blue.alert":
      return (
        <div className="border border-amber-500/40 bg-amber-500/5 p-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-amber-300">⚠ anomaly confirmed</span>
            <span className="text-amber-200">{Math.round(Number(event.confidence ?? 0) * 100)}% conf</span>
          </div>
          <div className="mt-1 text-zinc-200">{event.threat}</div>
          <div className="mt-1 text-[10px] text-zinc-500">{(event.evidence ?? []).join(" · ")}</div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded bg-zinc-800">
            <div className="h-full bg-amber-400" style={{ width: `${Number(event.confidence ?? 0) * 100}%` }} />
          </div>
        </div>
      );
    case "blue.tests":
      return (
        <div
          className={`border p-2 ${
            event.passed ? "border-emerald-500/40 bg-emerald-500/5" : "border-rose-500/40 bg-rose-500/5"
          }`}
        >
          <div className={`text-[10px] ${event.passed ? "text-emerald-300" : "text-rose-300"}`}>
            {event.passed ? "✓ test suite green" : "✗ test suite failed"}
            <span className="ml-2 text-zinc-500">{event.duration_ms}ms</span>
          </div>
          <pre className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap text-[10px] text-zinc-500 soc-scroll">
            {(event.output ?? "").split("\n").slice(-4).join("\n")}
          </pre>
        </div>
      );
    case "blue.deploy":
      return (
        <div
          className={`border p-2 ${
            event.verified ? "border-emerald-500/40 bg-emerald-500/5" : "border-amber-500/40 bg-amber-500/5"
          }`}
        >
          <div className={`text-[10px] ${event.verified ? "text-emerald-300" : "text-amber-300"}`}>
            {event.verified ? "⇢ redeployed · replay blocked" : "⇢ redeployed · exploit still live"}
            <span className="ml-2 text-zinc-500">{event.duration_ms}ms</span>
          </div>
          <div className="mt-0.5 text-[10px] text-zinc-500">{event.message}</div>
        </div>
      );
    case "sim.phase":
      return (
        <div className="text-[10px] uppercase tracking-wider text-zinc-600">
          ⟡ {event.phase} — {event.detail}
        </div>
      );
    case "target.image":
      return (
        <div className="text-[10px] text-zinc-600">
          ⟡ image {event.status} — {event.image}
        </div>
      );
    case "sim.error":
      return (
        <div className="border border-rose-500/40 bg-rose-500/5 p-2 text-rose-300">
          ✖ {event.message}
        </div>
      );
    default:
      return null;
  }
}

export default function BlueTerminal({ events }: { events: WarEvent[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [events.length]);

  return (
    <div className="panel flex h-full min-h-0 flex-col overflow-hidden border-sky-900/40">
      <header className="flex items-center justify-between border-b border-sky-900/40 bg-sky-500/5 px-3 py-2">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-sky-300">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          Agent Blue
        </div>
        <div className="text-[10px] text-zinc-500">incident response</div>
      </header>
      <div ref={scrollRef} className="soc-scroll flex-1 space-y-2 overflow-y-auto p-3 text-[11px] leading-relaxed">
        {events.length === 0 ? (
          <p className="text-zinc-600">log tail active · no events</p>
        ) : (
          events.map((event) => <Entry key={event.id} event={event} />)
        )}
        <div className="caret text-sky-400/60" />
      </div>
    </div>
  );
}
