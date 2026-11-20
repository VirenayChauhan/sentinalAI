"use client";

import { useEffect, useRef } from "react";
import type { Tone } from "@/lib/narrative";
import TechnicalDetails from "./TechnicalDetails";

export type FeedItem = {
  id: number | string;
  tag: string;
  title: string;
  body: string;
  tone: Tone;
  details?: string[];
};

const TONE: Record<Tone, { dot: string; text: string; border: string }> = {
  recon: { dot: "bg-zinc-400", text: "text-zinc-400", border: "border-zinc-800" },
  probe: { dot: "bg-amber-400", text: "text-amber-300", border: "border-amber-500/20" },
  exploit: { dot: "bg-orange-400", text: "text-orange-300", border: "border-orange-500/25" },
  breakthrough: { dot: "bg-rose-400", text: "text-rose-300", border: "border-rose-500/30" },
  detect: { dot: "bg-sky-400", text: "text-sky-300", border: "border-sky-500/30" },
  fix: { dot: "bg-emerald-400", text: "text-emerald-300", border: "border-emerald-500/25" },
  verified: { dot: "bg-emerald-400", text: "text-emerald-300", border: "border-emerald-500/30" },
  danger: { dot: "bg-rose-500", text: "text-rose-300", border: "border-rose-500/30" },
  neutral: { dot: "bg-zinc-500", text: "text-zinc-400", border: "border-zinc-800" },
};

export default function NarrativeFeed({
  items,
  title,
  subtitle,
  empty,
  icon,
  accent,
}: {
  items: FeedItem[];
  title: string;
  subtitle: string;
  empty: string;
  icon: React.ReactNode;
  accent: "rose" | "emerald";
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const count = items.length;

  useEffect(() => {
    const element = scroller.current;
    if (element && nearBottom.current) element.scrollTop = element.scrollHeight;
  }, [count]);

  const accentClasses =
    accent === "rose"
      ? "border-rose-500/30 bg-rose-500/5 text-rose-300"
      : "border-emerald-500/30 bg-emerald-500/5 text-emerald-300";

  return (
    <section className="panel flex min-h-0 flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-2 border-b border-zinc-800/80 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg border ${accentClasses}`}>{icon}</span>
          <div>
            <p className="text-sm font-semibold text-zinc-100">{title}</p>
            <p className="text-[11px] text-zinc-500">{subtitle}</p>
          </div>
        </div>
        <span className="rounded-full border border-zinc-800 px-2 py-0.5 font-mono text-[10px] text-zinc-500">
          {items.length}
        </span>
      </header>

      <div
        ref={scroller}
        onScroll={() => {
          const element = scroller.current;
          if (!element) return;
          nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
        }}
        className="soc-scroll flex max-h-[480px] flex-1 flex-col gap-2.5 overflow-y-auto p-3"
      >
        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-zinc-800 px-4 py-10 text-center text-[12.5px] leading-relaxed text-zinc-600">
            {empty}
          </div>
        ) : (
          items.map((item) => {
            const tone = TONE[item.tone];
            return (
              <article key={item.id} className={`rounded-xl border bg-zinc-900/40 p-3.5 ${tone.border}`}>
                <div className="flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                  <span className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${tone.text}`}>
                    {item.tag}
                  </span>
                </div>
                <h3 className="mt-1.5 text-[13.5px] font-medium leading-snug text-zinc-100">{item.title}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-400">{item.body}</p>
                {item.details?.length ? <TechnicalDetails lines={item.details} /> : null}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
