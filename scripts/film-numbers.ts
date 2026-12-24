// Numbers the film says aloud, for the sample child after she learns ন্ধ (the film's order of events).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './sources.ts';
import { buildLibrary, presetUnits, shelf, suggestNext, type RawLibrary } from '../src/engine/library.ts';

const lib = buildLibrary(JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'bn.json'), 'utf8')) as RawLibrary);
for (const extra of [[], ['J:ন্ধ']]) {
  const c = { known: new Set([...presetUnits(lib, 'class1'), ...extra]), sight: new Set<string>() };
  const sh = shelf(lib, c);
  const l1 = sh.filter((x) => x.book.level === '1');
  console.log(extra.join(',') || 'sample', {
    l1: l1.length,
    l1NotYet: l1.filter((x) => x.band === 'notyet').length,
    higherOk: sh.filter((x) => x.book.level && x.book.level !== '1' && x.band !== 'notyet').length,
    at90: sh.filter((x) => x.share >= 0.9).length,
    next: suggestNext(lib, c, sh.filter((x) => x.band !== 'easy').slice(0, 20).map((x) => x.book), 3).map((s) => `${s.unit} ${s.words} words, ${s.booksUp} up`),
  });
}
