/**
 * A small seeded generator (mulberry32) for the public site's canvases, so
 * the footer's phones and the hero's stars and rings come out the same on
 * every visit. Decoration only: never for anything that must be unguessable.
 */
export function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
