// The book library and every question the app asks of it.
// Everything here is plain counting. No model decides anything.
import { SCRIPTS, type IndicLang, type Lang, type ScriptInfo } from './scripts.ts';
import { ENGLISH_STAGES, SPANISH_STAGES } from './latin.ts';
import { type Akshara, normalize, segmentWord, tokenize, unitKind } from './segment.ts';

export interface RawBook {
  id: string;
  title: string;
  level: string | null;
  levelBy: string | null;
  origin: string;
  credits: string;
  licence: string;
  url: string;
  pages: string[];
  english?: string[] | null; // the English edition's pages, when they line up
  englishTitle?: string | null;
  cover?: string | null;
  pics?: (string | null)[] | null; // one picture per page, only where the order was checked
}

export interface RawLibrary {
  lang: Lang;
  built: string;
  sources: { name: string; repo: string; commit: string }[];
  levelsFetched: string;
  books: RawBook[];
}

export interface PageSeg {
  text: string;
  type: number; // index into Library.types, or -1 for spaces and punctuation
}

export interface Book extends RawBook {
  pageSegs: PageSeg[][];
  tokens: number[];
  pasted?: boolean;
}

export interface WordType {
  text: string; // as it is shown on its own
  key: string; // the same word in small letters, for English and Spanish
  name: boolean; // only ever seen with a capital: usually a name
  units: string[];
  aksharas: Akshara[];
  count: number;
  books: number; // how many different books use it
}

export interface Library {
  lang: Lang;
  script: ScriptInfo;
  raw: RawLibrary;
  books: Book[];
  types: WordType[];
  typeIndex: Map<string, number>;
  unitFreq: Map<string, number>; // word tokens that need the unit
  units: string[]; // every unit seen, most frequent first
}

export type Band = 'easy' | 'help' | 'notyet';
export const EASY = 0.95;
export const HELP = 0.9;

export function bandOf(share: number): Band {
  if (share >= EASY) return 'easy';
  if (share >= HELP) return 'help';
  return 'notyet';
}

export interface Child {
  known: Set<string>;
  sight: Set<string>;
}

/** "Some" and "some" are one word. Other scripts have no capitals, so nothing changes there. */
export const wordKey = (w: string) => w.toLowerCase().replace(/’/g, "'");

