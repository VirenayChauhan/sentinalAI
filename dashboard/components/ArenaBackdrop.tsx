"use client";

import { useEffect, useRef } from "react";

export type ArenaTheme = "dark" | "light";

type Node = { x: number; y: number; vx: number; vy: number; r: number };
type Drone = {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  t: number;
  speed: number;
  hue: "accent" | "hot" | "cool";
  trail: { x: number; y: number }[];
};
type Ripple = { x: number; y: number; born: number };

const PALETTE = {
  dark: {
    grid: "237,231,216",
    gridAlpha: 0.058,
    link: "237,231,216",
    linkAlpha: 0.155,
    node: "237,231,216",
    nodeAlpha: 0.34,
    accent: "242,169,59",
    hot: "244,63,94",
    cool: "52,211,153",
    veil: "11,11,9",
  },
  light: {
    grid: "74,62,42",
    gridAlpha: 0.105,
    link: "74,62,42",
    linkAlpha: 0.175,
    node: "92,78,54",
    nodeAlpha: 0.4,
    accent: "180,112,10",
    hot: "190,18,60",
    cool: "4,120,87",
    veil: "239,233,219",
  },
} as const;

const LINK_DIST = 178;
const FAR_DIST = 300;
const POINTER_DIST = 180;

function mixRgb(a: string, b: string, t: number) {
  const [ar, ag, ab] = a.split(",").map(Number);
  const [br, bg, bb] = b.split(",").map(Number);
  return `${Math.round(ar + (br - ar) * t)},${Math.round(ag + (bg - ag) * t)},${Math.round(ab + (bb - ab) * t)}`;
}

