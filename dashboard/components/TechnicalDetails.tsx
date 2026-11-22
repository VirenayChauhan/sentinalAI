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
    <details className="group mt-3 rounded-[5px] border border-line/80 bg-night/55">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-bone-faint transition hover:text-bone-dim">
        <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
        {label}
      </summary>
      <div className="soc-scroll overflow-x-auto border-t border-line/80 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-bone-dim">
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
