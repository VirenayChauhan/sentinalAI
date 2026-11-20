/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CircleMinus, Database, KeyRound, Play, ShieldCheck, Skull, Trophy } from "lucide-react";
import { supabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type RunRow = {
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

function SetupNotice() {
  return (
    <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-6">
      <div className="flex items-center gap-2 text-amber-200">
        <KeyRound className="h-4 w-4" />
        <p className="text-sm font-semibold">Profiles need a Supabase project</p>
      </div>
      <ol className="mt-4 space-y-2 text-sm leading-relaxed text-amber-100/70">
        <li>1. Create a free project at supabase.com.</li>
        <li>2. Enable the Google provider under Authentication → Providers (paste your Google OAuth client ID and secret).</li>
        <li>3. Run supabase/schema.sql in the Supabase SQL editor to create the runs table.</li>
        <li>
          4. Add <code className="font-mono text-amber-200">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono text-amber-200">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to the dashboard
          environment, then redeploy.
        </li>
      </ol>
      <p className="mt-4 text-[13px] text-amber-100/60">
        Watching matches works without any of this — only saved profiles depend on it.
      </p>
    </div>
  );
}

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

export default async function ProfilePage() {
  if (!supabaseConfigured) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <h1 className="text-2xl font-semibold text-zinc-50">Your profile</h1>
        <p className="mt-2 text-sm text-zinc-400">Saved match history lives here once accounts are switched on.</p>
        <div className="mt-6">
          <SetupNotice />
        </div>
      </main>
    );
  }

  const supabase = createSupabaseServerClient();
  if (!supabase) redirect("/login?next=/profile");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/profile");

  const { data: runs, error } = await supabase
    .from("runs")
    .select("id,run_id,winner,breach,remediated,breach_at_s,remediated_in_s,summary,created_at,llm_mode")
    .order("created_at", { ascending: false })
    .limit(40);

  const rows = (runs ?? []) as RunRow[];
  const blueWins = rows.filter((run) => run.winner === "blue").length;
  const redWins = rows.filter((run) => run.winner === "red").length;
  const fixesVerified = rows.filter((run) => run.remediated).length;

  const name =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Player";
  const avatar = user.user_metadata?.avatar_url as string | undefined;
  const joined = new Date(user.created_at).toLocaleDateString("en", { month: "long", year: "numeric" });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-14 pt-10">
      <div className="flex flex-wrap items-center gap-4">
        {avatar ? (
          <img
            src={avatar}
            alt=""
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-2xl border border-zinc-800 object-cover"
          />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-xl font-semibold text-zinc-300">
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-[200px]">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">{name}</h1>
          <p className="text-sm text-zinc-500">{user.email}</p>
          <p className="text-[12px] text-zinc-600">Signed in since {joined}</p>
        </div>
        <Link
          href="/arena"
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
        >
          <Play className="h-4 w-4" />
          Watch a match
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={<Trophy className="h-4 w-4" />} label="Matches saved" value={rows.length} />
        <StatCard icon={<ShieldCheck className="h-4 w-4" />} label="Defender wins" value={blueWins} />
        <StatCard icon={<Skull className="h-4 w-4" />} label="Attacker wins" value={redWins} />
        <StatCard icon={<Database className="h-4 w-4" />} label="Fixes verified" value={fixesVerified} />
      </div>

      <section className="mt-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Your matches</h2>
            <p className="text-[12.5px] text-zinc-500">Results from matches you watched while signed in.</p>
          </div>
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-200/80">
            Could not load history. If this is a new project, run{" "}
            <code className="font-mono text-rose-200">supabase/schema.sql</code> first.
          </div>
        ) : rows.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-zinc-800 px-6 py-14 text-center">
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
        ) : (
          <ul className="mt-4 space-y-2">
            {rows.map((run) => (
              <li key={run.id} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Verdict winner={run.winner} />
                  <span className="text-[12px] text-zinc-500">
                    {new Date(run.created_at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                  <span className="rounded-full border border-zinc-800 px-2 py-0.5 text-[10.5px] uppercase tracking-wider text-zinc-500">
                    {run.llm_mode === "groq" ? "live ai" : "rehearsed"}
                  </span>
                  <span className="ml-auto font-mono text-[10.5px] text-zinc-600">{run.run_id}</span>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-zinc-400">{run.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <span className={`rounded-full border px-2 py-0.5 ${run.breach ? "border-rose-500/30 text-rose-300" : "border-emerald-500/30 text-emerald-300"}`}>
                    {run.breach ? `break-in at ${run.breach_at_s}s` : "no break-in"}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 ${run.remediated ? "border-emerald-500/30 text-emerald-300" : "border-rose-500/30 text-rose-300"}`}>
                    {run.remediated ? `fix verified at ${run.remediated_in_s}s` : "fix not verified"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
