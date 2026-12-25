// Prepare the English word list the app looks words up in: public/data/en-words.json.
// Sounds: CMU Pronouncing Dictionary. Which words to include: every word in our English books, and the
// 25,000 most used English words (Peter Norvig's counts), so that pasted text works too.
// Both files are fetched once into .cache/en-data.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE, ROOT } from './sources.ts';
import { parseCmu, splitWord } from './align-english.ts';

const DIR = join(CACHE, 'en-data');
const FILES = {
  'cmudict.dict': 'https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict',
  'count_1w.txt': 'https://norvig.com/ngrams/count_1w.txt',
};
mkdirSync(DIR, { recursive: true });
for (const [f, url] of Object.entries(FILES)) {
  if (existsSync(join(DIR, f))) continue;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  writeFileSync(join(DIR, f), Buffer.from(await r.arrayBuffer()));
}

const cmu = parseCmu(readFileSync(join(DIR, 'cmudict.dict'), 'utf8'));
const books = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'en.json'), 'utf8')).books as { pages: string[] }[];
const count = new Map<string, number>();
for (const b of books)
  for (const p of b.pages) for (const w of p.toLowerCase().replace(/’/g, "'").match(/[a-zà-ÿ]+(?:'[a-zà-ÿ]+)*/g) || []) count.set(w, (count.get(w) || 0) + 1);
const common = readFileSync(join(DIR, 'count_1w.txt'), 'utf8').split('\n', 25000).map((l) => l.split('\t')[0]);

const units: string[] = [];
const index = new Map<string, number>();
const words: Record<string, string> = {};
// Titles that aren't said the way they are spelled: learned whole.
const WHOLE: Record<string, string> = { mr: 'S:mr=Mr', mrs: 'S:mrs=Mrs', dr: 'S:dr=Dr' };
const code = (len: number, u: string) => {
  if (!index.has(u)) index.set(u, units.push(u) - 1);
  return `(${len}${index.get(u)!.toString(36)})`;
};
for (const w of new Set([...count.keys(), ...common])) {
  if (WHOLE[w]) {
    words[w] = code(w.length, WHOLE[w]);
    continue;
  }
  if (w.length === 1 && w !== 'a' && w !== 'i') continue; // a letter named on its own
  const s = splitWord(w, cmu);
  if (!s) continue;
  let out = '';
  let at = 0;
  for (const p of s.pieces) {
    while (at < p.start) out += (at++, "'");
    out += p.unit === 'L:' + w[p.start] && p.end - p.start === 1 ? w[p.start] : code(p.end - p.start, p.unit!);
    at = p.end;
  }
  words[w] = out;
}
writeFileSync(join(ROOT, 'public', 'data', 'en-words.json'), JSON.stringify({ units, words }));
let total = 0;
let found = 0;
for (const [w, c] of count) {
  total += c;
  if (words[w]) found += c;
}
console.log(`${Object.keys(words).length} words, ${units.length} signs. In the books: ${found} of ${total} words (${((100 * found) / total).toFixed(1)}%) are in the list.`);
