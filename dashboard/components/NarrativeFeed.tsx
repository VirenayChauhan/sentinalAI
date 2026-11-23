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

const TONE: Record<Tone, { bar: string; text: string }> = {
  recon: { bar: "bg-bone-faint", text: "text-bone-dim" },
  probe: { bar: "bg-amber-400", text: "text-amber-300" },
  exploit: { bar: "bg-orange-400", text: "text-orange-300" },
  breakthrough: { bar: "bg-rose-400", text: "text-rose-300" },
  detect: { bar: "bg-sky-400", text: "text-sky-300" },
  fix: { bar: "bg-emerald-400", text: "text-emerald-300" },
  verified: { bar: "bg-emerald-400", text: "text-emerald-300" },
  danger: { bar: "bg-rose-500", text: "text-rose-300" },
  neutral: { bar: "bg-bone-dim", text: "text-bone-faint" },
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
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-8 w-8 items-center justify-center rounded-[5px] border ${accentClasses}`}>{icon}</span>
          <div>
            <p className="font-serif text-[17px] leading-tight text-bone">{title}</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone-faint">{subtitle}</p>
          </div>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-bone-faint">{String(items.length).padStart(2, "0")}</span>
      </header>

      <div
        ref={scroller}
        onScroll={() => {
          const element = scroller.current;
          if (!element) return;
          nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
        }}
        className="soc-scroll flex max-h-[480px] flex-1 flex-col gap-2 overflow-y-auto p-3"
      >
        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-[6px] border border-dashed border-line px-4 py-10 text-center font-mono text-[11px] leading-relaxed text-bone-faint">
            {empty}
          </div>
        ) : (
          items.map((item) => {
            const tone = TONE[item.tone];
            return (
              <article key={item.id} className="relative shrink-0 overflow-hidden rounded-[6px] border border-line bg-night/50 p-3.5 pl-4">
                <span className={`absolute inset-y-3 left-0 w-[2px] ${tone.bar}`} />
                <div className="flex items-center gap-1.5">
                  <span className={`font-mono text-[9.5px] font-semibold uppercase tracking-[0.18em] ${tone.text}`}>
                    {item.tag}
                  </span>
                </div>
                <h3 className="mt-1.5 text-[13.5px] font-medium leading-snug text-bone">{item.title}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-bone-dim">{item.body}</p>
                {item.details?.length ? <TechnicalDetails lines={item.details} /> : null}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
