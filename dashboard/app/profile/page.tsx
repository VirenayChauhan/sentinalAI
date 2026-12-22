import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import MatchStats from "@/components/MatchStats";
import PrintButton from "@/components/PrintButton";
import ProfileIdentity from "@/components/ProfileIdentity";
import SavedMatches, { type RunRow } from "@/components/SavedMatches";
import { supabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your profile",
  description: "Your saved match history, attacker and defender record included.",
};

function SetupNotice() {
  return (
    <div className="rounded-[6px] border border-brand/25 bg-brand/[0.06] p-6">
      <div className="flex items-center gap-2 text-brand">
        <KeyRound className="h-4 w-4" />
        <p className="text-sm font-semibold">Profiles need a Supabase project</p>
      </div>
      <ol className="mt-4 space-y-2 text-sm leading-relaxed text-brand/80">
        <li>1. Create a free project at supabase.com.</li>
        <li>2. Enable the Google provider under Authentication → Providers (paste your Google OAuth client ID and secret).</li>
        <li>3. Run supabase/schema.sql in the Supabase SQL editor to create the runs table.</li>
        <li>
          4. Add <code className="font-mono text-[12.5px]">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono text-[12.5px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to the dashboard
          environment, then redeploy.
        </li>
      </ol>
      <p className="mt-4 text-[13px] text-brand/60">
        Watching matches works without any of this. Only saved profiles depend on it.
      </p>
    </div>
  );
}

export default async function ProfilePage() {
  if (!supabaseConfigured) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-bone-faint">
          <span className="h-px w-8 bg-brand" />
          Account
        </p>
        <h1 className="mt-3 font-serif text-3xl text-bone">Your profile</h1>
        <p className="mt-2 text-sm text-bone-dim">Saved match history lives here once accounts are switched on.</p>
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
    .select("id,run_id,winner,breach,remediated,breach_at_s,remediated_in_s,summary,created_at,llm_mode,scenario,hard_mode,detected_s,tests_passed,replay_blocked,patch_source")
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (runs ?? []) as RunRow[];

  const name =
    (user.user_metadata?.display_name as string | undefined) ??
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Player";
  const avatar = (user.user_metadata?.avatar_url as string | undefined) ?? null;
  const joined = new Date(user.created_at).toLocaleDateString("en", { month: "long", year: "numeric" });
  const provider = (user.app_metadata?.provider as string | undefined) ?? "google";

  const generated = new Date().toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });
  const blueWins = rows.filter((run) => run.winner === "blue").length;
  const redWins = rows.filter((run) => run.winner === "red").length;
  const replayBlocked = rows.filter((run) => run.replay_blocked).length;
  const llmPatched = rows.filter((run) => run.patch_source === "llm").length;

  return (
    <>
    <main className="mx-auto w-full max-w-5xl px-4 pb-20 pt-10 print:hidden">
      <div className="mb-5">
        <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-bone-faint">
          <span className="h-px w-8 bg-brand" />
          Account
        </p>
        <h1 className="mt-3 font-serif text-3xl leading-tight text-bone">Your profile</h1>
      </div>
      <div className="mb-5 flex justify-end">
        <PrintButton />
      </div>

      <ProfileIdentity name={name} email={user.email ?? null} avatar={avatar} joined={joined} canEdit />

      <div className="mt-6">
        <MatchStats runs={rows} />
      </div>

      <div className="mt-6">
        <SavedMatches initialRuns={rows} userId={user.id} loadError={Boolean(error)} />
      </div>

      <section className="mt-6 rounded-[6px] border border-line bg-coal/70 p-5">
        <h2 className="font-serif text-xl text-bone">Account details</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-bone-faint">
              <Mail className="h-3 w-3" />
              Email
            </dt>
            <dd className="mt-1 truncate text-sm text-bone-dim">{user.email}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-bone-faint">
              <ShieldCheck className="h-3 w-3" />
              Sign-in method
            </dt>
            <dd className="mt-1 text-sm capitalize text-bone-dim">{provider}</dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-bone-faint">Member since</dt>
            <dd className="mt-1 text-sm text-bone-dim">{joined}</dd>
          </div>
        </dl>
        <p className="mt-4 border-t border-line pt-3 text-[12px] leading-relaxed text-bone-faint">
          We store your name, avatar and the results of matches you run, nothing else. Deleting a match removes
          it from this account permanently.
        </p>
      </section>
    </main>

    {/* Print-only one-page match record */}
    <section className="hidden bg-white px-10 py-8 font-sans text-neutral-900 print:block">
      <div className="flex items-baseline justify-between border-b border-neutral-300 pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-500">SentinelArena · match record</p>
          <h1 className="mt-1 text-2xl font-semibold">{name} — adversarial cyber range</h1>
        </div>
        <p className="text-xs text-neutral-500">Generated {generated}</p>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-4 text-center">
        {[
          { label: "Matches", value: String(rows.length) },
          { label: "Defender wins", value: String(blueWins) },
          { label: "Replay blocked", value: String(replayBlocked) },
          { label: "Model-authored patches", value: String(llmPatched) },
        ].map((item) => (
          <div key={item.label} className="rounded border border-neutral-200 p-3">
            <p className="text-2xl font-semibold">{item.value}</p>
            <p className="mt-1 text-[10px] uppercase tracking-wide text-neutral-500">{item.label}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-neutral-600">Recent matches</h2>
      <table className="mt-2 w-full border-collapse text-[11px]">
        <thead>
          <tr className="border-b border-neutral-300 text-left text-neutral-500">
            <th className="py-1 pr-2">Date</th>
            <th className="py-1 pr-2">Scenario</th>
            <th className="py-1 pr-2">Verdict</th>
            <th className="py-1 pr-2">Mode</th>
            <th className="py-1 pr-2">Detect</th>
            <th className="py-1">Replay</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 18).map((run) => (
            <tr key={run.id} className="border-b border-neutral-200">
              <td className="py-1 pr-2">{new Date(run.created_at).toLocaleDateString("en", { dateStyle: "short" })}</td>
              <td className="py-1 pr-2">{run.scenario ?? "sqli"}</td>
              <td className="py-1 pr-2">{run.winner === "blue" ? "defender" : run.winner === "red" ? "attacker" : "draw"}</td>
              <td className="py-1 pr-2">{run.llm_mode === "groq" ? "live" : "scripted"}</td>
              <td className="py-1 pr-2">{run.detected_s != null ? `${run.detected_s}s` : "—"}</td>
              <td className="py-1">{run.replay_blocked ? "blocked" : "open"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-6 text-[10px] leading-relaxed text-neutral-500">
        SentinelArena is an isolated cyber range: a deliberately vulnerable mock API, an autonomous attacker and
        an autonomous defender. Full source and live demo: github.com/VirenayChauhan/sentinalAI ·
        sentinal-ai-delta.vercel.app. The recovered secret is never persisted; rows above are the player&apos;s own
        saved matches only.
      </p>
    </section>
    </>
  );
}
