import { FOOTER_ART, coverBottom } from '@/lib/brand/footer-art';

/**
 * The light on the footer's engraving (ADR-100), drawn on a canvas laid over
 * the <picture> with `mix-blend-mode: screen`. Every effect comes from the
 * picture itself, so nothing drifts off the drawing:
 * - the beams breathe, and a band of light runs up them from the stage,
 *   drawn from a copy of the art holding only the beams' bright lines;
 * - the stage glows, rising and falling;
 * - phone screens found in the picture glow on and off, and now and then
 *   one fires a camera flash.
 * The footer is the brand's, so it stays violet on every event.
 *
 * The loop runs only while the canvas is on screen and the tab is visible.
 * The caller never starts it under prefers-reduced-motion: the picture is
 * then the still frame.
 */

const TAU = Math.PI * 2;
/** Where the beams cross above the stage, and the lit stage opening (fractions of the art). */
const APEX = [0.4992, 0.474] as const;
const STAGE = [0.4992, 0.56] as const;
/** Phone screens in the picture: x, y, size, as fractions of its width/height. */
const PHONES: readonly (readonly [number, number, number])[] = [
  [0.1278, 0.6533, 0.0088], [0.1595, 0.8534, 0.0064], [0.1935, 0.6307, 0.006], [0.25, 0.639, 0.0064],
  [0.2989, 0.6223, 0.0056], [0.3233, 0.6457, 0.0072], [0.3546, 0.6541, 0.008], [0.377, 0.6248, 0.004],
  [0.3962, 0.6399, 0.006], [0.405, 0.624, 0.0056], [0.4243, 0.6491, 0.008], [0.4924, 0.6566, 0.0092],
  [0.528, 0.6357, 0.0056], [0.5513, 0.6633, 0.01], [0.5533, 0.7261, 0.0176], [0.5954, 0.6466, 0.008],
  [0.6102, 0.6692, 0.0092], [0.6258, 0.6348, 0.0056], [0.649, 0.629, 0.0056], [0.6679, 0.6374, 0.0076],
  [0.7079, 0.6281, 0.004], [0.7256, 0.6256, 0.006], [0.7508, 0.6374, 0.006], [0.7676, 0.624, 0.0048],
  [0.7768, 0.6441, 0.0076], [0.7921, 0.624, 0.004], [0.8101, 0.6265, 0.006], [0.8153, 0.6374, 0.006],
  [0.855, 0.624, 0.0056], [0.8718, 0.6248, 0.0064], [0.8998, 0.629, 0.0064], [0.9395, 0.7705, 0.0212],
  [0.9447, 0.6281, 0.006], [0.9483, 0.6901, 0.0128],
];

/** A small seeded generator, so the phones twinkle the same way on every visit. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Starts the lights on `canvas`; returns the function that stops them for good. */
export function startFooterLights(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const fx = document.createElement('canvas');
  const R = rng(41);
  const phase = PHONES.map(() => ({ p: R() * TAU, s: 0.5 + R() * 1.3 }));
  let beams: HTMLImageElement | null = null;
  let raf = 0;
  let visible = false;
  let alive = true;
  const t0 = performance.now();

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    beams = img;
    kick();
  };
  img.src = FOOTER_ART.beams;

  function kick() {
    if (alive && !raf && visible && !document.hidden && beams) raf = requestAnimationFrame(tick);
  }

  function tick(now: number) {
    raf = 0;
    if (!alive || !beams || !ctx) return;
    draw(ctx, beams, (now - t0) / 1000);
    kick();
  }

  function draw(c: CanvasRenderingContext2D, beamImg: HTMLImageElement, time: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth));
    const h = Math.max(1, Math.round(canvas.clientHeight));
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    const { scale, dx, dy } = coverBottom(w, h);
    const dw = FOOTER_ART.width * scale;
    const dh = FOOTER_ART.height * scale;
    const X = (u: number) => dx + u * dw;
    const Y = (v: number) => dy + v * dh;

    c.globalCompositeOperation = 'lighter';

    // The stage, rising and falling.
    const sg = 0.5 + 0.5 * Math.sin(time * 1.7);
    const gx = X(STAGE[0]);
    const gy = Y(STAGE[1]);
    const gr = dw * 0.075;
    const glow = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    glow.addColorStop(0, `rgba(226,196,255,${(0.1 + 0.1 * sg).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(150,90,240,0)');
    c.fillStyle = glow;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);

    // The beams: a slow breath, and a band of light running up them every 3.6 s.
    c.globalAlpha = 0.1 + 0.1 * (0.5 + 0.5 * Math.sin(time * 0.9));
    c.drawImage(beamImg, dx, dy, dw, dh);
    c.globalAlpha = 1;
    const period = 3.6;
    const k = (time % period) / period;
    const ax = X(APEX[0]);
    const ay = Y(APEX[1]);
    const run = k * dh * 0.5;
    const band = dh * 0.07;
    if (fx.width !== W || fx.height !== H) {
      fx.width = W;
      fx.height = H;
    }
    const f = fx.getContext('2d');
    if (f) {
      f.setTransform(dpr, 0, 0, dpr, 0, 0);
      f.globalCompositeOperation = 'source-over';
      f.clearRect(0, 0, w, h);
      f.drawImage(beamImg, dx, dy, dw, dh);
      f.globalCompositeOperation = 'destination-in';
      const fade = Math.sin(Math.PI * k); // in at the stage, out at the tips
      const ring = f.createRadialGradient(ax, ay, Math.max(0, run - band), ax, ay, run + band);
      ring.addColorStop(0, 'rgba(0,0,0,0)');
      ring.addColorStop(0.5, `rgba(0,0,0,${(0.9 * fade).toFixed(3)})`);
      ring.addColorStop(1, 'rgba(0,0,0,0)');
      f.fillStyle = ring;
      f.fillRect(0, 0, w, h);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(fx, 0, 0);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // Phones: each screen glows on and off; every 1.8 s one fires a flash.
    const slot = Math.floor(time / 1.8);
    const flashI = Math.floor(rng(slot * 97 + 5)() * PHONES.length);
    const ft = time % 1.8;
    const flash = ft < 0.5 ? Math.exp(-ft * 9) : 0;
    PHONES.forEach(([u, v, size], i) => {
      const ph = phase[i];
      if (!ph) return;
      const tw = 0.5 + 0.5 * Math.sin(time * ph.s + ph.p);
      const a = 0.22 * tw * tw + (i === flashI ? 0.85 * flash : 0);
      if (a < 0.02) return;
      const px = X(u);
      const py = Y(v);
      const sz = size * dw;
      const r = sz * (i === flashI ? 2.2 + 4 * flash : 2.2) + 3;
      const g = c.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(250,242,255,${a.toFixed(3)})`);
      g.addColorStop(0.35, `rgba(214,170,255,${(a * 0.45).toFixed(3)})`);
      g.addColorStop(1, 'rgba(180,122,255,0)');
      c.fillStyle = g;
      c.fillRect(px - r, py - r, r * 2, r * 2);
    });
    c.globalCompositeOperation = 'source-over';
  }

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.at(-1)?.isIntersecting ?? false;
      kick();
    },
    { rootMargin: '120px' },
  );
  io.observe(canvas);
  const onVisibility = () => kick();
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
