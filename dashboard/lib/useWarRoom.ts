"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SimResult, SimState, WarEvent } from "./types";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/ws";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function useWarRoom() {
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState<SimState>({
    status: "idle",
    sandbox_mode: "—",
    llm_mode: "—",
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
        sandbox_mode: event.sandbox_mode ?? prev.sandbox_mode,
        llm_mode: event.llm_mode ?? prev.llm_mode,
        result: (event.result as SimResult | null) ?? prev.result,
      }));
    }
    if (event.type === "sim.result") {
      setState((prev) => ({
        ...prev,
        result: event as unknown as SimResult,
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

  const post = useCallback(async (path: string) => {
    try {
      await fetch(`${API_URL}${path}`, { method: "POST" });
    } catch {
      /* orchestrator offline */
    }
  }, []);

  const start = useCallback(() => {
    seen.current.clear();
    setEvents([]);
    setState((prev) => ({ ...prev, status: "running", result: null }));
    void post("/api/simulation/start");
  }, [post]);

  const reset = useCallback(() => {
    seen.current.clear();
    setEvents([]);
    setState((prev) => ({ ...prev, status: "idle", result: null }));
    void post("/api/simulation/reset");
  }, [post]);

  return { connected, state, events, start, reset };
}
