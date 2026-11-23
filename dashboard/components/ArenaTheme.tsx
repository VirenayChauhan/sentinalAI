"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ArenaTheme } from "@/components/ArenaBackdrop";

export const THEME_KEY = "arena-theme";

const ThemeContext = createContext<{ theme: ArenaTheme; setTheme: (next: ArenaTheme) => void }>({
  theme: "dark",
  setTheme: () => {},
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

  const setTheme = useCallback((next: ArenaTheme) => {
    setThemeState(next);
    persist(next);
  }, []);

  // The arena is the only light surface in the product. Promote the theme to the
  // document while it is mounted so body overscroll and the nav bar follow it,
  // then drop it on the way out so every other page keeps the ink palette.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    return () => {
      delete root.dataset.theme;
    };
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useArenaTheme() {
  return useContext(ThemeContext);
}
