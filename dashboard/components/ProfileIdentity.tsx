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
    <div className="rounded-[6px] border border-line bg-coal/70 p-5">
      <div className="flex flex-wrap items-center gap-4">
        {avatar ? (
          <img
            src={avatar}
            alt=""
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-[6px] border border-line object-cover"
          />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-[6px] border border-line bg-night font-serif text-2xl text-bone-dim">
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
                className="min-w-0 flex-1 rounded-[5px] border border-line bg-night px-3 py-1.5 font-serif text-[22px] text-bone outline-none focus:border-brand/60"
              />
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] bg-brand text-[#181610] transition hover:bg-brand-strong disabled:opacity-60 max-sm:h-9 max-sm:w-9"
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] text-bone-faint transition hover:bg-raised max-sm:h-9 max-sm:w-9"
                title="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-[26px] leading-tight text-bone">{name}</h2>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-bone-faint transition hover:bg-raised hover:text-bone max-sm:h-9 max-sm:w-9"
                  title="Edit display name"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          )}
          <p className="mt-0.5 text-sm text-bone-dim">{email}</p>
          <p className="font-mono text-[11px] text-bone-faint">Member since {joined}</p>
          {error ? <p className="mt-1 text-[12px] text-rose-400">{error}</p> : null}
        </div>

        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-[5px] border border-line px-3.5 py-2 text-sm text-bone-dim transition hover:border-bone-faint hover:text-bone"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
