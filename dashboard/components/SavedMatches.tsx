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
};

type Filter = "all" | "blue" | "red";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "blue", label: "Defender won" },
  { id: "red", label: "Attacker won" },
];

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
      <div className="text-zinc-500">{icon}</div>
      <p className="mt-2 text-2xl font-semibold text-zinc-100">{value}</p>
      <p className="text-[12px] text-zinc-500">{label}</p>
    </div>
  );
}

function Verdict({ winner }: { winner: RunRow["winner"] }) {
  if (winner === "blue") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 px-2 py-0.5 text-[11px] text-emerald-300">
        <ShieldCheck className="h-3 w-3" />
        Defender
      </span>
    );
  }
  if (winner === "red") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 px-2 py-0.5 text-[11px] text-rose-300">
        <Skull className="h-3 w-3" />
        Attacker
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-400">
      <CircleMinus className="h-3 w-3" />
      Draw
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

      <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/40">
        <div className="flex flex-wrap items-center gap-3 border-b border-zinc-800/80 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Saved matches</h2>
            <p className="text-[12.5px] text-zinc-500">
              Results from matches you ran while signed in. Newest first.
            </p>
          </div>
          {runs.length > 0 ? (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-zinc-800 p-0.5">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`rounded-md px-2.5 py-1 text-[12px] transition ${
                      filter === item.id ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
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
                    className="rounded-md border border-rose-500/40 px-2.5 py-1 text-[12px] text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-60"
                  >
                    Delete all {runs.length}?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-md px-2 py-1 text-[12px] text-zinc-500 transition hover:text-zinc-300"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-md px-2 py-1 text-[12px] text-zinc-500 transition hover:text-rose-300"
                >
                  Clear history
                </button>
              )}
            </div>
          ) : null}
        </div>

        {actionError ? (
          <div className="mx-5 mt-4 rounded-lg border border-rose-500/30 bg-rose-500/5 px-3.5 py-2.5 text-[12.5px] text-rose-200/80">
            {actionError}
          </div>
        ) : null}

        <div className="p-5">
          {loadError ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-200/80">
              Could not load history. If this is a new project, run{" "}
              <code className="font-mono text-rose-200">supabase/schema.sql</code> first.
            </div>
          ) : runs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 px-6 py-12 text-center">
              <p className="text-sm text-zinc-400">No saved matches yet.</p>
              <p className="mt-1 text-[12.5px] text-zinc-600">
                Start a match while signed in and the result will appear here automatically.
              </p>
              <Link
                href="/arena"
                className="mt-5 inline-flex items-center gap-1.5 text-sm text-emerald-300 transition hover:text-emerald-200"
              >
                Enter the arena
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : visible.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-zinc-500">No matches with that verdict yet.</p>
          ) : (
            <ul className="space-y-2">
              {visible.map((run) => (
                <li key={run.id} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <Verdict winner={run.winner} />
                    <span className="text-[12px] text-zinc-500">
                      {new Date(run.created_at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                    <span className="rounded-full border border-zinc-800 px-2 py-0.5 text-[10.5px] uppercase tracking-wider text-zinc-500">
                      {run.llm_mode === "groq" ? "live ai" : "rehearsed"}
                    </span>
                    <span className="ml-auto font-mono text-[10.5px] text-zinc-600">{run.run_id}</span>
                    {confirmDelete === run.id ? (
                      <span className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => removeOne(run.id)}
                          disabled={busy}
                          className="rounded-md border border-rose-500/40 px-2 py-0.5 text-[11px] text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-60"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="rounded-md px-1.5 py-0.5 text-[11px] text-zinc-500 transition hover:text-zinc-300"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(run.id)}
                        title="Delete this match"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-600 transition hover:bg-zinc-800 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-zinc-400">{run.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    <span
                      className={`rounded-full border px-2 py-0.5 ${
                        run.breach ? "border-rose-500/30 text-rose-300" : "border-emerald-500/30 text-emerald-300"
                      }`}
                    >
                      {run.breach ? `break-in at ${run.breach_at_s}s` : "no break-in"}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 ${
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
