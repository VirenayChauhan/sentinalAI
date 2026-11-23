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
        <span className="flex items-center gap-2 whitespace-nowrap">
          <Radio className="h-4 w-4 text-sky-400" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-bone-dim">Live request log</span>
        </span>
        <span className="font-mono text-[10px] tabular-nums text-bone-faint">{logs.length} entries</span>
      </summary>
      <div className="soc-scroll max-h-56 overflow-y-auto border-t border-line px-3 py-2 font-mono text-[11px]">
        {recent.length === 0 ? (
          <p className="px-1 py-2 text-bone-faint">No requests captured yet.</p>
        ) : (
          recent.map((event) => {
            const parsed = event.parsed ?? {};
            return (
              <div key={event.id} className="flex items-center gap-2 whitespace-nowrap border-b border-line/40 py-1 last:border-0">
                <span className="text-bone-faint">{String(parsed.ts ?? "").slice(11, 19)}</span>
                <span className="text-bone-dim">{parsed.method}</span>
                <span className="min-w-0 truncate text-bone-faint">
                  {parsed.path}
                  {parsed.query ? `?${parsed.query}` : ""}
                </span>
                <span className={`ml-auto ${statusColor(Number(parsed.status ?? 0))}`}>{parsed.status}</span>
                <span className="w-12 text-right tabular-nums text-bone-faint">{parsed.ms}ms</span>
              </div>
            );
          })
        )}
      </div>
    </details>
  );
}
