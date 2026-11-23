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
    <div className="rounded-[8px] border border-[#c6bba1] bg-paper p-8 text-ink shadow-[0_50px_120px_-50px_rgba(0,0,0,0.95)] max-sm:p-6">
      <div className="flex items-start justify-between">
        <span className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-ink/15 bg-ink">
          <ShieldCheck className="h-5 w-5 text-brand" />
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-dim">Sign in</span>
      </div>

      <h1 className="mt-7 font-serif text-[32px] leading-[1.08] tracking-[-0.01em]">Keep score of the match.</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-ink-dim">
        Watching is free and needs no account. Sign in to save each result to your profile and see how the
        attacker and defender have traded wins.
      </p>

      {supabaseConfigured ? (
        <button
          type="button"
          onClick={signIn}
          disabled={busy}
          className="mt-7 flex w-full items-center justify-center gap-2.5 rounded-[5px] border border-ink/15 bg-white px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-[#f7f3ea] disabled:opacity-60"
        >
          <GoogleMark />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
      ) : (
        <div className="mt-7 rounded-[5px] border border-[#b08324]/40 bg-[#f6e7c4] p-4">
          <p className="text-sm font-medium text-[#6b4e12]">Sign-in is not configured yet.</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[#6b4e12]/80">
            Add <code className="font-mono text-[12px]">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono text-[12px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to the dashboard
            environment, then enable the Google provider in Supabase.
          </p>
        </div>
      )}

      {error ? (
        <p className="mt-4 rounded-[5px] border border-[#a2412f]/40 bg-[#f7e3dd] px-3 py-2 text-[13px] text-[#8f2f22]">
          {error}
        </p>
      ) : null}

      <p className="mt-7 text-[12px] leading-relaxed text-ink-dim/80">
        We store your name, avatar and the results of matches you run. Nothing else. You can sign out any time.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#c6bba1] pt-4 font-mono text-[10.5px] uppercase tracking-[0.12em]">
        <Link href="/" className="flex items-center gap-1.5 text-ink-dim transition hover:text-ink max-sm:py-2">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back home
        </Link>
        <Link href="/arena" className="text-ink-dim transition hover:text-ink max-sm:inline-block max-sm:py-2">
          Watch without an account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-6xl flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <Suspense
          fallback={<div className="h-[420px] w-full animate-pulse rounded-[8px] border border-[#c6bba1] bg-paper/60" />}
        >
          <LoginCard />
        </Suspense>
        <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-bone-faint">
          Signing in is optional
        </p>
      </div>
    </main>
  );
}