function addText(lib: Library, text: string): { segs: PageSeg[]; tokens: number[] } {
  const segs: PageSeg[] = [];
  const tokens: number[] = [];
  for (const seg of tokenize(normalize(text), lib.script)) {
    if (!seg.word) {
      segs.push({ text: seg.text, type: -1 });
      continue;
    }
    const key = wordKey(seg.text);
    const capital = lib.script.latin && seg.text !== key;
    let idx = lib.typeIndex.get(key);
    if (idx === undefined) {
      const aksharas = segmentWord(seg.text, lib.script);
      const units = [...new Set(aksharas.flatMap((a) => a.units))];
      idx = lib.types.length;
      lib.types.push({ text: seg.text, key, name: capital, units, aksharas, count: 0, books: 0 });
      lib.typeIndex.set(key, idx);
    } else if (!capital && lib.types[idx].name) {
      lib.types[idx].name = false;
      lib.types[idx].text = seg.text;
    }
    if (lib.lang === 'en' && /^i(['’]|$)/.test(lib.types[idx].text)) lib.types[idx].text = 'I' + lib.types[idx].text.slice(1); // I, I'm
    segs.push({ text: seg.text, type: idx });
    tokens.push(idx);
  }
  return { segs, tokens };
}

export function buildLibrary(raw: RawLibrary): Library {
  const lib: Library = {
    lang: raw.lang,
    script: SCRIPTS[raw.lang],
    raw,
    books: [],
    types: [],
    typeIndex: new Map(),
    unitFreq: new Map(),
    units: [],
  };
  for (const rb of raw.books) {
    const pageSegs: PageSeg[][] = [];
    const tokens: number[] = [];
    for (const p of rb.pages) {
      const r = addText(lib, p);
      pageSegs.push(r.segs);
      tokens.push(...r.tokens);
    }
    if (tokens.length === 0) continue;
    lib.books.push({ ...rb, pageSegs, tokens });
  }
  for (const b of lib.books) {
    for (const t of b.tokens) lib.types[t].count++;
    for (const t of new Set(b.tokens)) lib.types[t].books++;
  }
  for (const t of lib.types) for (const u of t.units) lib.unitFreq.set(u, (lib.unitFreq.get(u) || 0) + t.count);
  lib.units = [...lib.unitFreq.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map((x) => x[0]);
  return lib;
}

/** A book made from text the visitor pasted. It is not added to the shelf. */
export function pastedBook(lib: Library, title: string, text: string): Book {
  const pages = text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const pageSegs: PageSeg[][] = [];
  const tokens: number[] = [];
  for (const p of pages) {
    const r = addText(lib, p);
    pageSegs.push(r.segs);
    tokens.push(...r.tokens);
  }
  return {
    id: 'pasted',
    title,
    level: null,
    levelBy: null,
    origin: 'Your text',
    credits: '',
    licence: '',
    url: '',
    pages,
    pageSegs,
    tokens,
    pasted: true,
  };
}

export function canSoundOut(t: WordType, c: Child): boolean {
  if (c.sight.has(t.key)) return true;
  for (const u of t.units) if (!c.known.has(u)) return false;
  return true;
}

export function missingOf(t: WordType, c: Child): string[] {
  if (c.sight.has(t.key)) return [];
  return t.units.filter((u) => !c.known.has(u));
}

export interface BookStat {
  book: Book;
  total: number;
  ok: number;
  share: number;
  band: Band;
  blockers: [string, number][]; // unit, words it blocks in this book (most first)
}

export function bookStat(lib: Library, book: Book, c: Child): BookStat {
  let ok = 0;
  const block = new Map<string, number>();
  for (const ti of book.tokens) {
    const t = lib.types[ti];
    const m = missingOf(t, c);
    if (m.length === 0) ok++;
    else for (const u of m) block.set(u, (block.get(u) || 0) + 1);
  }
  const total = book.tokens.length;
  const share = total ? ok / total : 0;
  const blockers = [...block.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { book, total, ok, share, band: bandOf(share), blockers };
}

export function shelf(lib: Library, c: Child): BookStat[] {
  // Most readable first; among equals, the longer book first, because it gives more reading.
  return lib.books
    .map((b) => bookStat(lib, b, c))
    .sort((a, b) => b.share - a.share || b.total - a.total || (a.book.id < b.book.id ? -1 : 1));
}

/**
 * The shortest plan we can find for one book: which units to teach, in order, until the child can
 * sound out 90% of it. Each step takes the unit that brings the most words closest to readable.
 * Empty when the book already fits.
 */
export function planFor(lib: Library, book: Book, c: Child, goal = 0.9): string[] {
  const words = new Map<number, number>();
  for (const t of book.tokens) words.set(t, (words.get(t) || 0) + 1);
  let ok = 0;
  const open: { n: number; need: Set<string> }[] = [];
  for (const [t, n] of words) {
    const need = missingOf(lib.types[t], c);
    if (need.length) open.push({ n, need: new Set(need) });
    else ok += n;
  }
  const plan: string[] = [];
  while (ok < goal * book.tokens.length) {
    const score = new Map<string, number>();
    for (const w of open) if (w.need.size) for (const u of w.need) score.set(u, (score.get(u) || 0) + w.n / 4 ** (w.need.size - 1));
    let best = '';
    for (const [u, v] of score) if (!best || v > score.get(best)! || (v === score.get(best)! && u < best)) best = u;
    if (!best) break;
    plan.push(best);
    for (const w of open) if (w.need.delete(best) && !w.need.size) ok += w.n;
  }
  return plan;
}

export interface Suggestion {
  unit: string;
  words: number; // word tokens it unlocks in the chosen books
  types: number;
  examples: string[];
  booksUp: number; // books that move up a band
  booksUpIds: string[];
}

/**
 * Which one sign, learned next, lets the child sound out the most words in these books.
 * Only words missing exactly that one sign are counted, so every count is real.
 * Most words first; among equal counts, the sign that moves more books up a band.
 */
export function suggestNext(lib: Library, c: Child, books: Book[], limit = 6): Suggestion[] {
  const gain = new Map<string, { words: number; types: Set<number>; perBook: Map<string, number> }>();
  const stats = new Map<string, BookStat>();
  for (const b of books) {
    stats.set(b.id, bookStat(lib, b, c));
    for (const ti of b.tokens) {
      const m = missingOf(lib.types[ti], c);
      if (m.length !== 1) continue;
      const u = m[0];
      let g = gain.get(u);
      if (!g) gain.set(u, (g = { words: 0, types: new Set(), perBook: new Map() }));
      g.words++;
      g.types.add(ti);
      g.perBook.set(b.id, (g.perBook.get(b.id) || 0) + 1);
    }
  }
  const out: Suggestion[] = [];
  for (const [unit, g] of gain) {
    const upIds: string[] = [];
    for (const [id, n] of g.perBook) {
      const s = stats.get(id)!;
      const after = (s.ok + n) / s.total;
      if (bandOf(after) !== s.band) upIds.push(id);
    }
    const common = [...g.types].filter((i) => !lib.types[i].name);
    const examples = (common.length ? common : [...g.types])
      .sort((a, b) => lib.types[b].count - lib.types[a].count || lib.types[a].text.length - lib.types[b].text.length)
      .slice(0, 6)
      .map((i) => lib.types[i].text);
    out.push({ unit, words: g.words, types: g.types.size, examples, booksUp: upIds.length, booksUpIds: upIds });
  }
  out.sort((a, b) => b.words - a.words || b.booksUp - a.booksUp || (a.unit < b.unit ? -1 : 1));
  return out.slice(0, limit);
}

const RANK: Record<string, number> = { vowel: 0, letter: 0, mark: 1, sign: 1, halant: 1, pair: 1, team: 1, phala: 2, joined: 3, blend: 3, other: 3 };
const rankOf = (u: string) => RANK[unitKind(u)];

export interface RunningRecord {
  total: number; // words on the pages that were read
  correct: number;
  accuracy: number;
  predicted: number; // share Sound Out expected her to sound out
  learned: { unit: string; words: string[] }[]; // not on her list, but read correctly
  doubtful: { unit: string; words: string[] }[]; // on her list, but missed every time it came up
  missedWords: string[];
}

/**
 * A running record: the adult listens to the child read and marks the words she misses.
 * tokens: the book's token positions that were read; missed: the ones she missed.
 */
export function runningRecord(lib: Library, book: Book, c: Child, tokens: number[], missed: Set<number>): RunningRecord {
  const readOk = new Map<string, Set<string>>();
  const readMiss = new Map<string, Set<string>>();
  let correct = 0;
  let predictedOk = 0;
  const missedWords: string[] = [];
  for (const pos of tokens) {
    const t = lib.types[book.tokens[pos]];
    if (canSoundOut(t, c)) predictedOk++;
    const sight = c.sight.has(t.key);
    if (missed.has(pos)) {
      missedWords.push(t.text);
      // Blame the hardest kind of sign in the word: a joined letter before a vowel sign before a letter.
      const top = Math.max(...t.units.map(rankOf));
      for (const u of t.units) if (rankOf(u) === top) (readMiss.get(u) || readMiss.set(u, new Set()).get(u)!).add(t.text);
    } else {
      correct++;
      if (!sight) for (const u of t.units) (readOk.get(u) || readOk.set(u, new Set()).get(u)!).add(t.text);
    }
  }
  const learned = [...readOk.entries()]
    .filter(([u]) => !c.known.has(u))
    .map(([unit, w]) => ({ unit, words: [...w].slice(0, 4) }))
    .sort((a, b) => (lib.unitFreq.get(b.unit) || 0) - (lib.unitFreq.get(a.unit) || 0));
  const doubtful = [...readMiss.entries()]
    .filter(([u]) => c.known.has(u) && !readOk.has(u))
    .map(([unit, w]) => ({ unit, words: [...w].slice(0, 4) }))
    .sort((a, b) => b.words.length - a.words.length);
  const total = tokens.length;
  return { total, correct, accuracy: total ? correct / total : 0, predicted: total ? predictedOk / total : 0, learned, doubtful, missedWords };
}

/**
 * Real words from the library that need this sign and nothing else the child doesn't know.
 * Words used in many books come first, so a name from one story doesn't crowd out common words.
 */
export function practiceWords(lib: Library, c: Child, unit: string, n = 10): string[] {
  const known = new Set(c.known);
  known.add(unit);
  const cand = lib.types.filter((t) => t.units.includes(unit) && t.units.every((u) => known.has(u)) && t.text.length > 1 && !t.name);
  cand.sort((a, b) => b.books - a.books || b.count - a.count || a.text.length - b.text.length || (a.text < b.text ? -1 : 1));
  return cand.slice(0, n).map((t) => t.text);
}

export interface PracticeSentence {
  text: string;
  bookId: string;
  title: string;
}

/** Real sentences from the books that she can sound out once she learns this sign. */
export function practiceSentences(lib: Library, c: Child, unit: string, n = 3): PracticeSentence[] {
  const after: Child = { known: new Set([...c.known, unit]), sight: c.sight };
  const seen = new Set<string>();
  const out: PracticeSentence[] = [];
  for (const b of lib.books) {
    for (const segs of b.pageSegs) {
      let cur: PageSeg[] = [];
      const flush = () => {
        const words = cur.filter((s) => s.type >= 0);
        if (words.length >= 3 && words.length <= 12) {
          const okAll = words.every((s) => canSoundOut(lib.types[s.type], after));
          const has = words.some((s) => lib.types[s.type].units.includes(unit) && !c.sight.has(lib.types[s.type].key));
          const text = cur.map((s) => s.text).join('').replace(/\s+/g, ' ').trim();
          const quotes = (text.match(/["“”]/g) || []).length;
          if (okAll && has && quotes % 2 === 0 && !seen.has(text)) {
            seen.add(text);
            out.push({ text, bookId: b.id, title: b.title });
          }
        }
        cur = [];
      };
      for (const s of segs) {
        if (s.type < 0 && /[।!?.\n]/.test(s.text)) {
          const cut = s.text.search(/[।!?.\n]/);
          cur.push({ text: s.text.slice(0, cut + 1), type: -1 });
          flush();
          const rest = s.text.slice(cut + 1);
          if (rest.trim()) cur.push({ text: rest, type: -1 });
        } else cur.push(s);
      }
      flush();
    }
  }
  out.sort((a, b) => a.text.length - b.text.length || (a.text < b.text ? -1 : 1));
  // Shortest first, but from different books where possible, so the card isn't three lines of one story.
  const pick: PracticeSentence[] = [];
  const used = new Set<string>();
  for (const s of out) if (pick.length < n && !used.has(s.bookId)) (pick.push(s), used.add(s.bookId));
  for (const s of out) if (pick.length < n && !pick.includes(s)) pick.push(s);
  return pick;
}

// The letters, vowel signs and marks on a school alphabet chart, in chart order.
const CHART: Record<IndicLang, { V: string; C: string[]; K: string; M: string }> = {
  bn: {
    V: 'অআইঈউঊঋএঐওঔ',
    C: [...'কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ', 'ড়', 'ঢ়', 'য়', 'ৎ'],
    K: 'ািীুূৃেৈোৌ',
    M: 'ংঃঁ',
  },
  hi: {
    V: 'अआइईउऊऋएऐओऔऑ',
    C: [...'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह', 'ड़', 'ढ़', 'क़', 'ख़', 'ग़', 'ज़', 'फ़'],
    K: 'ािीुूृॅॉेैोौ',
    M: 'ँंः',
  },
  mr: {
    V: 'अआइईउऊऋएऐओऔॲऑ',
    C: [...'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ'],
    K: 'ािीुूृॅॉेैोौ',
    M: 'ँंः',
  },
};

/** Letters and signs a child is taught before joined letters, in chart order. */
export function baseUnits(s: ScriptInfo): string[] {
  if (s.lang === 'en') return [...ENGLISH_STAGES.class1.units, ...ENGLISH_STAGES.class2.units];
  if (s.lang === 'es') return [...SPANISH_STAGES.class1, ...SPANISH_STAGES.class2];
  const t = CHART[s.lang];
  return [
    ...[...t.V].map((x) => 'V:' + x),
    ...t.C.map((x) => 'C:' + x.normalize('NFC')),
    ...[...t.K].map((x) => 'K:' + x),
    ...[...t.M].map((x) => 'M:' + x),
    'H:' + s.virama,
  ];
}

const TEACH_RANK: Record<string, number> = { vowel: 0, letter: 1, sign: 2, mark: 3, halant: 4, pair: 5, team: 6, phala: 7, blend: 8, joined: 9, other: 10 };
/**
 * The usual teaching order. English and Spanish follow the stages of a school phonics programme.
 * The other three follow the alphabet chart: letters, then vowel signs, then joined letters.
 */
export function chartOrder(units: string[], lang: Lang): string[] {
  const taught: string[] = lang === 'en' ? Object.values(ENGLISH_STAGES).flatMap((s) => s.units) : lang === 'es' ? Object.values(SPANISH_STAGES).flat() : [];
  const at = new Map<string, number>();
  for (const u of taught) if (!at.has(u)) at.set(u, at.size);
  return [...units].sort((a, b) => (at.get(a) ?? 1e6) - (at.get(b) ?? 1e6) || TEACH_RANK[unitKind(a)] - TEACH_RANK[unitKind(b)] || (a < b ? -1 : a > b ? 1 : 0));
}

/** Chart position of a unit, for sorting chips; unknown ones go last. */
export function chartRank(s: ScriptInfo, u: string): number {
  const i = baseUnits(s).indexOf(u);
  return i < 0 ? 1000 + u.codePointAt(2)! : i;
}

export type PresetKey = 'start' | 'class1' | 'class2';

export interface Preset {
  key: PresetKey;
  label: string;
  note: string;
}
const INDIC_PRESETS: Preset[] = [
  { key: 'start', label: 'Just started', note: 'all vowels, the 12 most used letters and 3 vowel signs' },
  { key: 'class1', label: 'End of Class 1', note: 'every letter, vowel sign and mark, no joined letters' },
  { key: 'class2', label: 'Middle of Class 2', note: 'Class 1, plus the ra and ya signs and the 20 most used joined letters' },
];
export const PRESETS: Record<Lang, Preset[]> = {
  en: [
    { key: 'start', label: 'Just started', note: '19 letters, ck, and words like the and go' },
    { key: 'class1', label: 'End of the first year', note: 'every letter, pairs like sh and ee, and words like was and said' },
    { key: 'class2', label: 'End of the second year', note: 'also silent e, ay, ea, and letters with a second sound' },
  ],
  es: [
    { key: 'start', label: 'Just started', note: 'the vowels and m, p, s, l, t, n, d' },
    { key: 'class1', label: 'Every letter', note: 'all letters and pairs like ch and ll, no blends' },
    { key: 'class2', label: 'Letters and blends', note: 'also pr, bl, tr and the other blends' },
  ],
  hi: INDIC_PRESETS,
  bn: INDIC_PRESETS,
  mr: INDIC_PRESETS,
};

/** Words a child at this stage knows whole. Only the English stages list any. */
export function presetSight(lang: Lang, key: PresetKey): string[] {
  if (lang !== 'en') return [];
  const s = ENGLISH_STAGES;
  return [s.start, s.class1, ...(key === 'class2' ? [s.class2] : [])].slice(key === 'start' ? 0 : 1, key === 'start' ? 1 : 3).flatMap((x) => x.sight.split(' '));
}

export function presetUnits(lib: Library, key: PresetKey): Set<string> {
  const s = lib.script;
  if (s.lang === 'en') return new Set<string>(key === 'start' ? ENGLISH_STAGES.start.units : key === 'class1' ? ENGLISH_STAGES.class1.units : [...ENGLISH_STAGES.class1.units, ...ENGLISH_STAGES.class2.units]);
  if (s.lang === 'es') return new Set<string>(key === 'start' ? SPANISH_STAGES.start : key === 'class1' ? SPANISH_STAGES.class1 : [...SPANISH_STAGES.class1, ...SPANISH_STAGES.class2]);
  const base = baseUnits(s);
  // "Every letter" also covers the rare letters and signs that appear in these books.
  const allBase = [...base, ...lib.units.filter((u) => !['joined', 'phala'].includes(unitKind(u)))];
  if (key === 'class1') return new Set(allBase);
  if (key === 'class2') {
    const set = new Set(allBase);
    for (const u of lib.units) if (unitKind(u) === 'phala') set.add(u);
    let n = 0;
    for (const u of lib.units) {
      if (unitKind(u) === 'joined' && n < 20) {
        set.add(u);
        n++;
      }
    }
    return set;
  }
  const set = new Set<string>();
  for (const u of base) if (unitKind(u) === 'vowel') set.add(u);
  let letters = 0;
  let signs = 0;
  for (const u of lib.units) {
    const k = unitKind(u);
    if (k === 'letter' && letters < 12) {
      set.add(u);
      letters++;
    } else if (k === 'sign' && signs < 3) {
      set.add(u);
      signs++;
    }
  }
  return set;
}

/** The order of the two-minute check: the signs she will meet most, group by group. */
export function checkOrder(lib: Library): string[] {
  const groups: Record<string, string[]> = { vowel: [], letter: [], sign: [], mark: [], phala: [], joined: [], halant: [], pair: [], team: [], blend: [], other: [] };
  for (const u of lib.units) groups[unitKind(u)].push(u);
  return [...groups.letter, ...groups.vowel, ...groups.sign, ...groups.mark, ...groups.phala, ...groups.pair, ...groups.team, ...groups.blend, ...groups.other, ...groups.joined];
}
