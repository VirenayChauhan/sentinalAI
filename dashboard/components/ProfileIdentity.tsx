"use client";

/* eslint-disable @next/next/no-img-element */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, LogOut, Pencil, X } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Props = {
  name: string;
  email: string | null;
  avatar: string | null;
  joined: string;
  canEdit: boolean;
};

export default function ProfileIdentity({ name, email, avatar, joined, canEdit }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const next = value.trim();
    if (!next) {
      setError("Pick a name first.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSaving(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ data: { display_name: next } });
    setSaving(false);
    if (updateError) {
      setError("Could not save your name. Try again.");
      return;
    }
    setEditing(false);
    router.refresh();
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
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

        <div className="min-w-[200px] flex-1">
          {editing ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={value}
                onChange={(event) => setValue(event.target.value)}
                maxLength={48}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-lg font-semibold text-zinc-100 outline-none focus:border-emerald-500/60"
              />
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500 text-emerald-950 transition hover:bg-emerald-400 disabled:opacity-60"
                title="Save name"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setValue(name);
                  setError(null);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition hover:bg-zinc-800"
                title="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">{name}</h1>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
                  title="Edit display name"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          )}
          <p className="mt-0.5 text-sm text-zinc-500">{email}</p>
          <p className="text-[12px] text-zinc-600">Member since {joined}</p>
          {error ? <p className="mt-1 text-[12px] text-rose-400">{error}</p> : null}
        </div>

        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3.5 py-2 text-sm text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
