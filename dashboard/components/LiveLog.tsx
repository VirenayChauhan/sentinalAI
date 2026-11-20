"use client";

import { Radio } from "lucide-react";
import type { WarEvent } from "@/lib/types";

function statusColor(status: number): string {
  if (status >= 500) return "text-rose-400";
  if (status >= 400) return "text-amber-400";
  return "text-emerald-400";
}

export default function LiveLog({ logs }: { logs: WarEvent[] }) {
  const recent = logs.slice(-8);

  return (
    <details className="panel group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-medium text-zinc-300">
          <Radio className="h-4 w-4 text-sky-400" />
          Live request log
          <span className="text-[11px] font-normal text-zinc-500">what the defender sees</span>
        </span>
        <span className="font-mono text-[10px] text-zinc-500">{logs.length} entries</span>
      </summary>
      <div className="soc-scroll max-h-56 overflow-y-auto border-t border-zinc-800/80 px-3 py-2 font-mono text-[11px]">
        {recent.length === 0 ? (
          <p className="px-1 py-2 text-zinc-600">No requests captured yet.</p>
        ) : (
          recent.map((event) => {
            const parsed = event.parsed ?? {};
            return (
              <div key={event.id} className="flex items-center gap-2 whitespace-nowrap py-1">
                <span className="text-zinc-600">{String(parsed.ts ?? "").slice(11, 19)}</span>
                <span className="text-zinc-400">{parsed.method}</span>
                <span className="truncate text-zinc-500">
                  {parsed.path}
                  {parsed.query ? `?${parsed.query}` : ""}
                </span>
                <span className={`ml-auto ${statusColor(Number(parsed.status ?? 0))}`}>{parsed.status}</span>
                <span className="w-12 text-right text-zinc-600">{parsed.ms}ms</span>
              </div>
            );
          })
        )}
      </div>
    </details>
  );
}
