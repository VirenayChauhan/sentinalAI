import type { InkTheme } from './theme';

/**
 * Live look of the ink. Fixed for the app (the original demo panel is not ported).
 *
 * Ported from Codemure's ink-bleed-theme-changer (MIT) —
 * https://github.com/codemure-official/ink-bleed-theme-changer
 */
export interface InkParams {
  /** Seconds for the spread (before the 150ms fade). */
  duration: number;
  /** Tendril reach multiplier, 0 = clean blob. */
  tendril: number;
  /** Noise frequency multiplier: lower = bigger, lazier shapes. */
  noiseScale: number;
  /** Frontier half-width in CSS px. */
  softness: number;
  /** Speed at which the shape evolves during the spread. */
  drift: number;
  /** Global playback rate. */
  timeScale: number;
}

export const inkParams: InkParams = {
  duration: 1.4,
  tendril: 1,
  noiseScale: 1,
  softness: 1.4,
  drift: 1,
  timeScale: 1,
};

/** Pigment colour pooled at the frontier, keyed by the theme being revealed. */
export const RIM_COLOR: Record<InkTheme, [number, number, number]> = {
  dark: [0.043, 0.043, 0.035], // ink: a touch denser than the #0b0b09 page
  light: [0.937, 0.914, 0.859], // bleach: a touch brighter than the #efe9db page
};
