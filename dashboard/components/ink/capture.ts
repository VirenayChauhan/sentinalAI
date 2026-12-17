import type { InkTheme } from './theme';

/**
 * Full-document snapshots of the page in a given theme.
 *
 * The whole document (not just the viewport) is captured so a snapshot stays valid
 * while the user scrolls; the shader picks the visible window using the live scroll
 * offset. The theme is applied to html2canvas' *cloned* document via `onclone`, so the
 * live page never flickers during pre-capture.
 *
 * Ported from Codemure's ink-bleed-theme-changer (MIT) —
 * https://github.com/codemure-official/ink-bleed-theme-changer
 *
 * Rendering strategy, in order:
 *  1. `foreignObjectRendering` — the browser paints the cloned document itself, so the
 *     snapshot never goes through html2canvas' CSS parser (which can degrade CSS it
 *     cannot understand). This is the most robust path for modern stylesheets.
 *  2. The classic parser — broader compatibility, kept as a fallback.
 *  3. If both throw, the caller falls back to a CSS colour cross-fade.
 */
export interface Snapshot {
  theme: InkTheme;
  canvas: HTMLCanvasElement;
  /** Texture pixels per CSS pixel. */
  scale: number;
  /** Layout this snapshot is valid for; see {@link layoutKey}. */
  key: string;
  ms: number;
  /** Which renderer produced this snapshot ('foreignObject' | 'classic'). */
  via: 'foreignObject' | 'classic';
}

const BACKGROUND: Record<InkTheme, string> = {
  light: '#efe9db', // matches --night: 239 233 219
  dark: '#0b0b09', // matches --night: 11 11 9
};

const isCoarsePointer = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** Device-pixel ratio used for both the snapshots and the overlay canvas. */
export function renderScale(): number {
  const cap = isCoarsePointer() ? 1.5 : 2;
  return Math.min(window.devicePixelRatio || 1, cap);
}

export function documentSize(): { width: number; height: number } {
  const el = document.documentElement;
  return { width: el.clientWidth, height: Math.max(el.scrollHeight, el.clientHeight) };
}

/**
 * Identifies the layout a snapshot depends on. Viewport height is deliberately
 * excluded (mobile URL-bar show/hide changes it without reflowing the document).
 */
export function layoutKey(scale: number): string {
  const { width, height } = documentSize();
  return `${width}x${height}@${scale}`;
}

/** Absolute-URL base for the clone is about:blank, so any <link rel="stylesheet"> in the
 *  page (all of Next.js' production CSS) cannot load inside the cloned document. Inline
 *  every same-origin stylesheet as a <style> element instead, so the snapshot keeps the
 *  exact live styles. url(...) references are rebased so they still resolve. */
function rebaseUrls(css: string, baseHref: string): string {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, _quote, raw) => {
    const url = (raw as string).trim();
    if (/^(data:|blob:|https?:|about:)/i.test(url)) return match;
    if (url.startsWith('//')) return `url("https:${url}")`;
    try {
      return `url("${new URL(url, baseHref).href}")`;
    } catch {
      return match;
    }
  });
}

function inlineStylesheets(source: Document, target: Document): void {
  const css: string[] = [];
  for (const sheet of Array.from(source.styleSheets)) {
    // Same-origin sheets only; anything cross-origin keeps its <link> and is skipped.
    if (sheet.href) {
      try {
        if (new URL(sheet.href).origin !== window.location.origin) continue;
      } catch {
        continue;
      }
    }
    try {
      const text = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n');
      css.push(rebaseUrls(text, sheet.href ?? window.location.href));
    } catch {
      // Not yet loaded or security-restricted — skip it.
    }
  }
  if (css.length === 0) return;
  const style = target.createElement('style');
  style.setAttribute('data-ink-inlined', '');
  style.textContent = css.join('\n');
  target.head.appendChild(style);
}

export async function capturePage(
  theme: InkTheme,
  scale: number,
  maxTextureSize: number,
): Promise<Snapshot> {
  const t0 = performance.now();
  const key = layoutKey(scale);
  const { width, height } = documentSize();

  // Never exceed what the GPU can hold; the shader handles scale != canvas DPR.
  const safeScale = Math.min(scale, maxTextureSize / width, maxTextureSize / height);

  // Lazy-loaded: html2canvas is ~200 KB and only needed after first paint.
  const { default: html2canvas } = await import('html2canvas');

  const baseOptions = {
    scale: safeScale,
    backgroundColor: BACKGROUND[theme],
    x: 0,
    y: 0,
    width,
    height,
    scrollX: 0,
    scrollY: 0,
    // The clone iframe renders without a scrollbar, so give it the live page's
    // scrollbar-less width; otherwise centred content shifts by half a scrollbar.
    windowWidth: width,
    windowHeight: document.documentElement.clientHeight,
    logging: false,
    useCORS: true,
    onclone: (doc: Document) => {
      // The clone lives at about:blank, so linked stylesheets cannot load; inline them.
      inlineStylesheets(document, doc);
      doc.documentElement.dataset.theme = theme;
      // Elements that flip themes independently (the arena's <main data-theme>) must
      // match the snapshot, or their palette can lag one theme behind.
      doc.querySelectorAll<HTMLElement>('[data-theme]').forEach((el) => {
        el.setAttribute('data-theme', theme);
      });
      // The live toggle is drawn above the overlay, so leave a hole for it. `visibility`
      // (not data-html2canvas-ignore) keeps its box in the layout so the nav doesn't shift.
      doc.querySelectorAll<HTMLElement>('[data-ink-live]').forEach((el) => {
        el.style.visibility = 'hidden';
      });
      // Cross-origin images (e.g. OAuth avatars) may fail CORS in the classic renderer,
      // which rejects the whole capture; and they cannot load inside the foreignObject
      // SVG either. Keep their boxes, drop their pixels.
      doc.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
        const src = img.currentSrc || img.src;
        if (!src) return;
        try {
          const url = new URL(src);
          if (/^https?:$/.test(url.protocol) && url.origin !== window.location.origin) {
            img.style.visibility = 'hidden';
          }
        } catch {
          img.style.visibility = 'hidden';
        }
      });
    },
  };

  let canvas: HTMLCanvasElement | null = null;
  let via: Snapshot['via'] = 'foreignObject';
  try {
    canvas = await html2canvas(document.body, { ...baseOptions, foreignObjectRendering: true });
  } catch (err) {
    console.warn('[ink] foreignObject capture failed, retrying classic parser', err);
  }
  if (!canvas) {
    via = 'classic';
    canvas = await html2canvas(document.body, baseOptions);
  }

  return { theme, canvas, scale: safeScale, key, ms: performance.now() - t0, via };
}
