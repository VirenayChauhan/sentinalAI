"use client";

import { CheckCircle2, ShieldCheck, Skull } from "lucide-react";
import ShareLink from "@/components/ShareLink";
import type { SimResult } from "@/lib/types";

export default function ResultBanner({
  result,
  saved,
}: {
  result: SimResult;
  saved?: boolean;
}) {
  const isBlue = result.winner === "blue";
  const isRed = result.winner === "red";

  const shell = isBlue
    ? "border-emerald-500/30 bg-emerald-500/[0.04]"
    : isRed
      ? "border-rose-500/30 bg-rose-500/[0.04]"
      : "border-line bg-coal/60";

  const stampTone = isBlue ? "text-emerald-300" : isRed ? "text-rose-300" : "text-bone-dim";
  const headline = isBlue ? "The defender won" : isRed ? "The attacker won" : "No clear winner";

  return (
    <div className={`mt-5 rounded-[6px] border p-4 sm:p-5 ${shell}`}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <span className={`stamp hidden shrink-0 sm:inline-flex ${stampTone}`}>
          {isBlue ? <ShieldCheck className="h-3.5 w-3.5" /> : isRed ? <Skull className="h-3.5 w-3.5" /> : null}
          {isBlue ? "defender wins" : isRed ? "attacker wins" : "no verdict"}
        </span>

        <div className="min-w-[240px] flex-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-bone-faint">Match result</p>
          <p className="mt-1 font-serif text-[24px] leading-tight text-bone">{headline}</p>
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-bone-dim">{result.summary}</p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-[3px] border px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] ${
                result.breach ? "border-rose-500/40 text-rose-300" : "border-emerald-500/40 text-emerald-300"
              }`}
            >
              {result.breach ? `break-in at ${result.breach_at_s}s` : "no break-in"}
            </span>
            <span
              className={`rounded-[3px] border px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] ${
                result.remediated ? "border-emerald-500/40 text-emerald-300" : "border-rose-500/40 text-rose-300"
              }`}
            >
              {result.remediated ? `fix verified at ${result.remediated_in_s}s` : "fix not verified"}
            </span>
            {result.breach ? (
              <span className="rounded-[3px] border border-rose-500/30 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-rose-300/80">
                secret recovered
              </span>
            ) : null}
            {result.hard_mode ? (
              <span className="rounded-[3px] border border-rose-500/30 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-rose-300/80">
                hard mode, no safety net
              </span>
            ) : null}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/60 pt-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-bone-faint">
            <span>
              Scenario: <span className="text-bone-dim">{result.scenario === "idor" ? "IDOR (BOLA)" : result.scenario === "traversal" ? "Path traversal" : result.scenario === "sqli" ? "SQL injection" : result.scenario}</span>
            </span>
            {result.detected_s != null ? (
              <span>
                Detected in <span className="tabular-nums text-bone-dim">{result.detected_s}s</span>
              </span>
            ) : null}
            <span>
              Tests <span className={result.tests_passed ? "text-emerald-300" : "text-rose-300"}>{result.tests_passed ? "green" : "not green"}</span>
            </span>
            <span>
              Replay <span className={result.replay_blocked ? "text-emerald-300" : "text-rose-300"}>{result.replay_blocked ? "blocked" : "not blocked"}</span>
            </span>
            {result.patch_source ? (
              <span>
                Patch by <span className="text-bone-dim">{result.patch_source === "llm" ? "model" : "safety net"}</span>
              </span>
            ) : null}
          </div>
        </div>

        <span className="flex flex-col items-end gap-2">
          <ShareLink result={result} />
          {saved ? (
            <span className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved to profile
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}
