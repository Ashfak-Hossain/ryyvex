import {
  RING_COUNT,
  type Rgb,
  heroScrollProgress,
  parseRgb,
  rampAt,
  ringAlpha,
  ringStops,
  ringsShape,
  shouldAnimateRings,
} from '@/lib/brand/hero-rings';
import { seededRandom } from '@/lib/brand/seeded-random';

/**
 * The home hero's light rings (ADR-100), after the logo's glowing ring:
 * dashed ellipses turning slowly around the poster, a soft glow at their
 * core and a field of faint stars. Drawn in the event's colour, read from
 * `--ev-rgb` on the canvas, so the server's class decides it.
 *
 * - The loop runs only while the hero is on screen and the tab is visible.
 * - With a mouse, the centre drifts a little after the pointer.
 * - As the hero scrolls away, the rings flatten and spread (`ringsShape`).
 * - `still` (prefers-reduced-motion): one frame, no pointer, no scroll
 *   response; redrawn only when the canvas changes size.
 *
 * The poster is found as `[data-hero-poster]` in the same section: the
 * rings centre on it, so the bright core never sits under the text. The
 * core goes near the poster's bottom edge beside the text (two columns,
 * from lg) and into the poster when the text is below it (stacked). A
 * poster with text right under it sets its own `data-hero-anchor`.
 */

const TAU = Math.PI * 2;
const STAR_COUNT = 160;

interface Ring {
  t: number;
  colour: Rgb;
  alpha: number;
  speed: number;
  dash: number;
  gap: number;
  phase: number;
  width: number;
}

/** Starts the rings on `canvas`; returns the function that stops them for good. */
export function startHeroRings(canvas: HTMLCanvasElement, opts: { still: boolean }): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const { still } = opts;
  const poster = canvas.closest('section')?.querySelector<HTMLElement>('[data-hero-poster]');
  // Same breakpoint as the hero's grid (lg), not the canvas's width: the
  // layout, not the canvas, decides whether text sits under the poster.
  const twoColumns = window.matchMedia('(min-width: 64rem)');
  const ownAnchor = Number(poster?.dataset.heroAnchor);

  const R = seededRandom(11);
  const rings: Ring[] = Array.from({ length: RING_COUNT }, (_, i) => {
    const t = i / (RING_COUNT - 1);
    return {
      t,
      colour: [0, 0, 0],
      alpha: ringAlpha(t),
      speed: (0.15 + R() * 0.55) * (R() < 0.5 ? -1 : 1),
      dash: 2 + R() * 60 * (0.3 + t),
      gap: 1 + R() * 40 * (0.2 + t),
      phase: R() * 500,
      width: 0.5 + R() * 1.4 * (1 - t * 0.7),
    };
  });
  const stars = Array.from({ length: STAR_COUNT }, () => ({
    x: R(),
    y: R() * 0.75,
    r: 0.3 + R() * 1.1,
    p: R() * TAU,
    s: 0.6 + R() * 1.6,
  }));

  let glow: [string, string, string] = ['', '', ''];
  let starColour = '';
  function setColour(value: string) {
    const stops = ringStops(parseRgb(value));
    for (const ring of rings) ring.colour = rampAt(stops, ring.t);
    const at = (i: number) => (stops[i]?.[1] ?? [0, 0, 0]).join(',');
    glow = [at(1), at(3), at(4)];
    starColour = at(1);
  }

  // The event's colour comes from the server's class and never changes on
  // the page: read it once, not every frame (a style read per frame would
  // force a style recalculation while the CSS pulse runs).
  setColour(getComputedStyle(canvas).getPropertyValue('--ev-rgb'));

  // Pointer target (tx, ty) and the eased position (mx, my), as fractions of the canvas.
  let mx = 0.5;
  let my = 0.5;
  let tx = 0.5;
  let ty = 0.5;
  let raf = 0;
  let onScreen = false;
  let alive = true;
  const t0 = performance.now();

  function draw(time: number) {
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth));
    const h = Math.max(1, Math.round(canvas.clientHeight));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;
    const box = canvas.getBoundingClientRect();
    const progress = still ? 0 : heroScrollProgress(box.top, box.height);
    const { tilt, spread } = ringsShape(progress);

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const s of stars) {
      const a = 0.18 + 0.32 * (0.5 + 0.5 * Math.sin(time * s.s + s.p));
      ctx.fillStyle = `rgba(${starColour},${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(
        s.x * w - (mx - 0.5) * 14,
        s.y * h - (my - 0.5) * 8 - progress * 60 * s.r,
        s.r,
        0,
        TAU,
      );
      ctx.fill();
    }

    const narrow = w < 720;
    let cx = w * 0.72;
    let cy = h * 0.8;
    if (poster) {
      const p = poster.getBoundingClientRect();
      cx = p.left - box.left + p.width / 2;
      const anchor = Number.isFinite(ownAnchor) ? ownAnchor : twoColumns.matches ? 0.96 : 0.55;
      cy = p.top - box.top + p.height * anchor;
    }
    cx += (mx - 0.5) * 30;
    cy += (my - 0.5) * 12;
    const maxR = Math.hypot(w, h) * (narrow ? 0.75 : 0.9) * spread;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, tilt);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR * 0.42);
    g.addColorStop(0, `rgba(${glow[0]},0.55)`);
    g.addColorStop(0.25, `rgba(${glow[1]},0.22)`);
    g.addColorStop(1, `rgba(${glow[2]},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, maxR * 0.42, 0, TAU);
    ctx.fill();
    ctx.restore();

    for (const ring of rings) {
      const rad = 26 + Math.pow(ring.t, 1.25) * maxR;
      const [r, gr, b] = ring.colour;
      ctx.strokeStyle = `rgba(${r},${gr},${b},${ring.alpha.toFixed(3)})`;
      ctx.lineWidth = ring.width;
      ctx.setLineDash([ring.dash, ring.gap]);
      ctx.lineDashOffset = ring.phase + time * ring.speed * 40;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad, rad * tilt, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalCompositeOperation = 'source-over';
  }

  function kick() {
    if (!alive || raf) return;
    if (!shouldAnimateRings({ onScreen, tabHidden: document.hidden, reducedMotion: still })) return;
    raf = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    raf = 0;
    if (!alive) return;
    draw((now - t0) / 1000);
    kick();
  }

  const io = new IntersectionObserver(
    (entries) => {
      onScreen = entries.at(-1)?.isIntersecting ?? false;
      kick();
    },
    { rootMargin: '120px' },
  );
  io.observe(canvas);
  // The still frame follows the canvas and the poster (a font swap can move
  // the poster without resizing the canvas); the loop redraws every frame anyway.
  const ro = new ResizeObserver(() => {
    if (still) draw(0);
  });
  ro.observe(canvas);
  if (poster) ro.observe(poster);
  const onVisibility = () => kick();
  document.addEventListener('visibilitychange', onVisibility);
  const fine = window.matchMedia('(pointer: fine)');
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    tx = (e.clientX - r.left) / r.width;
    ty = (e.clientY - r.top) / r.height;
  };
  if (!still && fine.matches) window.addEventListener('pointermove', onMove, { passive: true });

  if (still) draw(0);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pointermove', onMove);
  };
}
