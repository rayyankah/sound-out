// Helper: list Level 1 books with the End-of-Class-1 share, to choose the opening book.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './sources.ts';
import { buildLibrary, bookStat, presetUnits, type RawLibrary } from '../src/engine/library.ts';

for (const lang of ['bn', 'hi'] as const) {
  const lib = buildLibrary(JSON.parse(readFileSync(join(ROOT, 'public', 'data', `${lang}.json`), 'utf8')) as RawLibrary);
  const c = { known: presetUnits(lib, 'class1'), sight: new Set<string>() };
  const rows = lib.books
    .filter((b) => b.level === '1')
    .map((b) => ({ b, s: bookStat(lib, b, c) }))
    .sort((x, y) => x.s.share - y.s.share);
  console.log(lang);
  for (const { b, s } of rows) {
    const p0 = b.pages[0].replace(/\n/g, ' ').slice(0, 70);
    console.log(`  ${b.id} ${b.levelBy} ${(s.share * 100).toFixed(1)}% words=${s.total} pages=${b.pages.length} top=${s.blockers.slice(0, 3).map((x) => x[0] + ':' + x[1]).join(',')} | ${b.title} | ${p0}`);
  }
}
