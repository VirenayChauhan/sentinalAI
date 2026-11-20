"use client";

import Link from "next/link";
import { CheckCircle2, CircleMinus, ShieldCheck, Skull } from "lucide-react";
import type { SimResult } from "@/lib/types";

export default function ResultBanner({
  result,
  saved,
  canSave,
}: {
  result: SimResult;
  saved?: boolean;
  canSave?: boolean;
}) {
  const isBlue = result.winner === "blue";
  const isRed = result.winner === "red";

  const shell = isBlue
    ? "border-emerald-500/30 bg-emerald-500/5"
    : isRed
      ? "border-rose-500/30 bg-rose-500/5"
      : "border-zinc-700 bg-zinc-900/40";

  const iconTone = isBlue ? "text-emerald-300" : isRed ? "text-rose-300" : "text-zinc-400";
  const headline = isBlue ? "The defender won" : isRed ? "The attacker won" : "No clear winner";

  return (
    <div className={`mt-4 rounded-2xl border p-4 sm:p-5 ${shell}`}>
      <div className="flex flex-wrap items-start gap-4">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 ${iconTone}`}>
          {isBlue ? <ShieldCheck className="h-5 w-5" /> : isRed ? <Skull className="h-5 w-5" /> : <CircleMinus className="h-5 w-5" />}
        </span>

        <div className="min-w-[240px] flex-1">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Result</p>
          <p className="mt-1 text-lg font-semibold text-zinc-50">{headline}</p>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-400">{result.summary}</p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] ${
                result.breach ? "border-rose-500/40 text-rose-300" : "border-emerald-500/40 text-emerald-300"
              }`}
            >
              {result.breach ? `Break-in at ${result.breach_at_s}s` : "No break-in"}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] ${
                result.remediated ? "border-emerald-500/40 text-emerald-300" : "border-rose-500/40 text-rose-300"
              }`}
            >
              {result.remediated ? `Fix verified at ${result.remediated_in_s}s` : "Fix not verified"}
            </span>
            {result.breach ? (
              <span className="rounded-full border border-rose-500/30 px-2 py-0.5 text-[11px] text-rose-300/80">
                Secret recovered
              </span>
            ) : null}
          </div>
        </div>

        {saved ? (
          <span className="flex items-center gap-1.5 text-[11px] text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Saved to your profile
          </span>
        ) : canSave ? (
          <Link href="/login?next=/arena" className="text-[11px] text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline">
            Sign in to save this result
          </Link>
        ) : null}
      </div>
    </div>
  );
}
