"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { supabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

function GoogleMark() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z"
      />
    </svg>
  );
}

function LoginCard() {
  const params = useSearchParams();
  const requested = params.get("next") ?? "/profile";
  const next = requested.startsWith("/") ? requested : "/profile";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    params.get("error") === "auth" ? "That sign-in did not complete. Please try again." : null,
  );

  const signIn = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (oauthError) {
      setError(oauthError.message);
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/60 p-7 shadow-2xl shadow-black/40">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-950">
        <ShieldCheck className="h-5 w-5 text-emerald-400" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold text-zinc-100">Sign in to keep score</h1>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">
        Watching matches is free and needs no account. Sign in to save each result to your profile and see how
        the attacker and defender have traded wins over time.
      </p>

      {supabaseConfigured ? (
        <button
          type="button"
          onClick={signIn}
          disabled={busy}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 disabled:opacity-60"
        >
          <GoogleMark />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
      ) : (
        <div className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-200/90">
          <p className="font-medium">Sign-in is not configured yet.</p>
          <p className="mt-1 text-[13px] leading-relaxed text-amber-200/70">
            Add <code className="font-mono text-amber-200">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono text-amber-200">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to the dashboard
            environment, then enable the Google provider in Supabase.
          </p>
        </div>
      )}

      {error ? (
        <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-[13px] text-rose-300">
          {error}
        </p>
      ) : null}

      <p className="mt-6 text-[12px] leading-relaxed text-zinc-600">
        We store your name, avatar and the results of matches you run. Nothing else. You can sign out any time.
      </p>

      <div className="mt-6 flex items-center justify-between border-t border-zinc-800 pt-4 text-sm">
        <Link href="/" className="flex items-center gap-1.5 text-zinc-400 transition hover:text-zinc-200">
          <ArrowLeft className="h-4 w-4" />
          Back home
        </Link>
        <Link href="/arena" className="text-zinc-400 transition hover:text-zinc-200">
          Watch without an account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-6xl items-center justify-center px-4 py-16">
      <Suspense
        fallback={<div className="h-80 w-full max-w-md animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/40" />}
      >
        <LoginCard />
      </Suspense>
    </main>
  );
}
