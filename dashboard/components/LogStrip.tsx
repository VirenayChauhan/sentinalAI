"use client";

import type { WarEvent } from "@/lib/types";

function statusColor(status: number): string {
  if (status >= 500) return "text-rose-400";
  if (status >= 400) return "text-amber-400";
  return "text-emerald-400";
}

export default function LogStrip({ logs }: { logs: WarEvent[] }) {
  const recent = logs.slice(-7);
  return (
    <div className="panel flex min-h-0 flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-zinc-400">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          live access log
        </div>
        <div className="text-[10px] text-zinc-600">{logs.length} entries</div>
      </header>
      <div className="soc-scroll max-h-36 overflow-y-auto px-3 py-2 text-[10px] leading-relaxed">
        {recent.length === 0 ? (
          <div className="text-zinc-600">no traffic captured</div>
        ) : (
          recent.map((event) => {
            const parsed = event.parsed ?? {};
            const stamp = String(parsed.ts ?? "").slice(11, 19);
            return (
              <div key={event.id} className="flex gap-2 whitespace-nowrap">
                <span className="text-zinc-600">{stamp}</span>
                <span className="text-zinc-400">{parsed.method}</span>
                <span className="truncate text-zinc-500">
                  {parsed.path}
                  {parsed.query ? `?${parsed.query}` : ""}
                </span>
                <span className={`ml-auto ${statusColor(Number(parsed.status ?? 0))}`}>{parsed.status}</span>
                <span className="text-zinc-600">{parsed.ms}ms</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
