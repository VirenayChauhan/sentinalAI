import { redirect } from "next/navigation";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import ProfileIdentity from "@/components/ProfileIdentity";
import SavedMatches, { type RunRow } from "@/components/SavedMatches";
import { supabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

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

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10">
      <div className="mb-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-50">Your profile</h1>
      </div>

      <ProfileIdentity name={name} email={user.email ?? null} avatar={avatar} joined={joined} canEdit />

      <div className="mt-6">
        <SavedMatches initialRuns={rows} userId={user.id} loadError={Boolean(error)} />
      </div>

      <section className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
        <h2 className="text-lg font-semibold text-zinc-100">Account details</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-500">
              <Mail className="h-3 w-3" />
              Email
            </dt>
            <dd className="mt-1 truncate text-sm text-zinc-300">{user.email}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-500">
              <ShieldCheck className="h-3 w-3" />
              Sign-in method
            </dt>
            <dd className="mt-1 text-sm capitalize text-zinc-300">{provider}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-zinc-500">Member since</dt>
            <dd className="mt-1 text-sm text-zinc-300">{joined}</dd>
          </div>
        </dl>
        <p className="mt-4 border-t border-zinc-800/80 pt-3 text-[12px] text-zinc-600">
          We store your name, avatar and the results of matches you run — nothing else. Deleting a match removes
          it from this account permanently.
        </p>
      </section>
    </main>
  );
}
