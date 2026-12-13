import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ORGANIZER_NAME } from '@/content/site';

/**
 * N1: the public site names no individual. The organizer is "Ryyvex", and the
 * copy speaks of "our team", never of one person who checks payments or runs
 * the door. These scans keep a name or that wording from creeping back in
 * through copy, emails, the ticket PDF, admin placeholders or the seed.
 */

const ROOT = process.cwd();
// Tests and scripts too: fixtures and the email renderer feed screenshots,
// previews and the public repository. docs/ is left out on purpose (owner,
// 2026-12-13): only what the site and the repository's front page show.
const SCANNED_DIRS = ['src', 'scripts', 'tests'];
const SCANNED_FILES = ['README.md', 'CHANGELOG.md', 'LICENSE'];
const TEXT = /\.(ts|tsx|mts|mjs|css|json|md)$/;
// This file spells out the patterns it looks for.
const SELF = join('tests', 'unit', 'no-person-name.test.ts');

function textFiles(): { path: string; body: string }[] {
  const inDirs = SCANNED_DIRS.flatMap((dir) =>
    readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
      // The generated brand file is base64 image data, not copy.
      .filter((rel) => TEXT.test(rel) && !rel.endsWith('.generated.ts'))
      .map((rel) => join(dir, rel)),
  );
  return [...inDirs, ...SCANNED_FILES]
    .filter((path) => path !== SELF)
    .map((path) => ({ path, body: readFileSync(join(ROOT, path), 'utf8') }));
}

function offenders(pattern: RegExp): string[] {
  return textFiles()
    .filter((f) => pattern.test(f.body))
    .map((f) => f.path);
}

describe('no person named on the public site (N1)', () => {
  it('the organizer falls back to the brand, not a person', () => {
    expect(ORGANIZER_NAME).toBe('Ryyvex');
  });

  it('no source, script, test or front-page file names the former organizer', () => {
    // "Raj", "Rajibul", "raj@…" and so on; the city of Rajshahi is a place, not a person.
    expect(offenders(/\braj(?!shahi)/i)).toEqual([]);
    // The same name in Bangla script. রাজি ("agree") and রাজশাহী are words, not names.
    expect(offenders(/রাজ(?!ি|শাহী)/)).toEqual([]);
  });

  it('the copy says "our team", never one person who checks or runs things', () => {
    const personWording =
      /\b(a|one) person (checks|sends|is matching)|(checked|verified|sent|run) by (a|one) person|একজন মানুষ (যাচাই|তা|আপনার|সেটি)/i;
    expect(offenders(personWording)).toEqual([]);
  });
});
