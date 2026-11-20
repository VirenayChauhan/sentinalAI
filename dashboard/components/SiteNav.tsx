"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOut, Menu, ShieldHalf, X } from "lucide-react";
import { useUser } from "@/lib/useUser";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/arena", label: "Arena" },
  { href: "/#how", label: "How it works" },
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
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#080b10]/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900">
            <ShieldHalf className="h-4 w-4 text-sky-400" />
          </span>
          <span className="text-sm font-semibold tracking-[0.18em] text-zinc-100">SENTINEL ARENA</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => {
            const active = link.href === pathname;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-md px-3 py-1.5 text-sm transition ${
                  active ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-100"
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
                className="hidden items-center gap-2 rounded-full border border-zinc-800 py-1 pl-1 pr-3 transition hover:border-zinc-600 sm:flex"
              >
                {avatar ? (
                  <img src={avatar} alt="" className="h-7 w-7 rounded-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-300">
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="max-w-[120px] truncate text-sm text-zinc-300">{name}</span>
              </Link>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  title="Sign out"
                  className="hidden h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200 sm:flex"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-zinc-100 px-3.5 py-1.5 text-sm font-medium text-zinc-900 transition hover:bg-white"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 md:hidden"
            aria-label="Toggle navigation"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-zinc-800/80 px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2 text-sm text-zinc-300 hover:bg-zinc-900"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/profile" onClick={() => setOpen(false)} className="rounded-md px-2 py-2 text-sm text-zinc-300 hover:bg-zinc-900">
                  Your profile
                </Link>
                <form action="/auth/signout" method="post">
                  <button type="submit" className="w-full rounded-md px-2 py-2 text-left text-sm text-zinc-400 hover:bg-zinc-900">
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <Link href="/login" onClick={() => setOpen(false)} className="rounded-md px-2 py-2 text-sm text-emerald-300 hover:bg-zinc-900">
                Sign in
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