export default function ArenaBackdrop({
  theme,
  phase,
  hostile = false,
}: {
  theme: ArenaTheme;
  phase: string;
  hostile?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ theme, phase, hostile });
  const pointerRef = useRef({ x: -999, y: -999, active: false });
  const ripplesRef = useRef<Ripple[]>([]);

  stateRef.current = { theme, phase, hostile };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = pointerRef.current;
    const ripples = ripplesRef.current;
    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    let nodes: Node[] = [];
    let drones: Drone[] = [];
    let hostileMix = 0;

    const spawnDrone = (): Drone => {
      const ax = Math.random() * width;
      const ay = Math.random() * height;
      const angle = Math.random() * Math.PI * 2;
      const len = 90 + Math.random() * 220;
      return {
        ax,
        ay,
        bx: Math.min(width, Math.max(0, ax + Math.cos(angle) * len)),
        by: Math.min(height, Math.max(0, ay + Math.sin(angle) * len)),
        t: Math.random(),
        speed: 0.12 + Math.random() * 0.16,
        hue: Math.random() < 0.68 ? "accent" : "cool",
        trail: [],
      };
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.max(30, Math.min(96, Math.round((width * height) / 13500)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        r: Math.random() < 0.18 ? 2.8 : 1.4,
      }));
      drones = Array.from({ length: 3 }, spawnDrone);
    };

    const draw = (now: number, dt: number) => {
      if (width === 0 || height === 0) return;
      const { theme: th, phase: currentPhase, hostile } = stateRef.current;
      const p = PALETTE[th];
      const motion = reduced ? 0 : 1;
      const t = now / 1000;
      const running = currentPhase === "running";
      const won = currentPhase === "secured";
      const lost = currentPhase === "compromised";

      // Hard mode shifts the whole field to an alarm state, easing in and out
      // instead of snapping when the toggle flips.
      const target = hostile ? 1 : 0;
      hostileMix = reduced ? target : hostileMix + (target - hostileMix) * Math.min(1, dt / 220);
      const mix = hostileMix;
      const alarming = mix > 0.005;
      const gridHue = alarming ? mixRgb(p.grid, p.hot, mix) : p.grid;
      const linkHue = alarming ? mixRgb(p.link, p.hot, mix * 0.8) : p.link;
      const nodeHue = alarming ? mixRgb(p.node, p.hot, mix * 0.55) : p.node;
      const sweepHue = alarming ? mixRgb(p.accent, p.hot, mix) : p.accent;

      ctx.clearRect(0, 0, width, height);

      // Base wash, so the canvas is the page floor in either theme.
      ctx.fillStyle = `rgb(${p.veil})`;
      ctx.fillRect(0, 0, width, height);

      if (mix > 0.005) {
        const alarm = ctx.createLinearGradient(0, 0, 0, height);
        alarm.addColorStop(0, `rgba(${p.hot},${(th === "dark" ? 0.13 : 0.08) * mix})`);
        alarm.addColorStop(0.55, `rgba(${p.hot},${(th === "dark" ? 0.07 : 0.055) * mix})`);
        alarm.addColorStop(1, `rgba(${p.hot},${(th === "dark" ? 0.2 : 0.12) * mix})`);
        ctx.fillStyle = alarm;
        ctx.fillRect(0, 0, width, height);
      }

      // Slow drift grid.
      const spacing = 60;
      const off = ((t * 5) % spacing) * motion;
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${gridHue},${p.gridAlpha * (1 + 0.85 * mix)})`;
      ctx.beginPath();
      for (let x = -spacing + off; x < width + spacing; x += spacing) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = -spacing + off; y < height + spacing; y += spacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Radar sweep, a faint band crossing the field.
      const sweepY = (((t * 22) % (height + 260)) - 130) * motion;
      const sweepAlpha = (th === "dark" ? 0.05 : 0.09) * (1 + 2.4 * mix);
      const sweep = ctx.createLinearGradient(0, sweepY - 46, 0, sweepY + 46);
      sweep.addColorStop(0, `rgba(${sweepHue},0)`);
      sweep.addColorStop(0.5, `rgba(${sweepHue},${sweepAlpha})`);
      sweep.addColorStop(1, `rgba(${sweepHue},0)`);
      ctx.fillStyle = sweep;
      ctx.fillRect(0, sweepY - 46, width, 92);

      // Move nodes.
      for (const n of nodes) {
        n.x += n.vx * dt * 0.06 * motion;
        n.y += n.vy * dt * 0.06 * motion;
        if (pointer.active && motion) {
          const dx = pointer.x - n.x;
          const dy = pointer.y - n.y;
          const d = Math.hypot(dx, dy);
          if (d < POINTER_DIST && d > 0.5) {
            const pull = (1 - d / POINTER_DIST) * 0.25 * motion;
            n.x += (dx / d) * pull;
            n.y += (dy / d) * pull;
          }
        }
        if (n.x < -24) n.x = width + 24;
        if (n.x > width + 24) n.x = -24;
        if (n.y < -24) n.y = height + 24;
        if (n.y > height + 24) n.y = -24;
      }

      // Constellation links, plus faint long-haul spans that fill the gaps.
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${linkHue},${p.linkAlpha * 0.3 * (1 + 0.6 * mix)})`;
      ctx.beginPath();
      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const a = nodes[i];
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d <= LINK_DIST || d > FAR_DIST) continue;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
      }
      ctx.stroke();

      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const a = nodes[i];
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d > LINK_DIST) continue;
          ctx.strokeStyle = `rgba(${linkHue},${(1 - d / LINK_DIST) * p.linkAlpha * (1 + 0.45 * mix)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Links from the pointer to nearby nodes, plus a small HUD cross.
      if (pointer.active) {
        for (const n of nodes) {
          const d = Math.hypot(pointer.x - n.x, pointer.y - n.y);
          if (d > POINTER_DIST) continue;
          ctx.strokeStyle = `rgba(${p.accent},${(1 - d / POINTER_DIST) * 0.32})`;
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(n.x, n.y);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(${p.accent},0.4)`;
        ctx.beginPath();
        ctx.moveTo(pointer.x - 9, pointer.y);
        ctx.lineTo(pointer.x + 9, pointer.y);
        ctx.moveTo(pointer.x, pointer.y - 9);
        ctx.lineTo(pointer.x, pointer.y + 9);
        ctx.stroke();
      }

      // Data packets traveling the field.
      const droneCount = running ? 5 : 3;
      while (drones.length < droneCount) drones.push(spawnDrone());
      for (const d of drones) {
        d.t += (d.speed * dt * (running ? 2.1 : 1)) / 1000;
        if (d.t >= 1) {
          const fresh = spawnDrone();
          Object.assign(d, fresh, { t: 0 });
        }
        const x = d.ax + (d.bx - d.ax) * d.t;
        const y = d.ay + (d.by - d.ay) * d.t;
        d.trail.push({ x, y });
        if (d.trail.length > 5) d.trail.shift();
        const hue = won ? p.cool : lost || running || hostile ? p.hot : p[d.hue];
        d.trail.forEach((point, index) => {
          const alpha = ((index + 1) / d.trail.length) * 0.35;
          ctx.fillStyle = `rgba(${hue},${alpha})`;
          ctx.fillRect(point.x - 1, point.y - 1, 2, 2);
        });
        ctx.fillStyle = `rgba(${hue},0.85)`;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }

      // Nodes: squares for a console feel; amber near the pointer.
      for (const n of nodes) {
        let near = 0;
        if (pointer.active) {
          const d = Math.hypot(pointer.x - n.x, pointer.y - n.y);
          near = Math.max(0, 1 - d / (POINTER_DIST + 30));
        }
        ctx.fillStyle =
          near > 0.03
            ? `rgba(${p.accent},${0.25 + near * 0.75})`
            : `rgba(${nodeHue},${p.nodeAlpha + 0.08 * mix})`;
        const size = n.r + near * 1.4;
        ctx.fillRect(n.x - size / 2, n.y - size / 2, size, size);
      }

      // Click / ignition ripples.
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const ripple = ripples[i];
        const age = (now - ripple.born) / 950;
        if (age >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const radius = 18 + age * 210;
        ctx.strokeStyle = `rgba(${p.accent},${(1 - age) * 0.45})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${p.accent},${(1 - age) * 0.16})`;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, radius * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Result wash along the bottom edge.
      if (won || lost) {
        const tint = won ? p.cool : p.hot;
        const wash = ctx.createLinearGradient(0, height * 0.55, 0, height);
        wash.addColorStop(0, `rgba(${tint},0)`);
        wash.addColorStop(1, `rgba(${tint},${th === "dark" ? 0.1 : 0.07})`);
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, width, height);
      }

      // Edge vignette so the interface stays the focal point.
      const vignette = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        Math.min(width, height) * 0.25,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.78,
      );
      vignette.addColorStop(0, `rgba(${p.veil},0)`);
      vignette.addColorStop(1, `rgba(${p.veil},${th === "dark" ? 0.55 : 0.4})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      if (mix > 0.01) {
        const threatEdge = ctx.createRadialGradient(
          width * 0.5,
          height * 0.45,
          Math.min(width, height) * 0.42,
          width * 0.5,
          height * 0.45,
          Math.max(width, height) * 0.74,
        );
        threatEdge.addColorStop(0, `rgba(${p.hot},0)`);
        threatEdge.addColorStop(1, `rgba(${p.hot},${(th === "dark" ? 0.14 : 0.09) * mix})`);
        ctx.fillStyle = threatEdge;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const frame = (now: number) => {
      const dt = last ? Math.min(48, now - last) : 16;
      last = now;
      draw(now, dt);
      raf = requestAnimationFrame(frame);
    };

    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const onClick = (event: MouseEvent) => {
      if (reduced) return;
      const target = event.target;
      if (target instanceof Element && target.closest("button, a, input, select, textarea, summary, label, [role='button']")) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      if (event.clientY < rect.top) return;
      ripples.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, born: performance.now() });
      if (ripples.length > 6) ripples.splice(0, ripples.length - 6);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onVisibility);

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 top-14 z-0 h-[calc(100dvh-3.5rem)] w-full"
    />
  );
}
