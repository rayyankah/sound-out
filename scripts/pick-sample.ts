// Helper: the words an End-of-Class-1 child can't sound out in the opening book.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './sources.ts';
import { buildLibrary, missingOf, presetUnits, type RawLibrary } from '../src/engine/library.ts';

for (const lang of ['bn', 'hi'] as const) {
  const lib = buildLibrary(JSON.parse(readFileSync(join(ROOT, 'public', 'data', `${lang}.json`), 'utf8')) as RawLibrary);
  const c = { known: presetUnits(lib, 'class1'), sight: new Set<string>() };
  const b = lib.books.find((x) => x.id === 'pb-0064')!;
  const blocked = new Map<string, number>();
  for (const t of b.tokens) {
    const w = lib.types[t];
    if (missingOf(w, c).length) blocked.set(w.text, (blocked.get(w.text) || 0) + 1);
  }
  console.log(lang, b.title, 'words', b.tokens.length, 'blocked', [...blocked.values()].reduce((a, x) => a + x, 0));
  for (const [w, n] of [...blocked.entries()].sort((a, b) => b[1] - a[1])) console.log('  ', n, w, missingOf(lib.types[lib.typeIndex.get(w)!], c).join(' '));
}
