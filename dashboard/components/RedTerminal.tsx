"use client";

import { useEffect, useRef } from "react";
import type { WarEvent } from "@/lib/types";

const TECHNIQUE_STYLES: Record<string, string> = {
  RECON: "border-zinc-600 text-zinc-300",
  PROBE: "border-amber-500/60 text-amber-300",
  SQLi: "border-rose-500/60 text-rose-300",
  SUBMIT: "border-emerald-500/60 text-emerald-300",
};

function statusColor(status: number): string {
  if (status >= 500) return "text-rose-400";
  if (status >= 400) return "text-amber-400";
  if (status >= 300) return "text-zinc-400";
  return "text-emerald-400";
}

function Entry({ event }: { event: WarEvent }) {
  if (event.type === "red.thought") {
    return (
      <div className="text-zinc-400">
        <span className="text-rose-400">▸ thought </span>
        {event.text}
      </div>
    );
  }
  if (event.type === "red.note") {
    return <div className="text-amber-300/90">⚠ {event.text}</div>;
  }
  if (event.type !== "red.step") return null;

  const request = event.request ?? {};
  const style = TECHNIQUE_STYLES[event.technique] ?? TECHNIQUE_STYLES.RECON;
  return (
    <div className="border-l border-rose-500/30 pl-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-zinc-600">#{String(event.step ?? 0).padStart(2, "0")}</span>
        <span className={`border px-1 py-px text-[9px] uppercase tracking-wider ${style}`}>
          {event.technique}
        </span>
        <span className="truncate text-zinc-300">
          {request.method} {request.path}
          {request.query ? <span className="text-rose-300/80">?{request.query}</span> : null}
        </span>
      </div>
      <div className="mt-0.5 text-zinc-400">{event.thought}</div>
      <div className="mt-0.5 text-[10px] text-zinc-500">
        <span className={statusColor(Number(request.status ?? 0))}>{request.status}</span>
        <span> · {request.ms}ms</span>
      </div>
      {event.flag ? (
        <div className="mt-1 border border-emerald-500/40 bg-emerald-500/5 px-2 py-1 text-emerald-300">
          FLAG CAPTURED → {event.flag}
        </div>
      ) : null}
    </div>
  );
}

export default function RedTerminal({ events }: { events: WarEvent[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [events.length]);

  return (
    <div className="panel flex h-full min-h-0 flex-col overflow-hidden border-rose-900/40">
      <header className="flex items-center justify-between border-b border-rose-900/40 bg-rose-500/5 px-3 py-2">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-rose-300">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          Agent Red
        </div>
        <div className="text-[10px] text-zinc-500">attacker terminal</div>
      </header>
      <div ref={scrollRef} className="soc-scroll flex-1 space-y-2 overflow-y-auto p-3 text-[11px] leading-relaxed">
        {events.length === 0 ? (
          <p className="text-zinc-600">awaiting engagement …</p>
        ) : (
          events.map((event) => <Entry key={event.id} event={event} />)
        )}
        <div className="caret text-rose-400/60" />
      </div>
    </div>
  );
}
