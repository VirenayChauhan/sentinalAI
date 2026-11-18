"use client";

import { Minus, ShieldCheck, Skull } from "lucide-react";
import type { SimResult } from "@/lib/types";

export default function ResultBanner({ result }: { result: SimResult }) {
  const isBlue = result.winner === "blue";
  const isRed = result.winner === "red";

  return (
    <div
      className="panel flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5"
      style={{
        borderColor: isBlue ? "rgba(16,185,129,.4)" : isRed ? "rgba(244,63,94,.4)" : undefined,
      }}
    >
      <div className="flex items-center gap-2">
        {isBlue ? (
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
        ) : isRed ? (
          <Skull className="h-5 w-5 text-rose-400" />
        ) : (
          <Minus className="h-5 w-5 text-zinc-400" />
        )}
        <span
          className={`text-sm font-semibold uppercase tracking-[0.2em] ${
            isBlue ? "text-emerald-300" : isRed ? "text-rose-300" : "text-zinc-300"
          }`}
        >
          {isBlue ? "blue // containment" : isRed ? "red // compromised" : "stalemate"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-wider">
        <span
          className={`border px-1.5 py-0.5 ${
            result.breach ? "border-rose-500/50 text-rose-300" : "border-emerald-500/50 text-emerald-300"
          }`}
        >
          {result.breach ? `breach @ ${result.breach_at_s}s` : "no breach"}
        </span>
        <span
          className={`border px-1.5 py-0.5 ${
            result.remediated ? "border-emerald-500/50 text-emerald-300" : "border-rose-500/50 text-rose-300"
          }`}
        >
          {result.remediated ? `remediated @ ${result.remediated_in_s}s` : "not remediated"}
        </span>
        {result.flag ? (
          <span className="border border-zinc-700 px-1.5 py-0.5 text-zinc-400">{result.flag}</span>
        ) : null}
      </div>
      <p className="min-w-[240px] flex-1 text-[11px] text-zinc-400">{result.summary}</p>
    </div>
  );
}
