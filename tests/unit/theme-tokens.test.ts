import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AA_NON_TEXT, AA_TEXT, contrastRatio } from '@/lib/contrast';
import manifest from '@/app/manifest';
import { publicViewport, SITE_GROUND, SITE_NIGHT } from '@/lib/brand/site-colors';

/**
 * ADR-100: the public site's dark tokens. Read from globals.css itself, so a
 * value edited there is checked here: every colour that carries text passes
 * AA on every surface it can sit on, and the focus ring and the controls'
 * outlines pass 1.4.11's 3:1.
 */
const css = readFileSync('src/app/globals.css', 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block`);
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]?.trim()]),
  );
}

const dark = block("[data-theme='dark']");
const light = block(':root');
const tok = (name: string) => {
  const v = dark[name];
  if (!v) throw new Error(`--${name} is missing from the dark set`);
  return v;
};

/** Where text and controls can sit on the public site. */
const SURFACES = ['background', 'night', 'card', 'secondary'] as const;

describe('the dark set (ADR-100)', () => {
  it('holds the values the ADR records', () => {
    expect({
      ground: tok('background'),
      night: tok('night'),
      surface: tok('surface'),
      text: tok('foreground'),
      muted: tok('muted-foreground'),
      accent: tok('primary'),
      accentText: tok('accent-ink'),
      onAccent: tok('primary-foreground'),
      border: tok('border'),
      control: tok('control'),
      focus: tok('focus'),
    }).toEqual({
      ground: '#0b0a10',
      night: '#07060b',
      surface: '#15131d',
      text: '#f5f3fa',
      muted: '#a9a3ba',
      accent: '#b47aff',
      accentText: '#c9a3ff',
      onAccent: '#14081f',
      border: '#2c2839',
      control: '#716a88',
      focus: '#e6ccff',
    });
  });

  it('overrides every colour the light set defines, so nothing light leaks onto the dark site', () => {
    const colours = Object.entries(light)
      .filter(
        ([name, v]) =>
          /^#|^rgb/.test(v ?? '') && !name.startsWith('sidebar') && !name.startsWith('chart'),
      )
      .map(([name]) => name);
    expect(colours.filter((name) => !(name in dark))).toEqual([]);
  });

  it('retires marigold: the old alias resolves to the accent', () => {
    expect(tok('marigold')).toBe(tok('primary'));
    expect(tok('cta')).toBe(tok('primary'));
  });

  const TEXT = [
    'foreground',
    'muted-foreground',
    'soft',
    'accent-ink',
    'success-ink',
    'warning-ink',
    'danger-ink',
    'info-ink',
    'neutral-ink',
    'chip-warning-ink',
  ];
  it.each(TEXT)('--%s reads at AA on every surface', (fg) => {
    for (const bg of SURFACES) {
      expect(contrastRatio(tok(fg), tok(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it.each([
    ['primary-foreground', 'primary'],
    ['primary-foreground', 'primary-hover'],
    ['cta-foreground', 'cta'],
    ['cta-foreground', 'cta-hover'],
    ['destructive-foreground', 'destructive'],
    ['destructive-foreground', 'destructive-hover'],
    ['success-foreground', 'success'],
    ['success-ink', 'success-tint'],
    ['warning-ink', 'warning-tint'],
    ['danger-ink', 'destructive-tint'],
    ['info-ink', 'info-tint'],
    ['chip-warning-ink', 'chip-warning-bg'],
    ['neutral-ink', 'chip-neutral-strong-bg'],
    ['foreground', 'surface-raised'],
    ['muted-foreground', 'surface-raised'],
  ])('--%s on --%s reads at AA', (fg, bg) => {
    expect(contrastRatio(tok(fg), tok(bg))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('keeps the focus ring and control outlines at 3:1 wherever they sit (WCAG 1.4.11)', () => {
    for (const bg of SURFACES) {
      expect(contrastRatio(tok('focus'), tok(bg)), `focus on ${bg}`).toBeGreaterThanOrEqual(
        AA_NON_TEXT,
      );
      expect(contrastRatio(tok('control'), tok(bg)), `control on ${bg}`).toBeGreaterThanOrEqual(
        AA_NON_TEXT,
      );
      expect(contrastRatio(tok('input'), tok(bg)), `input on ${bg}`).toBeGreaterThanOrEqual(
        AA_NON_TEXT,
      );
    }
  });
});

describe("the light set stays the admin's", () => {
  it('keeps charcoal and marigold where the admin uses them', () => {
    expect(light.primary).toBe('#1c1a17');
    expect(light.cta).toBe('#eda43c');
    expect(light['font-sans']).toContain('Helvetica');
    expect(tok('font-sans')).toContain('--font-inter');
  });

  // V1a moved the shared button and status chip from hex classes onto these
  // role tokens. Their light values are the hex the admin used before, so the
  // admin looks the same; this pins them so a later edit can't change it quietly.
  it.each([
    ['primary', light.foreground],
    ['primary-foreground', light.background],
    ['ring', light.foreground],
    ['primary-hover', '#33302a'],
    ['cta', light.marigold],
    ['cta-border', light.foreground],
    ['cta-hover', '#e2962c'],
    ['destructive-foreground', '#ffffff'],
    ['destructive-hover', '#911d17'],
    ['success-foreground', '#ffffff'],
    ['success-ink', '#17603b'],
    ['success-border', '#bfe0cd'],
    ['danger-ink', '#8e1e17'],
    ['danger-border', '#efc4c0'],
    ['info-ink', '#194673'],
    ['info-border', '#c3d6ec'],
    ['neutral-ink', '#5c574c'],
    ['neutral-border', '#ddd8ce'],
    ['chip-warning-bg', light.accent],
    ['chip-warning-border', light['accent-border']],
    ['chip-warning-ink', '#5c4514'],
    ['chip-neutral-strong-bg', '#e8e4db'],
    ['disabled-ink', '#a8a29a'],
  ])("keeps the admin's --%s", (name, value) => {
    expect(value).toBeDefined();
    expect(light[name]).toBe(value);
  });
});

describe('print (ADR-100: black on white)', () => {
  const print = (() => {
    const at = css.indexOf('@media print {');
    const start = css.indexOf("[data-theme='dark'] {", at);
    const body = css.slice(start, css.indexOf('\n  }', start));
    return Object.fromEntries(
      [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]?.trim()]),
    );
  })();

  it('takes back every colour the dark set changes', () => {
    const colours = Object.keys(dark).filter((k) => k !== 'font-sans');
    expect(colours.filter((k) => !(k in print))).toEqual([]);
  });

  it('prints every text colour at AA on white paper', () => {
    const inks = Object.keys(print).filter((k) =>
      /(^|-)(foreground|ink)$|^(soft|primary)$/.test(k),
    );
    expect(inks.length).toBeGreaterThan(10);
    for (const k of inks) {
      // On their own fill, not on paper; and a disabled control is exempt
      // from contrast (WCAG 1.4.3), as on the admin, whose value this is.
      if (/^(primary|destructive|success)-foreground$|^disabled-ink$/.test(k)) continue;
      expect(contrastRatio(print[k] ?? '', '#ffffff'), `--${k} on white`).toBeGreaterThanOrEqual(
        AA_TEXT,
      );
    }
  });
});

describe("Tailwind's dark: variant", () => {
  // By default `dark:` follows the OS (prefers-color-scheme), so the shadcn
  // inputs would look different per visitor and the light admin would take
  // dark tints on a dark OS. It must follow the theme the page sets.
  it('follows data-theme, not the OS', () => {
    expect(css).toMatch(
      /@custom-variant dark \(&:where\(\[data-theme='dark'\], \[data-theme='dark'\] \*\)\);/,
    );
  });
});

describe('the event colour (ADR-100, BRAND.md "Event colours")', () => {
  const hue = block('.event-hue');
  const shade = (name: string) => {
    const v = hue[name];
    if (!v) throw new Error(`--${name} is missing from .event-hue`);
    return v;
  };
  /** `--ev-rgb` is a bare triplet ("180 122 255") so CSS can add an alpha. */
  const accent = () => {
    const parts = shade('ev-rgb').split(/\s+/).map(Number);
    expect(parts).toHaveLength(3);
    return `#${parts.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  };

  it('defaults to the Violet swatch', () => {
    expect({
      accent: accent(),
      text: shade('ev-text'),
      deep: shade('ev-deep'),
      ink: shade('ev-ink'),
    }).toEqual({ accent: '#b47aff', text: '#c9a3ff', deep: '#1a0d2e', ink: '#f3e8ff' });
  });

  it('passes AA on every pair BRAND.md names', () => {
    expect(contrastRatio(shade('ev-text'), tok('night'))).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(shade('ev-ink'), shade('ev-deep'))).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(tok('cta-foreground'), accent())).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe('the colours outside CSS (V1d)', () => {
  // The manifest and <meta name="theme-color"> cannot read CSS variables, so
  // they carry hex copies. These keep the copies equal to the dark set, so a
  // phone's splash and browser bar never go back to the light site's paper.
  it('the manifest splash is the ground and its bar the night', () => {
    expect(SITE_GROUND).toBe(tok('background'));
    expect(SITE_NIGHT).toBe(tok('night'));
    expect(manifest()).toMatchObject({ background_color: SITE_GROUND, theme_color: SITE_NIGHT });
  });

  it('the public roots set the browser bar to the night', () => {
    expect(publicViewport.themeColor).toBe(tok('night'));
    // Read as text, not imported: a root layout pulls in fonts and the
    // session. Deleting the export from any dark root must fail here.
    for (const root of [
      'src/app/(measured)/layout.tsx',
      'src/app/(public)/layout.tsx',
      'src/app/global-not-found.tsx',
    ]) {
      expect(readFileSync(root, 'utf8'), root).toMatch(/export const viewport = publicViewport;/);
    }
  });
});
