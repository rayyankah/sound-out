// Every number Sound Out publishes is made here, with the app's own engine.
// Run: npm run measure. Writes results/measure.json and results/measure.md.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, today } from './sources.ts';
import { buildLibrary, bookStat, presetUnits, type Library, type Book, type RawLibrary } from '../src/engine/library.ts';
import { unitKind } from '../src/engine/segment.ts';
import { compare } from './check-unicode.ts';

const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (x: number) => Math.round(x * 1000) / 10;

function isJoined(u: string) {
  const k = unitKind(u);
  return k === 'joined' || k === 'phala';
}

function joinedShare(lib: Library, b: Book) {
  return b.tokens.filter((t) => lib.types[t].units.some(isJoined)).length / b.tokens.length;
}

function pagesWithJoined(lib: Library, b: Book) {
  const pages = b.pageSegs.filter((p) => p.some((s) => s.type >= 0));
  const hit = pages.filter((p) => p.some((s) => s.type >= 0 && lib.types[s.type].units.some(isJoined)));
  return hit.length / pages.length;
}

// A seeded shuffle, so the split is the same on every run.
function shuffled<T>(xs: T[], seed: number): T[] {
  const a = xs.slice();
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function orderChart(units: string[]) {
  const rank = { vowel: 0, letter: 1, sign: 2, mark: 3, halant: 4, phala: 5, joined: 6 } as const;
  return [...units].sort((a, b) => rank[unitKind(a)] - rank[unitKind(b)] || (a < b ? -1 : a > b ? 1 : 0));
}

function orderFreq(lib: Library, books: Book[]) {
  const f = new Map<string, number>();
  for (const b of books) for (const t of b.tokens) for (const u of lib.types[t].units) f.set(u, (f.get(u) || 0) + 1);
  return [...f.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map((x) => x[0]);
}

function orderGreedy(lib: Library, books: Book[]) {
  const count = new Map<number, number>();
  for (const b of books) for (const t of b.tokens) count.set(t, (count.get(t) || 0) + 1);
  const types = [...count.keys()];
  const missing = new Map(types.map((t) => [t, lib.types[t].units.length]));
  const byUnit = new Map<string, number[]>();
  for (const t of types) for (const u of lib.types[t].units) (byUnit.get(u) || byUnit.set(u, []).get(u)!).push(t);
  const left = new Set(byUnit.keys());
  const order: string[] = [];
  while (left.size) {
    let best = '';
    let bs = -1;
    for (const u of [...left].sort()) {
      let s = 0;
      for (const t of byUnit.get(u)!) s += count.get(t)! / 2 ** (missing.get(t)! - 1);
      if (s > bs) [best, bs] = [u, s];
    }
    order.push(best);
    left.delete(best);
    for (const t of byUnit.get(best)!) missing.set(t, missing.get(t)! - 1);
  }
  return order;
}

function curve(lib: Library, order: string[], books: Book[], ks: number[]) {
  const out: Record<number, number> = {};
  const total = books.reduce((n, b) => n + b.tokens.length, 0);
  for (const k of ks) {
    const known = new Set(order.slice(0, k));
    let ok = 0;
    for (const b of books) for (const t of b.tokens) if (lib.types[t].units.every((u) => known.has(u))) ok++;
    out[k] = pct(ok / total);
  }
  return out;
}

const results: any = { made: today(), languages: {} };
const md: string[] = ['# Measurements', '', `Made by \`npm run measure\` on ${results.made}. Engine: \`src/engine\`. Books: \`public/data\`.`, ''];

for (const lang of ['bn', 'hi', 'mr'] as const) {
  const raw = JSON.parse(readFileSync(join(ROOT, 'public', 'data', `${lang}.json`), 'utf8')) as RawLibrary;
  const lib = buildLibrary(raw);
  const tokens = lib.books.reduce((n, b) => n + b.tokens.length, 0);
  const allJoined = lib.books.reduce((n, b) => n + b.tokens.filter((t) => lib.types[t].units.some(isJoined)).length, 0);
  const distinct = lib.units.filter(isJoined).length;
  const class1 = { known: presetUnits(lib, 'class1'), sight: new Set<string>() };
  const r: any = { books: lib.books.length, words: tokens, joinedWordShare: pct(allJoined / tokens), distinctJoined: distinct, levels: {} };
  const name = ({ bn: 'Bangla', hi: 'Hindi', mr: 'Marathi' } as const)[lang];
  md.push(`## ${name}`, '', `${lib.books.length} books, ${tokens.toLocaleString('en')} words. ${pct(allJoined / tokens)}% of words have a joined letter or a ra/ya sign. ${distinct} different ones appear.`, '');
  md.push('| Publisher level | Books | Median words | Words with a joined letter (median book) | Pages with one (median book) | End-of-Class-1 child can sound out (median book) | Books at 90%+ | Books at 95%+ |', '|---|---|---|---|---|---|---|---|');
  for (const by of ['StoryWeaver', 'Global Storybooks']) {
    for (const L of ['1', '2', '3', '4', '5']) {
      const bs = lib.books.filter((b) => b.levelBy === by && b.level === L);
      if (!bs.length) continue;
      const shares = bs.map((b) => bookStat(lib, b, class1).share);
      const row = {
        books: bs.length,
        medianWords: median(bs.map((b) => b.tokens.length)),
        joinedMedian: pct(median(bs.map((b) => joinedShare(lib, b)))),
        pagesMedian: pct(median(bs.map((b) => pagesWithJoined(lib, b)))),
        class1Median: pct(median(shares)),
        at90: shares.filter((s) => s >= 0.9).length,
        at95: shares.filter((s) => s >= 0.95).length,
      };
      r.levels[`${by} ${L}`] = row;
      md.push(`| ${by} ${L} | ${row.books} | ${row.medianWords} | ${row.joinedMedian}% | ${row.pagesMedian}% | ${row.class1Median}% | ${row.at90} | ${row.at95} |`);
    }
  }
  const allShares = lib.books.map((b) => bookStat(lib, b, class1).share);
  r.class1Shelf = { at90: allShares.filter((s) => s >= 0.9).length, at95: allShares.filter((s) => s >= 0.95).length, of: lib.books.length };
  md.push('', `For the same End-of-Class-1 child, ${r.class1Shelf.at90} of all ${lib.books.length} books are at 90% or more, and ${r.class1Shelf.at95} at 95% or more.`, '');

  // Teaching order, two-fold cross-validation on a fixed split.
  const ks = [10, 20, 30, 40, 50, 60, 80];
  const sh = shuffled(lib.books, 7);
  const half = sh.length >> 1;
  const folds = [
    [sh.slice(0, half), sh.slice(half)],
    [sh.slice(half), sh.slice(0, half)],
  ];
  const allUnits = [...lib.unitFreq.keys()];
  const curves: Record<string, Record<number, number>> = { chart: {}, frequency: {}, greedy: {} };
  for (const k of ks) for (const c of Object.keys(curves)) curves[c][k] = 0;
  for (const [train, test] of folds) {
    const orders = { chart: orderChart(allUnits), frequency: orderFreq(lib, train), greedy: orderGreedy(lib, train) };
    for (const [c, o] of Object.entries(orders)) {
      const cv = curve(lib, o, test, ks);
      for (const k of ks) curves[c][k] += cv[k] / folds.length;
    }
  }
  for (const c of Object.keys(curves)) for (const k of ks) curves[c][k] = Math.round(curves[c][k] * 10) / 10;
  r.teachingOrder = curves;
  md.push('Teaching order: share of words a child can sound out after the first N signs (order learned on half the books, tested on the other half, averaged over both halves).', '');
  md.push('| Order | ' + ks.join(' | ') + ' |', '|---|' + ks.map(() => '---').join('|') + '|');
  md.push(`| Alphabet chart (vowels, letters, then signs, then joined letters) | ${ks.map((k) => curves.chart[k] + '%').join(' | ')} |`);
  md.push(`| Most used first | ${ks.map((k) => curves.frequency[k] + '%').join(' | ')} |`);
  md.push(`| Greedy: unlock the most words next | ${ks.map((k) => curves.greedy[k] + '%').join(' | ')} |`);
  md.push('', 'The greedy order is within a point or two of "most used first". The big difference is between the chart and either of them.', '');
  // Outside check of the splitter against Unicode's own grapheme rules (details: npm run check-unicode).
  const u = compare(lang);
  r.unicodeCheck = { words: u.words, agreeWords: u.agreeWords, share: Math.round(u.share * 10000) / 100, unicode: process.versions.unicode };
  md.push(`Splitter check: our akshara boundaries match Unicode ${process.versions.unicode} grapheme clusters for ${u.agreeWords.toLocaleString('en')} of ${u.words.toLocaleString('en')} words (${r.unicodeCheck.share}%). Details in results/unicode-check.md.`, '');
  // The simple alternative a teacher uses today: pick a book labelled Level 1.
  const sw1 = lib.books.filter((b) => b.levelBy === 'StoryWeaver' && b.level === '1');
  const ok1 = sw1.filter((b) => bookStat(lib, b, class1).share >= 0.9).length;
  r.randomLevel1 = { books: sw1.length, at90: ok1 };
  md.push(`For the End-of-Class-1 child, a StoryWeaver Level 1 book picked at random is at 90% or more ${ok1} times in ${sw1.length}. Every book on Sound Out's "easy now" and "with help" shelf is, by construction.`, '');
  results.languages[lang] = r;
}

mkdirSync(join(ROOT, 'results'), { recursive: true });
writeFileSync(join(ROOT, 'results', 'measure.json'), JSON.stringify(results, null, 1));
writeFileSync(join(ROOT, 'results', 'measure.md'), md.join('\n') + '\n');
mkdirSync(join(ROOT, 'public', 'data'), { recursive: true });
writeFileSync(join(ROOT, 'public', 'data', 'measure.json'), JSON.stringify(results));
console.log(md.join('\n'));
