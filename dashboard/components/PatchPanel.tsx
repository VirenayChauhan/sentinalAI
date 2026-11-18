"use client";

import type { WarEvent } from "@/lib/types";

function DiffLine({ line }: { line: string }) {
  let className = "text-zinc-400";
  if (line.startsWith("+++") || line.startsWith("---")) className = "text-zinc-600";
  else if (line.startsWith("@@")) className = "text-sky-400";
  else if (line.startsWith("+")) className = "bg-emerald-500/10 text-emerald-300";
  else if (line.startsWith("-")) className = "bg-rose-500/10 text-rose-300";
  return <div className={`whitespace-pre px-2 ${className}`}>{line || " "}</div>;
}

export default function PatchPanel({ event }: { event?: WarEvent }) {
  return (
    <div className="panel flex h-[240px] min-h-0 shrink-0 flex-col overflow-hidden border-sky-900/40 lg:h-[38%]">
      <header className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <div className="text-[10px] uppercase tracking-[0.18em] text-zinc-400">patch // {event?.file ?? "pending"}</div>
        <div className="text-[10px] text-zinc-600">{event?.summary ?? "awaiting diff"}</div>
      </header>
      <div className="soc-scroll flex-1 overflow-auto bg-black/30 py-2 text-[10px] leading-relaxed">
        {event?.diff ? (
          String(event.diff)
            .split("\n")
            .map((line, index) => <DiffLine key={index} line={line} />)
        ) : (
          <div className="flex h-full items-center justify-center px-4 text-center text-zinc-600">
            Agent Blue has not generated a patch yet.
          </div>
        )}
      </div>
    </div>
  );
}
