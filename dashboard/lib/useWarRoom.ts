"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SimResult, SimState, WarEvent } from "./types";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/ws";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// A deployed build compiled without NEXT_PUBLIC_API_URL / NEXT_PUBLIC_WS_URL
// silently aims at the viewer's own machine, which is never what a hosted demo
// wants.
const UNCONFIGURED_HOSTED_BUILD =
  typeof window !== "undefined" &&
  !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) &&
  (WS_URL.includes("localhost") || API_URL.includes("localhost"));

export function useWarRoom() {
  const [connected, setConnected] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [state, setState] = useState<SimState>({
    status: "idle",
    run_id: null,
    sandbox_mode: "—",
    llm_mode: "—",
    hard_mode: false,
    scenario: "sqli",
    runs_last_24h: null,
    run_limit: null,
    result: null,
  });
  const [events, setEvents] = useState<WarEvent[]>([]);
  const seen = useRef<Set<number>>(new Set());
  const socket = useRef<WebSocket | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  const append = useCallback((event: WarEvent) => {
    if (typeof event.id === "number") {
      if (seen.current.has(event.id)) return;
      seen.current.add(event.id);
    }
    setEvents((prev) => [...prev.slice(-399), event]);
    if (event.type === "sim.state") {
      setState((prev) => ({
        ...prev,
        status: (event.status as SimState["status"]) ?? prev.status,
        run_id: event.run_id ?? prev.run_id,
        sandbox_mode: event.sandbox_mode ?? prev.sandbox_mode,
        llm_mode: event.llm_mode ?? prev.llm_mode,
        hard_mode: (event.hard_mode as boolean | undefined) ?? prev.hard_mode,
        scenario: (event.scenario as string | undefined) ?? prev.scenario,
        runs_last_24h: (event.runs_last_24h as number | null | undefined) ?? prev.runs_last_24h,
        run_limit: (event.run_limit as number | null | undefined) ?? prev.run_limit,
        result: (event.result as SimResult | null) ?? prev.result,
      }));
    }
    if (event.type === "sim.result") {
      setState((prev) => ({
        ...prev,
        run_id: event.run_id ?? prev.run_id,
        result: {
          run_id: event.run_id ?? prev.run_id,
          duration_s: event.duration_s ?? null,
          winner: event.winner,
          breach: event.breach,
          remediated: event.remediated,
          flag: event.flag ?? null,
          breach_at_s: event.breach_at_s ?? null,
          remediated_in_s: event.remediated_in_s ?? null,
          summary: event.summary ?? "",
          sandbox_mode: event.sandbox_mode ?? prev.sandbox_mode,
          llm_mode: event.llm_mode ?? prev.llm_mode,
          hard_mode: (event.hard_mode as boolean | undefined) ?? prev.hard_mode,
          scenario: (event.scenario as string | undefined) ?? prev.scenario,
          detected_s: (event.detected_s as number | null | undefined) ?? null,
          patch_applied: Boolean(event.patch_applied),
          tests_passed: Boolean(event.tests_passed),
          replay_blocked: Boolean(event.replay_blocked),
          patch_source: (event.patch_source as string | null | undefined) ?? null,
        },
        status: event.remediated ? "secured" : event.breach ? "compromised" : "timeout",
      }));
    }
  }, []);

  useEffect(() => {
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const ws = new WebSocket(WS_URL);
      socket.current = ws;
      ws.onopen = () => setConnected(true);
      ws.onmessage = (message) => {
        try {
          append(JSON.parse(message.data) as WarEvent);
        } catch {
          /* ignore malformed frames */
        }
      };
      ws.onclose = () => {
        setConnected(false);
        if (UNCONFIGURED_HOSTED_BUILD) {
          setHint(
            "This build has no arena server configured. It is reaching for localhost:8000, so it only connects while an orchestrator runs on your own machine. Set NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL in Vercel, then redeploy.",
          );
        }
        if (!disposed) retry.current = setTimeout(connect, 2000);
      };
      ws.onerror = () => ws.close();
    };

    connect();
    return () => {
      disposed = true;
      if (retry.current) clearTimeout(retry.current);
      socket.current?.close();
    };
  }, [append]);

  const post = useCallback(async (path: string, body?: unknown) => {
    try {
      const response = await fetch(`${API_URL}${path}`, {
        method: "POST",
        ...(body === undefined
          ? {}
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      });
      const data = response.ok ? await response.json().catch(() => null) : null;
      return {
        ok: response.ok && data?.ok !== false,
        detail: typeof data?.detail === "string" ? data.detail : null,
      };
    } catch {
      return { ok: false, detail: null };
    }
  }, []);

  const start = useCallback(
    (hardMode = false, scenario: string = "sqli") => {
      seen.current.clear();
      setEvents([]);
      setState((prev) => ({ ...prev, status: "running", result: null, run_id: null, hard_mode: hardMode, scenario }));
      void post("/api/simulation/start", { hard_mode: hardMode, scenario }).then(({ ok, detail }) => {
        if (ok) {
          setHint(null);
          return;
        }
        setState((prev) =>
          prev.status === "running" ? { ...prev, status: "idle", hard_mode: false, scenario: "sqli" } : prev,
        );
        setHint(
          detail ??
            "Couldn't reach the arena server. A sleeping free instance can take about a minute to wake. Try again shortly.",
        );
      });
    },
    [post],
  );

  const reset = useCallback(() => {
    seen.current.clear();
    setEvents([]);
    setState((prev) => ({ ...prev, status: "idle", result: null, run_id: null }));
    void post("/api/simulation/reset").then(({ ok }) => {
      if (!ok) setHint("Couldn't reach the arena server. Starting a new match resets the sandbox anyway.");
    });
  }, [post]);

  return { connected, hint, state, events, start, reset };
}
