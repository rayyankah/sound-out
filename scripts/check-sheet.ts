// A sheet for a person who reads the script: 60 words picked at random (fixed seed), with Sound Out's split.
// They mark any word where the split or the list of signs is wrong. node scripts/check-sheet.ts bn > sheet.md
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './sources.ts';
import { buildLibrary, type RawLibrary } from '../src/engine/library.ts';
import { unitKind, unitLabel } from '../src/engine/segment.ts';

const lang = (process.argv[2] || 'bn') as 'bn' | 'hi' | 'mr';
const lib = buildLibrary(JSON.parse(readFileSync(join(ROOT, 'public', 'data', `${lang}.json`), 'utf8')) as RawLibrary);
let seed = 2026;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
// Weight by how often the word appears, but make sure half the sample has a joined letter.
const withJ = lib.types.filter((t) => t.units.some((u) => ['joined', 'phala'].includes(unitKind(u))));
const without = lib.types.filter((t) => !withJ.includes(t));
const pick = (pool: typeof lib.types, n: number) => {
  const out = new Set<number>();
  while (out.size < n) out.add(Math.floor(rnd() * pool.length));
  return [...out].map((i) => pool[i]);
};
const words = [...pick(withJ, 30), ...pick(without, 30)].sort(() => rnd() - 0.5);
const kindName: Record<string, string> = { vowel: 'vowel', letter: 'letter', sign: 'vowel sign', mark: 'mark', phala: 'ra/ya sign', joined: 'joined letter', halant: 'hasanta' };
const lines = [`| # | Word | Syllables | Signs a child must know | Wrong? |`, `|---|---|---|---|---|`];
words.forEach((t, i) => {
  const syl = t.aksharas.map((a) => t.text.slice(a.start, a.end)).join(' · ');
  const signs = t.units.map((u) => `${unitLabel(u, lib.script)} (${kindName[unitKind(u)]})`).join(', ');
  lines.push(`| ${i + 1} | ${t.text} | ${syl} | ${signs} |  |`);
});
const head = process.argv[4] ? readFileSync(process.argv[4], 'utf8') : '';
if (process.argv[3]) writeFileSync(process.argv[3], head + lines.join('\n') + '\n');
else console.log(lines.join('\n'));
