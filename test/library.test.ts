import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildLibrary,
  bookStat,
  shelf,
  suggestNext,
  practiceWords,
  practiceSentences,
  presetUnits,
  pastedBook,
  type RawLibrary,
  type Child,
} from '../src/engine/library.ts';

const tiny: RawLibrary = {
  lang: 'bn',
  built: 'test',
  sources: [],
  levelsFetched: 'test',
  books: [
    { id: 'a', title: 'A', level: '1', levelBy: 't', origin: 't', credits: '', licence: 'CC BY', url: '', pages: ['আমি কলম আনি।', 'অন্তত একটা কলম।'] },
    { id: 'b', title: 'B', level: '2', levelBy: 't', origin: 't', credits: '', licence: 'CC BY', url: '', pages: ['অন্তত অন্তত অন্তত কলম।'] },
  ],
};

function child(units: string[], sight: string[] = []): Child {
  return { known: new Set(units), sight: new Set(sight) };
}

describe('counting on a tiny library', () => {
  const lib = buildLibrary(tiny);
  const all = ['V:আ', 'V:অ', 'V:এ', 'C:ম', 'C:ক', 'C:ল', 'C:ন', 'C:ত', 'C:ট', 'K:ি', 'K:া'];
  it('counts the words she can sound out', () => {
    const s = bookStat(lib, lib.books[0], child(all));
    expect(s.total).toBe(6);
    expect(s.ok).toBe(5); // only অন্তত is blocked
    expect(s.blockers[0][0]).toBe('J:ন্ত');
  });
  it('a sight word counts as known', () => {
    const s = bookStat(lib, lib.books[0], child(all, ['অন্তত']));
    expect(s.ok).toBe(6);
    expect(s.band).toBe('easy');
  });
  it('suggests the joined letter that unlocks words, and counts them exactly', () => {
    const sug = suggestNext(lib, child(all), lib.books);
    expect(sug[0].unit).toBe('J:ন্ত');
    expect(sug[0].words).toBe(4);
    expect(sug[0].booksUp).toBe(2);
  });
  it('practice words use only known signs plus the new one', () => {
    expect(practiceWords(lib, child(all), 'J:ন্ত')).toEqual(['অন্তত']);
  });
  it('practice sentences are real sentences from the books', () => {
    const s = practiceSentences(lib, child(all), 'J:ন্ত');
    expect(s.map((x) => x.text)).toContain('অন্তত একটা কলম।');
  });
  it('the shelf is sorted by share', () => {
    const sh = shelf(lib, child(all));
    expect(sh[0].book.id).toBe('a');
    expect(sh[1].share).toBeLessThan(sh[0].share);
  });
  it('pasted text is read the same way', () => {
    const p = pastedBook(lib, 'mine', 'অন্তত কলম');
    const s = bookStat(lib, p, child(all));
    expect(s.total).toBe(2);
    expect(s.ok).toBe(1);
  });
});

describe('the real library', () => {
  for (const lang of ['bn', 'hi', 'mr'] as const) {
    const raw = JSON.parse(readFileSync(join(__dirname, '..', 'public', 'data', `${lang}.json`), 'utf8')) as RawLibrary;
    const lib = buildLibrary(raw);
    it(`${lang}: every book loads with words`, () => {
      expect(lib.books.length).toBe(raw.books.length);
      expect(lib.books.length).toBeGreaterThan({ bn: 60, hi: 150, mr: 100 }[lang]);
      for (const b of lib.books) expect(b.tokens.length).toBeGreaterThan(0);
    });
    it(`${lang}: a child who knows everything can sound out every word`, () => {
      const c = child([...lib.unitFreq.keys()]);
      for (const s of shelf(lib, c)) expect(s.share).toBe(1);
    });
    it(`${lang}: the same question gives the same answer`, () => {
      const c = child([...presetUnits(lib, 'class1')]);
      const a = JSON.stringify(suggestNext(lib, c, lib.books));
      const b = JSON.stringify(suggestNext(lib, c, lib.books));
      expect(a).toBe(b);
    });
    it(`${lang}: learning a suggested sign raises the count by exactly what was promised`, () => {
      const c = child([...presetUnits(lib, 'class1')]);
      const before = lib.books.reduce((n, b) => n + bookStat(lib, b, c).ok, 0);
      const s = suggestNext(lib, c, lib.books)[0];
      c.known.add(s.unit);
      const after = lib.books.reduce((n, b) => n + bookStat(lib, b, c).ok, 0);
      expect(after - before).toBe(s.words);
    });
  }
});

describe('outside check against Unicode grapheme rules', () => {
  it('our akshara boundaries match Intl.Segmenter for at least 99.9% of words', async () => {
    const { compare } = await import('../scripts/check-unicode.ts');
    for (const lang of ['bn', 'hi', 'mr'] as const) {
      const r = compare(lang);
      expect(r.share).toBeGreaterThan(0.999);
    }
  });
});

describe('running record: listening to a child read', () => {
  const lib = buildLibrary(tiny);
  const all = ['V:আ', 'V:অ', 'V:এ', 'C:ম', 'C:ক', 'C:ল', 'C:ন', 'C:ত', 'C:ট', 'K:ি', 'K:া'];
  const book = lib.books[1]; // অন্তত অন্তত অন্তত কলম।
  it('a word read correctly that has an unknown sign means she knows that sign', async () => {
    const { runningRecord } = await import('../src/engine/library.ts');
    const r = runningRecord(lib, book, child(all), [0, 1, 2, 3], new Set());
    expect(r.correct).toBe(4);
    expect(r.accuracy).toBe(1);
    expect(r.predicted).toBe(0.25);
    expect(r.learned.map((x) => x.unit)).toEqual(['J:ন্ত']);
  });
  it('a known sign that is missed every time becomes doubtful', async () => {
    const { runningRecord } = await import('../src/engine/library.ts');
    const r = runningRecord(lib, book, child([...all, 'J:ন্ত']), [0, 1, 2, 3], new Set([0, 1, 2]));
    expect(r.correct).toBe(1);
    expect(r.doubtful.map((x) => x.unit)).toContain('J:ন্ত');
    expect(r.doubtful.map((x) => x.unit)).not.toContain('C:ক'); // ক was read correctly in কলম
  });
});
