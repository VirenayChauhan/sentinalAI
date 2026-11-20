"use client";

import { Fragment } from "react";
import { ArrowRight } from "lucide-react";

const COLORS: Record<string, string> = {
  idle: "#3f3f46",
  attacking: "#f43f5e",
  degraded: "#f59e0b",
  patching: "#eab308",
  secure: "#34d399",
};

const TECHNIQUE_BADGE: Record<string, string> = {
  RECON: "looking around",
  PROBE: "testing input",
  SQLi: "injecting commands",
  SUBMIT: "claiming the win",
};

const API_BADGE: Record<string, string> = {
  degraded: "erroring",
  patching: "being fixed",
  secure: "fixed",
};

type Stage = {
  kind: string;
  label: string;
  sub: string;
  badge: string | null;
  color: string;
  active: boolean;
};

export default function AttackGraph({
  nodeStates,
  technique,
}: {
  nodeStates: Record<string, string>;
  technique?: string;
}) {
  const redState = nodeStates.red ?? "idle";
  const apiState = nodeStates.api ?? "idle";
  const attacking = redState === "attacking";

  const stages: Stage[] = [
    {
      kind: "Attacker",
      label: "The attacker",
      sub: attacking ? "hunting for a way in" : "waiting to start",
      badge: attacking ? TECHNIQUE_BADGE[technique ?? "RECON"] ?? "probing" : null,
      color: COLORS[redState] ?? COLORS.idle,
      active: attacking,
    },
    {
      kind: "Observer",
      label: "Traffic log",
      sub: "every request is recorded",
      badge: attacking ? "watching" : null,
      color: attacking ? "#38bdf8" : COLORS.idle,
      active: attacking,
    },
    {
      kind: "Victim",
      label: "The demo app",
      sub: "user search endpoint",
      badge: API_BADGE[apiState] ?? null,
      color: COLORS[apiState] ?? COLORS.idle,
      active: apiState === "degraded" || apiState === "patching",
    },
    {
      kind: "Data",
      label: "Private data",
      sub: "users + the secret",
      badge: apiState === "degraded" ? "at risk" : apiState === "secure" ? "protected" : null,
      color: apiState === "degraded" ? "#f43f5e" : apiState === "secure" ? "#34d399" : COLORS.idle,
      active: apiState === "degraded",
    },
  ];

  return (
    <div className="flex h-full w-full items-center px-4 pt-8 sm:px-6">
      {/* Desktop: four stages in a row */}
      <div className="hidden w-full items-stretch justify-between gap-1.5 md:flex">
        {stages.map((stage, index) => (
          <Fragment key={stage.label}>
            <div
              className="min-w-0 flex-1 rounded-xl border bg-zinc-950/70 px-3 py-3"
              style={{
                borderColor: stage.color,
                boxShadow: stage.active ? `0 0 22px -6px ${stage.color}` : undefined,
              }}
            >
              <p className="text-[9px] uppercase tracking-[0.2em]" style={{ color: stage.color }}>
                {stage.kind}
              </p>
              <p className="mt-1 truncate text-[13px] font-semibold text-zinc-100">{stage.label}</p>
              <p className="mt-0.5 truncate text-[10.5px] text-zinc-500">{stage.sub}</p>
              {stage.badge ? (
                <span
                  className="mt-2 inline-block rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider"
                  style={{ borderColor: stage.color, color: stage.color }}
                >
                  {stage.badge}
                </span>
              ) : (
                <span className="mt-2 block h-[18px]" />
              )}
            </div>
            {index < stages.length - 1 ? (
              <span className="flex shrink-0 items-center text-zinc-600">
                <ArrowRight className="h-4 w-4" />
              </span>
            ) : null}
          </Fragment>
        ))}
      </div>

      {/* Mobile: vertical stages with connectors */}
      <div className="flex w-full flex-col justify-center md:hidden">
        {stages.map((stage, index) => (
          <div key={stage.label}>
            <div className="flex items-center gap-2.5 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${stage.active ? "animate-pulse" : ""}`}
                style={{ background: stage.color }}
              />
              <span className="text-[12.5px] font-medium text-zinc-200">{stage.label}</span>
              <span className="ml-auto truncate text-[10.5px] text-zinc-500">
                {stage.badge ?? stage.sub}
              </span>
            </div>
            {index < stages.length - 1 ? <div className="ml-[22px] h-2 w-px bg-zinc-800" /> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
