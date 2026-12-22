"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CircleMinus, Database, ShieldCheck, Skull, Trash2, Trophy } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type RunRow = {
  id: string;
  run_id: string;
  winner: "red" | "blue" | "draw";
  breach: boolean;
  remediated: boolean;
  breach_at_s: number | null;
  remediated_in_s: number | null;
  summary: string;
  created_at: string;
  llm_mode: string;
  scenario?: string | null;
  hard_mode?: boolean | null;
  detected_s?: number | null;
  tests_passed?: boolean | null;
  replay_blocked?: boolean | null;
  patch_source?: string | null;
};

type Filter = "all" | "blue" | "red";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "blue", label: "Defender won" },
  { id: "red", label: "Attacker won" },
];

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-[6px] border border-line bg-coal/70 p-4">
      <div className="text-bone-faint">{icon}</div>
      <p className="mt-2 font-mono text-[26px] leading-none tabular-nums text-bone">{String(value).padStart(2, "0")}</p>
      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-bone-faint">{label}</p>
    </div>
  );
}

function Verdict({ winner }: { winner: RunRow["winner"] }) {
  if (winner === "blue") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[3px] border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-emerald-300">
        <ShieldCheck className="h-3 w-3" />
        defender
      </span>
    );
  }
  if (winner === "red") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[3px] border border-rose-500/30 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-rose-300">
        <Skull className="h-3 w-3" />
        attacker
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-[3px] border border-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-bone-dim">
      <CircleMinus className="h-3 w-3" />
      draw
    </span>
  );
}

