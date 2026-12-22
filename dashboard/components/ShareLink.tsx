"use client";

import { useMemo, useState } from "react";
import { Link2, Check } from "lucide-react";
import type { SimResult } from "@/lib/types";

export default function ShareLink({ result }: { result: SimResult }) {
  const [copied, setCopied] = useState(false);
  const href = useMemo(() => {
    const query = new URLSearchParams();
    query.set("scenario", result.scenario);
    query.set("winner", result.winner);
    if (result.breach_at_s !== null) query.set("breach_at_s", String(result.breach_at_s));
    if (result.remediated_in_s !== null) query.set("remediated_in_s", String(result.remediated_in_s));
    if (result.detected_s !== null) query.set("detected_s", String(result.detected_s));
    if (result.patch_source) query.set("patch", result.patch_source);
    return `/share?${query.toString()}`;
  }, [result]);

  const copy = async () => {
    try {
      const absolute = `${window.location.origin}${href}`;
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy the share link:", `${window.location.origin}${href}`);
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-[4px] border border-line px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-bone-dim transition hover:border-bone-faint hover:text-bone"
      title="Copy a shareable link with this match's result"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Link2 className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Share"}
    </button>
  );
}
