"use client";

import { useCallback, useState } from "react";
import { useArenaTheme } from "@/components/ArenaTheme";

const SUN = "M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10z";
const MOON = "M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a7.2 7.2 0 0 0 9.7 9.7z";

/**
 * Circular sun/moon theme toggle, in the spirit of Codemure's theme switch.
 *
 * The icon morph (sun ⇄ moon, rays bloom/retract) is driven by GSAP/MorphSVG from
 * components/ink/themeIcon.ts; this component renders the button chrome + the SVG
 * skeleton (`.theme-toggle__body` and `.theme-toggle__rays line`) that the ink
 * engine animates. `data-ink-live` tells the snapshot capture to leave a hole for
 * the live button, and keeps it above the ink overlay while a spread runs.
 */
export default function ThemeToggle() {
  const { theme, toggleTheme, registerToggle } = useArenaTheme();
  // Pose is captured once at mount; GSAP owns the SVG after that. Deriving it from
  // the live theme would snap the icon to the target pose at flip time, defeating
  // the morph.
  const [poseTheme] = useState(theme);
  const isLight = poseTheme === "light";

  // First paint matches the active theme; after that GSAP owns the icon.
  const bodyPath = isLight ? SUN : MOON;
  const raysStyle: React.CSSProperties = isLight
    ? { transformOrigin: "12px 12px" }
    : { transformOrigin: "12px 12px", transform: "rotate(-60deg) scale(0.2)", opacity: 0 };
  const iconStyle: React.CSSProperties | undefined = isLight
    ? undefined
    : { transform: "rotate(-25deg)", transformOrigin: "50% 50%" };

  const onClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      // detail === 0 means keyboard activation (Enter/Space): spread from the button itself.
      toggleTheme(event.detail === 0 ? undefined : { x: event.clientX, y: event.clientY });
    },
    [toggleTheme],
  );

  const setRef = useCallback(
    (el: HTMLButtonElement | null) => registerToggle(el),
    [registerToggle],
  );

  const toggled = theme === "light";
  const label = toggled ? "Switch to dark mode" : "Switch to light mode";

  return (
    <button
      ref={setRef}
      type="button"
      onClick={onClick}
      aria-pressed={toggled}
      aria-label={label}
      title={label}
      data-ink-live
      className="theme-toggle"
    >
      <svg
        className="theme-toggle__icon"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        aria-hidden="true"
        style={iconStyle}
      >
        <path className="theme-toggle__body" d={bodyPath} />
        <g className="theme-toggle__rays" style={raysStyle}>
          <line x1="12" y1="1.5" x2="12" y2="3.5" />
          <line x1="12" y1="20.5" x2="12" y2="22.5" />
          <line x1="1.5" y1="12" x2="3.5" y2="12" />
          <line x1="20.5" y1="12" x2="22.5" y2="12" />
          <line x1="4.58" y1="4.58" x2="6" y2="6" />
          <line x1="18" y1="18" x2="19.42" y2="19.42" />
          <line x1="4.58" y1="19.42" x2="6" y2="18" />
          <line x1="18" y1="6" x2="19.42" y2="4.58" />
        </g>
      </svg>
    </button>
  );
}
