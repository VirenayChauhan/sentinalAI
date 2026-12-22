"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Github, LogOut, Menu, ShieldHalf, X } from "lucide-react";
import { useUser } from "@/lib/useUser";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/arena", label: "Arena" },
];

export default function SiteNav() {
  const { user } = useUser();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const name =
    (user?.user_metadata?.display_name as string | undefined) ??
    (user?.user_metadata?.full_name as string | undefined) ??
    (user?.user_metadata?.name as string | undefined) ??
    user?.email?.split("@")[0] ??
    "Player";
  const avatar = user?.user_metadata?.avatar_url as string | undefined;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-baseline gap-2.5" onClick={() => setOpen(false)}>
          <span className="flex h-7 w-7 translate-y-1 items-center justify-center rounded-[5px] border border-line bg-coal">
            <ShieldHalf className="h-4 w-4 text-brand" />
          </span>
          <span className="font-serif text-[19px] leading-none text-bone">Sentinel</span>
          <span className="font-mono text-[9.5px] tracking-[0.26em] text-bone-faint">ARENA</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <a
            href="https://github.com/VirenayChauhan/sentinalAI"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-bone-dim transition hover:text-bone"
            title="Source code on GitHub"
          >
            <Github className="h-4 w-4" />
            GitHub
          </a>
          {LINKS.map((link) => {
            const active = link.href === pathname;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`font-mono text-[11px] uppercase tracking-[0.16em] transition ${
                  active ? "text-brand" : "text-bone-dim hover:text-bone"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/profile"
                className="hidden items-center gap-2 rounded-[4px] border border-line py-1 pl-1 pr-3 transition hover:border-bone-faint sm:flex"
              >
                {avatar ? (
                  <img
                    src={avatar}
                    alt=""
                    className="h-6 w-6 rounded-[3px] object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-raised font-mono text-[11px] font-semibold text-bone-dim">
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="max-w-[120px] truncate text-[13px] text-bone-dim">{name}</span>
              </Link>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  title="Sign out"
                  className="hidden h-8 w-8 items-center justify-center rounded-[4px] text-bone-faint transition hover:bg-coal hover:text-bone sm:flex"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : pathname === "/login" ? null : (
            <Link
              href="/login"
              className="rounded-[5px] border border-line px-3.5 py-1.5 text-[13px] font-medium text-bone transition hover:border-bone-faint max-sm:py-2.5"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="flex h-8 w-8 items-center justify-center rounded-[4px] text-bone-dim max-sm:-mr-1 max-sm:h-10 max-sm:w-10 md:hidden"
            aria-label="Toggle navigation"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-line px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <a
              href="https://github.com/VirenayChauhan/sentinalAI"
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="rounded-[4px] px-2 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-bone-dim hover:bg-coal max-sm:py-3"
            >
              GitHub
            </a>
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-[4px] px-2 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-bone-dim hover:bg-coal max-sm:py-3"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="rounded-[4px] px-2 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-bone-dim hover:bg-coal max-sm:py-3"
                >
                  Your profile
                </Link>
                <form action="/auth/signout" method="post">
                  <button
                    type="submit"
                    className="w-full rounded-[4px] px-2 py-2 text-left font-mono text-[11px] uppercase tracking-[0.16em] text-bone-faint hover:bg-coal max-sm:py-3"
                  >
                    Sign out
                  </button>
                </form>
              </>
            ) : pathname === "/login" ? null : (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="rounded-[4px] px-2 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-brand hover:bg-coal max-sm:py-3"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