export default function SavedMatches({
  initialRuns,
  userId,
  loadError,
}: {
  initialRuns: RunRow[];
  userId: string;
  loadError: boolean;
}) {
  const [runs, setRuns] = useState(initialRuns);
  const [filter, setFilter] = useState<Filter>("all");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const blueWins = runs.filter((run) => run.winner === "blue").length;
  const redWins = runs.filter((run) => run.winner === "red").length;
  const fixesVerified = runs.filter((run) => run.remediated).length;
  const autoPatched = runs.filter((run) => run.replay_blocked).length;

  const visible = useMemo(
    () => (filter === "all" ? runs : runs.filter((run) => run.winner === filter)),
    [runs, filter],
  );

  const removeOne = async (id: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setActionError(null);
    const { error } = await supabase.from("runs").delete().eq("id", id).eq("user_id", userId);
    setBusy(false);
    if (error) {
      setActionError("Could not delete this match. If the table is new, re-run the latest supabase/schema.sql.");
      return;
    }
    setRuns((prev) => prev.filter((run) => run.id !== id));
    setConfirmDelete(null);
  };

  const clearAll = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setActionError(null);
    const { error } = await supabase.from("runs").delete().eq("user_id", userId);
    setBusy(false);
    if (error) {
      setActionError("Could not clear your history. If the table is new, re-run the latest supabase/schema.sql.");
      return;
    }
    setRuns([]);
    setConfirmClear(false);
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={<Trophy className="h-4 w-4" />} label="Matches saved" value={runs.length} />
        <StatCard icon={<ShieldCheck className="h-4 w-4" />} label="Defender wins" value={blueWins} />
        <StatCard icon={<Skull className="h-4 w-4" />} label="Attacker wins" value={redWins} />
        <StatCard icon={<Database className="h-4 w-4" />} label="Fixes verified" value={fixesVerified} />
      </div>
      <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-bone-faint">
        Replay blocked by the defender in <span className="tabular-nums text-bone-dim">{autoPatched}</span> of {runs.length} logged matches
      </p>

      <section className="mt-8 rounded-[6px] border border-line bg-coal/70">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-serif text-xl text-bone">Saved matches</h2>
            <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-bone-faint">
              Results from matches run while signed in · newest first
            </p>
          </div>
          {runs.length > 0 ? (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <div className="flex rounded-[4px] border border-line p-0.5">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`rounded-[3px] px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.06em] transition max-sm:py-2 ${
                      filter === item.id ? "bg-raised text-bone" : "text-bone-faint hover:text-bone-dim"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {confirmClear ? (
                <span className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={clearAll}
                    disabled={busy}
                    className="rounded-[4px] border border-rose-500/40 px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.06em] text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-60 max-sm:py-2"
                  >
                    Delete all {runs.length}?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-[4px] px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.06em] text-bone-faint transition hover:text-bone-dim max-sm:py-2"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-[4px] px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.06em] text-bone-faint transition hover:text-rose-300 max-sm:py-2"
                >
                  Clear history
                </button>
              )}
            </div>
          ) : null}
        </div>

        {actionError ? (
          <div className="mx-5 mt-4 rounded-[5px] border border-rose-500/30 bg-rose-500/5 px-3.5 py-2.5 text-[12.5px] text-rose-200/80">
            {actionError}
          </div>
        ) : null}

        <div className="p-5">
          {loadError ? (
            <div className="rounded-[6px] border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-200/80">
              Could not load history. If this is a new project, run{" "}
              <code className="font-mono text-rose-200">supabase/schema.sql</code> first.
            </div>
          ) : runs.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-line px-6 py-12 text-center">
              <p className="text-sm text-bone-dim">No saved matches yet.</p>
              <p className="mt-1 font-mono text-[11px] text-bone-faint">
                Start a match while signed in and the result will appear here automatically.
              </p>
              <Link
                href="/arena"
                className="mt-5 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-brand transition hover:text-brand-strong"
              >
                Enter the arena
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : visible.length === 0 ? (
            <p className="py-8 text-center font-mono text-[11px] text-bone-faint">No matches with that verdict yet.</p>
          ) : (
            <ul className="space-y-2">
              {visible.map((run) => (
                <li key={run.id} className="rounded-[6px] border border-line bg-night/50 p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <Verdict winner={run.winner} />
                    <span className="font-mono text-[11px] tabular-nums text-bone-faint">
                      {new Date(run.created_at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                    <span className="rounded-[3px] border border-line px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-bone-faint">
                      {run.llm_mode === "groq" ? "live model" : "scripted"}
                    </span>
                    {run.scenario ? (
                      <span className="rounded-[3px] border border-line px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-bone-faint">
                        {run.scenario === "idor" ? "IDOR" : run.scenario === "traversal" ? "Traversal" : run.scenario === "sqli" ? "SQLi" : run.scenario}
                      </span>
                    ) : null}
                    {run.replay_blocked ? (
                      <span className="rounded-[3px] border border-emerald-500/30 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-emerald-300">
                        replay blocked{run.detected_s != null ? ` · ${run.detected_s}s` : ""}
                      </span>
                    ) : null}
                    {run.patch_source ? (
                      <span className="rounded-[3px] border border-line px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-bone-faint">
                        patch by {run.patch_source === "llm" ? "model" : "safety net"}
                      </span>
                    ) : null}
                    <span className="ml-auto font-mono text-[10px] text-bone-faint">{run.run_id}</span>
                    {confirmDelete === run.id ? (
                      <span className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => removeOne(run.id)}
                          disabled={busy}
                          className="rounded-[4px] border border-rose-500/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-60 max-sm:px-2.5 max-sm:py-1.5"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-bone-faint transition hover:text-bone-dim max-sm:px-2 max-sm:py-1.5"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(run.id)}
                        title="Delete this match"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-bone-faint transition hover:bg-raised hover:text-rose-300 max-sm:-mr-1.5 max-sm:h-9 max-sm:w-9"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-bone-dim">{run.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em]">
                    <span
                      className={`rounded-[3px] border px-2 py-0.5 ${
                        run.breach ? "border-rose-500/30 text-rose-300" : "border-emerald-500/30 text-emerald-300"
                      }`}
                    >
                      {run.breach ? `break-in at ${run.breach_at_s}s` : "no break-in"}
                    </span>
                    <span
                      className={`rounded-[3px] border px-2 py-0.5 ${
                        run.remediated ? "border-emerald-500/30 text-emerald-300" : "border-rose-500/30 text-rose-300"
                      }`}
                    >
                      {run.remediated ? `fix verified at ${run.remediated_in_s}s` : "fix not verified"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
