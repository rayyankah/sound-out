import { describe, expect, it } from 'vitest';
import { SCRIPTS, detectLang } from '../src/engine/scripts.ts';
import { segmentWord, tokenize, unitsOfWord, unitLabel, normalize } from '../src/engine/segment.ts';

const bn = SCRIPTS.bn;
const hi = SCRIPTS.hi;
const u = (w: string, s = bn) => unitsOfWord(normalize(w), s).sort();

describe('Bangla words', () => {
  it('plain letters', () => expect(u('কলম')).toEqual(['C:ক', 'C:ম', 'C:ল'].sort()));
  it('vowel and vowel sign', () => expect(u('আমি')).toEqual(['C:ম', 'K:ি', 'V:আ'].sort()));
  it('a joined letter needs its letters too', () => expect(u('অন্তত')).toEqual(['C:ত', 'C:ন', 'J:ন্ত', 'V:অ'].sort()));
  it('ra sign', () => expect(u('প্রতি')).toEqual(['C:ত', 'C:প', 'C:র', 'K:ি', 'P:ra'].sort()));
  it('reph', () => expect(u('কার্য')).toEqual(['C:ক', 'C:য', 'C:র', 'K:া', 'P:reph'].sort()));
  it('ya sign', () => expect(u('ব্যাঙ')).toEqual(['C:ঙ', 'C:ব', 'C:য', 'K:া', 'P:ya'].sort()));
  it('ksha is a joined letter', () => expect(u('ক্ষমা')).toContain('J:ক্ষ'));
  it('three-letter cluster with ra sign', () => expect(u('স্ত্রী')).toEqual(['C:ত', 'C:র', 'C:স', 'J:স্ত', 'K:ী', 'P:ra'].sort()));
  it('nukta letters are one letter', () => expect(u('বাড়ি')).toEqual(['C:ব', 'C:ড়'.normalize('NFC'), 'K:া', 'K:ি'].sort()));
  it('khanda ta is a letter', () => expect(u('হঠাৎ')).toEqual(['C:হ', 'C:ঠ', 'C:ৎ', 'K:া'].sort()));
  it('chandrabindu is a mark', () => expect(u('চাঁদ')).toEqual(['C:চ', 'C:দ', 'K:া', 'M:ঁ'].sort()));
  it('aksharas cover the word in order', () => {
    const w = normalize('সন্ধ্যাবেলা');
    const a = segmentWord(w, bn);
    expect(a.map((x) => w.slice(x.start, x.end)).join('')).toBe(w);
    for (let i = 1; i < a.length; i++) expect(a[i].start).toBe(a[i - 1].end);
  });
});

describe('Hindi words', () => {
  it('kya is a joined letter in Hindi', () => expect(u('क्या', hi)).toEqual(['C:क', 'C:य', 'J:क्य', 'K:ा'].sort()));
  it('ra sign', () => expect(u('प्रेम', hi)).toEqual(['C:प', 'C:म', 'C:र', 'K:े', 'P:ra'].sort()));
  it('reph', () => expect(u('धर्म', hi)).toEqual(['C:ध', 'C:म', 'C:र', 'P:reph'].sort()));
  it('anusvara is a mark', () => expect(u('हिंदी', hi)).toEqual(['C:द', 'C:ह', 'K:ि', 'K:ी', 'M:ं'].sort()));
  it('nukta letter', () => expect(u('पढ़ना', hi)).toContain('C:' + 'ढ़'.normalize('NFC')));
  it('cluster plus ra sign', () => expect(u('राष्ट्र', hi)).toEqual(['C:ट', 'C:र', 'C:ष', 'J:ष्ट', 'K:ा', 'P:ra'].sort()));
});

describe('tokenize', () => {
  it('keeps every character and finds the words', () => {
    const t = 'আমি বাড়ি যাব। ok 12';
    const segs = tokenize(normalize(t), bn);
    expect(segs.map((s) => s.text).join('')).toBe(normalize(t));
    expect(segs.filter((s) => s.word).map((s) => s.text)).toEqual(['আমি', normalize('বাড়ি'), 'যাব']);
  });
  it('the danda is punctuation in both scripts', () => {
    expect(tokenize('मैं घर गया।', hi).filter((s) => s.word).map((s) => s.text)).toEqual(['मैं', 'घर', 'गया']);
  });
  it('detects the script', () => {
    expect(detectLang('আমার বাড়ি')).toBe('bn');
    expect(detectLang('मेरा घर')).toBe('hi');
    expect(detectLang('The cat sat on the mat.')).toBe('en');
    expect(detectLang('El gato duerme en la casa.')).toBe('es');
    expect(detectLang('12 34')).toBe(null);
  });
});

describe('labels', () => {
  it('shows vowel signs on a carrier letter', () => {
    expect(unitLabel('K:া', bn)).toBe('কা');
    expect(unitLabel('P:ra', hi)).toBe('क्र');
    expect(unitLabel('J:ন্ত', bn)).toBe('ন্ত');
  });
});

describe('random input never breaks the splitter', () => {
  it('10,000 random strings in each script', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (const s of [bn, hi]) {
      for (let k = 0; k < 10000; k++) {
        let w = '';
        const len = 1 + Math.floor(rnd() * 10);
        for (let i = 0; i < len; i++) w += String.fromCodePoint(s.base + Math.floor(rnd() * 0x80));
        w = normalize(w);
        const a = segmentWord(w, s);
        let pos = a.length ? a[0].start : 0;
        for (const x of a) {
          expect(x.start).toBeGreaterThanOrEqual(pos);
          expect(x.end).toBeGreaterThan(x.start);
          pos = x.end;
        }
        expect(pos).toBeLessThanOrEqual(w.length);
      }
    }
  });
});
