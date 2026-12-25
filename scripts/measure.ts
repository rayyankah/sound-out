// Every number Sound Out publishes is made here, with the app's own engine.
// Run: npm run measure. Writes results/measure.json and results/measure.md.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, today } from './sources.ts';
import { buildLibrary, bookStat, planFor, chartOrder, presetSight, presetUnits, type Library, type Book, type RawLibrary } from '../src/engine/library.ts';
import { unitKind } from '../src/engine/segment.ts';
import { LANGS, SCRIPTS, type Lang } from '../src/engine/scripts.ts';
import { englishKnows, loadEnglish } from '../src/engine/latin.ts';
import { compare } from './check-unicode.ts';
import { checkPhonics } from './check-phonics.ts';

loadEnglish(JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'en-words.json'), 'utf8')));

const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (x: number) => Math.round(x * 1000) / 10;

function isJoined(u: string) {
  const k = unitKind(u);
  return ['joined', 'phala', 'blend', 'team', 'other'].includes(k);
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

// The child used in the comparisons, in words that fit after "a child".
const INDIC = 'who knows every letter and vowel sign but no joined letters';
const stage: Record<Lang, string> = { en: 'at the end of the first school year', es: 'who knows every letter but no blends', hi: INDIC, bn: INDIC, mr: INDIC };
const results: any = { made: today(), stage, languages: {} };
const md: string[] = ['# Measurements', '', `Made by \`npm run measure\` on ${results.made}. Engine: \`src/engine\`. Books: \`public/data\`.`, ''];

for (const lang of LANGS) {
  const raw = JSON.parse(readFileSync(join(ROOT, 'public', 'data', `${lang}.json`), 'utf8')) as RawLibrary;
  const lib = buildLibrary(raw);
  const tokens = lib.books.reduce((n, b) => n + b.tokens.length, 0);
  const allJoined = lib.books.reduce((n, b) => n + b.tokens.filter((t) => lib.types[t].units.some(isJoined)).length, 0);
  const distinct = lib.units.filter(isJoined).length;
  const class1 = { known: presetUnits(lib, 'class1'), sight: new Set(presetSight(lang, 'class1')) };
  const r: any = { books: lib.books.length, words: tokens, joinedWordShare: pct(allJoined / tokens), distinctJoined: distinct, levels: {} };
  const name = SCRIPTS[lang].language;
  const harder = lang === 'en' ? 'a vowel team or a letter with a second sound' : lang === 'es' ? 'a blend' : 'a joined letter or a ra/ya sign';
  md.push(`## ${name}`, '', `${lib.books.length} books, ${tokens.toLocaleString('en')} words. ${pct(allJoined / tokens)}% of words have ${harder}. ${distinct} different ones appear. The child below is one ${stage[lang]}.`, '');
  md.push('| Publisher level | Books | Median words | Words with one of these (median book) | Pages with one (median book) | The child can sound out (median book) | Books at 90%+ | Books at 95%+ |', '|---|---|---|---|---|---|---|---|');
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
  md.push('', `For the same child, ${r.class1Shelf.at90} of all ${lib.books.length} books are at 90% or more, and ${r.class1Shelf.at95} at 95% or more.`, '');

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
    const orders = { chart: chartOrder(allUnits, lang), frequency: orderFreq(lib, train), greedy: orderGreedy(lib, train) };
    for (const [c, o] of Object.entries(orders)) {
      const cv = curve(lib, o, test, ks);
      for (const k of ks) curves[c][k] += cv[k] / folds.length;
    }
  }
  for (const c of Object.keys(curves)) for (const k of ks) curves[c][k] = Math.round(curves[c][k] * 10) / 10;
  r.teachingOrder = curves;
  md.push('Teaching order: share of words a child can sound out after the first N sounds or signs (order learned on half the books, tested on the other half, averaged over both halves).', '');
  md.push('| Order | ' + ks.join(' | ') + ' |', '|---|' + ks.map(() => '---').join('|') + '|');
  md.push(`| ${SCRIPTS[lang].latin ? 'School phonics order' : 'Alphabet chart, then joined letters'} | ${ks.map((k) => curves.chart[k] + '%').join(' | ')} |`);
  md.push(`| Most used first | ${ks.map((k) => curves.frequency[k] + '%').join(' | ')} |`);
  md.push(`| Greedy: unlock the most words next | ${ks.map((k) => curves.greedy[k] + '%').join(' | ')} |`);
  md.push('', 'The greedy order is within a point or two of "most used first". The larger gap is between the usual teaching order and either of them.', '');
  // Outside check of the splitter against Unicode's own grapheme rules (details: npm run check-unicode).
  if (lang === 'hi' || lang === 'bn' || lang === 'mr') {
    const u = compare(lang);
    r.unicodeCheck = { words: u.words, agreeWords: u.agreeWords, share: Math.floor(u.share * 10000) / 100, unicode: process.versions.unicode };
    md.push(`Splitter check: our akshara boundaries match Unicode ${process.versions.unicode} grapheme clusters for ${u.agreeWords.toLocaleString('en')} of ${u.words.toLocaleString('en')} words (${r.unicodeCheck.share}%). Details in results/unicode-check.md.`, '');
  } else if (lang === 'en') {
    const listed = lib.books.reduce((n, b) => n + b.tokens.filter((t) => englishKnows(lib.types[t].key)).length, 0);
    r.dictionary = { words: tokens, listed, share: pct(listed / tokens) };
    r.phonicsCheck = checkPhonics();
    const p = r.phonicsCheck;
    md.push(`${pct(listed / tokens)}% of the words are split by their sounds in the CMU Pronouncing Dictionary. The rest, mostly names, are split by the common spelling rules.`, '');
    md.push(`Outside check: ${p.pass} of the ${p.words} words that Letters and Sounds gives for Phases 2 to 4 can be sounded out by a child who knows the spellings of those phases, and ${p.later} of the ${p.laterWords} words it saves for Phase 5 can't. Details in results/phonics-check.md.`, '');
  }
  // The simple alternative a teacher uses today: pick a book labelled Level 1.
  const sw1 = lib.books.filter((b) => b.level === '1');
  const ok1 = sw1.filter((b) => bookStat(lib, b, class1).share >= 0.9).length;
  const shares = sw1.map((b) => bookStat(lib, b, class1).share);
  // Names are hard to sound out and a teacher usually reads them aloud, so count again without them.
  const noNames = sw1.map((b) => {
    const ws = b.tokens.map((t) => lib.types[t]).filter((t) => !t.name);
    return ws.filter((t) => class1.sight.has(t.key) || t.units.every((u) => class1.known.has(u))).length / ws.length;
  });
  r.level1 = { books: sw1.length, at90: ok1, median: pct(median(shares)), shares: shares.map(pct), medianNoNames: pct(median(noNames)), at90NoNames: noNames.filter((s) => s >= 0.9).length };
  md.push(`Of the ${sw1.length} books labelled Level 1, ${ok1} are at 90% or more for this child, and the median is ${r.level1.median}%. Leaving out names: ${r.level1.at90NoNames} books, median ${r.level1.medianNoNames}%.`, '');
  // How far away is each Level 1 book, and what changes for the same child a year later?
  const plans = sw1.map((b) => planFor(lib, b, class1).length);
  const later = { known: presetUnits(lib, 'class2'), sight: new Set(presetSight(lang, 'class2')) };
  r.level1.planMedian = median(plans);
  r.level1.within5 = plans.filter((n) => n <= 5).length;
  r.level1.at90Later = sw1.filter((b) => bookStat(lib, b, later).share >= 0.9).length;
  md.push(`To bring a Level 1 book to 90%, this child needs ${r.level1.planMedian} more sounds or signs (median). ${r.level1.within5} of the ${sw1.length} need five or fewer. At the next stage of the same programme, ${r.level1.at90Later} of the ${sw1.length} are at 90% or more.`, '');
  results.languages[lang] = r;
}

mkdirSync(join(ROOT, 'results'), { recursive: true });
writeFileSync(join(ROOT, 'results', 'measure.json'), JSON.stringify(results, null, 1));
writeFileSync(join(ROOT, 'results', 'measure.md'), md.join('\n') + '\n');
mkdirSync(join(ROOT, 'public', 'data'), { recursive: true });
writeFileSync(join(ROOT, 'public', 'data', 'measure.json'), JSON.stringify(results));
console.log(md.join('\n'));
