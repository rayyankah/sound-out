import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadEnglish, segmentEnglish, segmentSpanish } from '../src/engine/latin.ts';
import { bookStat, buildLibrary, planFor, practiceWords, presetSight, presetUnits, type RawLibrary } from '../src/engine/library.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url), 'utf8'));
loadEnglish(read('en-words'));
const en = buildLibrary(read('en') as RawLibrary);
const es = buildLibrary(read('es') as RawLibrary);
const units = (a: { units: string[] }[]) => a.flatMap((x) => x.units);
const sam = () => ({ known: presetUnits(en, 'class1'), sight: new Set(presetSight('en', 'class1')) });

describe('English', () => {
  it('splits by sound, not by letter', () => {
    expect(units(segmentEnglish('friend'))).toEqual(['L:f', 'L:r', 'S:ie=friend', 'L:n', 'L:d']);
    expect(units(segmentEnglish('ship'))).toEqual(['D:sh', 'L:i', 'L:p']);
    expect(units(segmentEnglish('rain'))).toEqual(['L:r', 'W:ai', 'L:n']);
  });
  it('treats a silent e as one spelling with its vowel', () => {
    const cake = segmentEnglish('cake');
    expect(units(cake).filter((u) => u === 'W:a_e').length).toBeGreaterThan(0);
    expect(new Set(units(cake))).toEqual(new Set(['L:c', 'W:a_e', 'L:k']));
  });
  it('tells the two sounds of one spelling apart', () => {
    expect(units(segmentEnglish('snow'))).toContain('S:ow=snow');
    expect(units(segmentEnglish('cow'))).toContain('W:ow');
  });
  it('covers every letter of every word it splits', () => {
    for (const t of en.types.slice(0, 4000)) {
      let at = 0;
      for (const a of t.aksharas) {
        // Only an apostrophe may be left out, and no letter belongs to two parts.
        expect(a.start).toBeGreaterThanOrEqual(at);
        expect(t.text.slice(at, a.start)).toMatch(/^['’]*$/);
        at = a.end;
      }
      expect(t.text.slice(at)).toMatch(/^['’]*$/);
    }
  });
  it('still splits a word that is in no dictionary', () => {
    expect(segmentEnglish('zibblot').length).toBeGreaterThan(3);
  });
  it('gives capitals and small letters the same word', () => {
    const b = en.books.find((x) => x.id === 'pb-0064')!;
    const some = b.pageSegs.flat().filter((s) => s.text.toLowerCase() === 'some').map((s) => s.type);
    expect(new Set(some).size).toBe(1);
  });
});

describe('Spanish', () => {
  const cases: [string, string[]][] = [
    ['queso', ['E:qu', 'L:e', 'L:s', 'L:o']],
    ['guitarra', ['E:gu', 'L:i', 'L:t', 'L:a', 'E:rr', 'L:a']],
    ['pingüino', ['L:p', 'L:i', 'L:n', 'E:gü', 'L:i', 'L:n', 'L:o']],
    ['cena', ['S:c=cena', 'L:e', 'L:n', 'L:a']],
    ['casa', ['L:c', 'L:a', 'L:s', 'L:a']],
    ['gente', ['S:g=gente', 'L:e', 'L:n', 'L:t', 'L:e']],
    ['llave', ['E:ll', 'L:a', 'L:v', 'L:e']],
    ['muy', ['L:m', 'L:u', 'S:y=muy']],
    ['hola', ['S:h=hola', 'L:o', 'L:l', 'L:a']],
  ];
  it.each(cases)('%s', (w, want) => expect(units(segmentSpanish(w))).toEqual(want));
  it('a blend needs its two letters and the blend itself', () => {
    expect(new Set(units(segmentSpanish('tres')))).toEqual(new Set(['L:t', 'L:r', 'B:tr', 'L:e', 'L:s']));
  });
});

describe('the plan for one book', () => {
  it('ends with a book that fits, and every step was missing', () => {
    for (const [lib, c] of [[en, sam()], [es, { known: presetUnits(es, 'start'), sight: new Set<string>() }]] as const) {
      for (const b of lib.books.slice(0, 40)) {
        const plan = planFor(lib, b, c);
        expect(plan.every((u) => !c.known.has(u))).toBe(true);
        expect(new Set(plan).size).toBe(plan.length);
        expect(bookStat(lib, b, { known: new Set([...c.known, ...plan]), sight: c.sight }).share).toBeGreaterThanOrEqual(0.9);
        if (plan.length) expect(bookStat(lib, b, { known: new Set([...c.known, ...plan.slice(0, -1)]), sight: c.sight }).share).toBeLessThan(0.9);
      }
    }
  });
  it('starts My Friends with the spelling in "friend"', () => {
    const b = en.books.find((x) => x.id === 'pb-0064')!;
    expect(planFor(en, b, sam())[0]).toBe('S:ie=friend');
  });
});

it('practice words never include a name', () => {
  const names = new Set(en.types.filter((t) => t.name).map((t) => t.text));
  expect(practiceWords(en, sam(), 'S:o=go').some((w) => names.has(w))).toBe(false);
});
