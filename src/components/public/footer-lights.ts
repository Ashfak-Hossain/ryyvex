import { FOOTER_ART, FOOTER_BEAM_ORIGINS, coverBottom } from '@/lib/brand/footer-art';

/**
 * The light on the footer's engraving (ADR-100), drawn on a canvas laid over
 * the <picture> with `mix-blend-mode: screen`. Every effect comes from the
 * picture itself, so nothing drifts off the drawing:
 * - the beams breathe, and a band of light runs up both fans from their
 *   origins on the truss towers, drawn from a copy of the art holding only
 *   the beams' bright lines;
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
/** The lit stage opening (fractions of the art). The beams' origins are shared: FOOTER_BEAM_ORIGINS. */
const STAGE = [0.5, 0.65] as const;
/**
 * Phone screens in the crowd: x, y, size, as fractions of its width (size)
 * and height. Found in the picture as small near-white blobs below the
 * stage (the performers, above y 0.72, left out).
 */
const PHONES: readonly (readonly [number, number, number])[] = [
  [0.0276, 0.7711, 0.009], [0.1048, 0.8031, 0.0164], [0.1703, 0.7578, 0.0077], [0.2597, 0.7523, 0.0064],
  [0.3021, 0.7359, 0.0037], [0.3389, 0.7414, 0.0044], [0.3702, 0.7305, 0.0044], [0.3858, 0.7469, 0.005],
  [0.4064, 0.7535, 0.0047], [0.4511, 0.75, 0.0044], [0.4948, 0.7543, 0.0054], [0.5179, 0.7414, 0.0037],
  [0.5332, 0.759, 0.006], [0.5347, 0.8047, 0.0111], [0.5599, 0.7348, 0.0023], [0.5616, 0.7473, 0.0054],
  [0.571, 0.7645, 0.0067], [0.5815, 0.7379, 0.0033], [0.5963, 0.7348, 0.0033], [0.6085, 0.7402, 0.004],
  [0.6455, 0.732, 0.0037], [0.6619, 0.7406, 0.0037], [0.6725, 0.7312, 0.003], [0.6773, 0.7305, 0.003],
  [0.6785, 0.7457, 0.004], [0.6887, 0.7324, 0.0033], [0.6999, 0.732, 0.0037], [0.7036, 0.7414, 0.0037],
  [0.7291, 0.7309, 0.0033], [0.7398, 0.7316, 0.004], [0.7584, 0.7348, 0.0047], [0.7838, 0.8359, 0.0131],
  [0.7868, 0.7344, 0.0037], [0.7892, 0.7801, 0.0094], [0.8692, 0.7711, 0.009],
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
    // The far tips sit about 0.48 of the art's height from their origin (0.53
    // for the faintest): the band, 0.07 either side, leaves them as k reaches 1.
    const run = k * dh * 0.55;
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
      // One ring per fan, centred on its origin, into a mask; then the beams
      // are kept only where the mask is (source-in). The beams are one image,
      // so a full circle from one tower would also sweep the other fan's base,
      // half a cycle out of step: a second band, running across its beams.
      // Each ring fills only its own side, up to the midpoint between towers.
      // The origins share one height, so the two radii meet at the seam and it
      // doesn't show (a unit test keeps them sorted and level).
      f.globalCompositeOperation = 'lighter';
      const fade = Math.sin(Math.PI * k); // in at the origin, out at the tips
      const xs = FOOTER_BEAM_ORIGINS.map(([u]) => X(u));
      FOOTER_BEAM_ORIGINS.forEach(([u, v], i) => {
        const ax = X(u);
        const ay = Y(v);
        const prev = xs[i - 1];
        const next = xs[i + 1];
        const left = prev === undefined ? 0 : (prev + ax) / 2;
        const right = next === undefined ? w : (next + ax) / 2;
        const ring = f.createRadialGradient(ax, ay, Math.max(0, run - band), ax, ay, run + band);
        ring.addColorStop(0, 'rgba(0,0,0,0)');
        ring.addColorStop(0.5, `rgba(0,0,0,${(0.9 * fade).toFixed(3)})`);
        ring.addColorStop(1, 'rgba(0,0,0,0)');
        f.fillStyle = ring;
        f.fillRect(left, 0, right - left, h);
      });
      f.globalCompositeOperation = 'source-in';
      f.drawImage(beamImg, dx, dy, dw, dh);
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
