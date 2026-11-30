"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ArenaTheme } from "@/components/ArenaBackdrop";
import { InkTransition, type Point } from "@/components/ink/inkTransition";

export const THEME_KEY = "arena-theme";

const ThemeContext = createContext<{
  theme: ArenaTheme;
  toggleTheme: (origin?: Point) => void;
  registerToggle: (el: HTMLButtonElement | null) => void;
}>({
  theme: "dark",
  toggleTheme: () => {},
  registerToggle: () => {},
});

function readCookie(): ArenaTheme | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)arena-theme=(dark|light)/);
  return match ? (match[1] as ArenaTheme) : null;
}

function persist(next: ArenaTheme) {
  try {
    window.localStorage.setItem(THEME_KEY, next);
  } catch {
    // Storage can be unavailable in private windows; the cookie still carries the choice.
  }
  document.cookie = `${THEME_KEY}=${next}; path=/; max-age=31536000; samesite=lax`;
}

export function ArenaThemeProvider({ initial, children }: { initial: ArenaTheme; children: ReactNode }) {
  const [theme, setThemeState] = useState<ArenaTheme>(initial);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const inkRef = useRef<InkTransition | null>(null);

  useEffect(() => {
    const fromCookie = readCookie();
    if (fromCookie) return;
    try {
      const stored = window.localStorage.getItem(THEME_KEY);
      if (stored === "light" || stored === "dark") setThemeState(stored);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  // Instant, synchronous flip — the ink overlay covers the swap, but the state must
  // not wait for a frame or the "from" snapshot would disagree with the live DOM.
  const applyTheme = useCallback((next: ArenaTheme) => {
    document.documentElement.dataset.theme = next;
    persist(next);
    setThemeState(next);
  }, []);

  // The arena is the only light surface in the product. Promote the theme to the
  // document while it is mounted so body overscroll and the nav bar follow it,
  // then drop it on the way out so every other page keeps the ink palette.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // Adopt out-of-band flips (e.g. storage restore on mount); never overrides a running morph.
    inkRef.current?.syncIcon(theme);
  }, [theme]);

  useEffect(
    () => () => {
      delete document.documentElement.dataset.theme;
    },
    [],
  );

  // Build the ink engine once, after the toggle button has registered itself.
  // Falls back to a plain flip before the effect runs (e.g. very first paint).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ink = new InkTransition(canvas, toggleRef.current, {
      // The live DOM is the source of truth (the engine needs flip timing exact).
      getTheme: () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
      applyTheme,
    });
    inkRef.current = ink;
    return () => {
      ink.destroy();
      inkRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleTheme = useCallback(
    (origin?: Point) => {
      const ink = inkRef.current;
      if (ink) {
        ink.toggle(origin);
        return;
      }
      const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      applyTheme(current === "dark" ? "light" : "dark");
    },
    [applyTheme],
  );

  const registerToggle = useCallback((el: HTMLButtonElement | null) => {
    toggleRef.current = el;
  }, []);

  const value = useMemo(
    () => ({ theme, toggleTheme, registerToggle }),
    [theme, toggleTheme, registerToggle],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      {/* Ink overlay: opaque snapshot frame, revealed by the spreading ink. Hidden
          until a transition runs; never intercepts clicks. */}
      <canvas ref={canvasRef} className="ink-canvas" data-html2canvas-ignore aria-hidden="true" />
    </ThemeContext.Provider>
  );
}

export function useArenaTheme() {
  return useContext(ThemeContext);
}
