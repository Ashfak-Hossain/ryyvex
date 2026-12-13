import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// ADR-099: people read "Ryyvex". A lowercase "ryyvex" is allowed only as
// part of an identifier: a domain or URL (ryyvex.org, /ryyvex), a key
// (ryyvex:worker:…), a file name (ryyvex-backup-codes.txt) or a symbol
// (__ryyvexErrorTracking). So: the word alone, not joined to one of those.
const LOWERCASE_WORD = /(?<![\w./@:-])ryyvex(?![\w.:/]|-[a-z])/;

const files = (readdirSync('src', { recursive: true }) as string[])
  .filter((f) => /\.(ts|tsx)$/.test(f))
  .map((f) => join('src', f));

describe('brand casing (ADR-099)', () => {
  it('finds source files to check', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('writes the name as "Ryyvex" wherever it is read', () => {
    const found = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          LOWERCASE_WORD.test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [],
        ),
    );
    expect(found).toEqual([]);
  });

  it('flags the word and leaves identifiers alone', () => {
    for (const bad of [
      '© 2026 ryyvex · Dhaka',
      "'Sign in to ryyvex'",
      'ryyvex-র ফেসবুক',
      '>ryyvex<',
    ])
      expect(bad, bad).toMatch(LOWERCASE_WORD);
    for (const ok of [
      'tickets@ryyvex.org',
      'https://facebook.com/ryyvex',
      "'ryyvex:worker:heartbeat'",
      "'ryyvex-backup-codes.txt'",
      '__ryyvexErrorTracking',
      'PRODID:-//ryyvex//tickets//EN',
      'Ryyvex',
    ])
      expect(ok, ok).not.toMatch(LOWERCASE_WORD);
  });
});
