"use client";

import { ChevronRight } from "lucide-react";

export default function TechnicalDetails({
  label = "Technical details",
  lines,
  children,
}: {
  label?: string;
  lines?: (string | null | undefined)[];
  children?: React.ReactNode;
}) {
  const content = (lines ?? []).filter(Boolean) as string[];
  if (!content.length && !children) return null;

  return (
    <details className="group mt-3 rounded-lg border border-zinc-800/80 bg-zinc-950/50">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-[10.5px] font-medium uppercase tracking-[0.14em] text-zinc-500 transition hover:text-zinc-300">
        <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
        {label}
      </summary>
      <div className="border-t border-zinc-800/80 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-zinc-400">
        {children ??
          content.map((line, index) => (
            <div key={index} className="whitespace-pre-wrap break-words">
              {line}
            </div>
          ))}
      </div>
    </details>
  );
}
