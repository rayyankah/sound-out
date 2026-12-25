// Split a word into aksharas (written syllables) and list what a child must
// know to sound each one out: letters, vowel signs, marks, the ra and ya signs,
// and every other consonant cluster as one joined letter.
import { type ScriptInfo, isWordChar } from './scripts.ts';
import { isSilent, latinExample, latinLabel, segmentEnglish, segmentSpanish } from './latin.ts';

export type UnitKind = 'vowel' | 'letter' | 'sign' | 'mark' | 'phala' | 'joined' | 'halant' | 'pair' | 'team' | 'other' | 'blend';

export interface Akshara {
  start: number; // index into the word string (UTF-16)
  end: number;
  units: string[];
}

export interface Segment {
  text: string;
  word: boolean;
}

const ZW = new Set(['\u200c', '\u200d']);

export function unitKind(u: string): UnitKind {
  switch (u[0]) {
    case 'V':
      return 'vowel';
    case 'C':
    case 'L':
      return 'letter';
    case 'D': // English: sh, ck
    case 'E': // Spanish: ch, ll
      return 'pair';
    case 'W':
      return 'team';
    case 'S':
      return 'other';
    case 'B':
      return 'blend';
    case 'K':
      return 'sign';
    case 'M':
      return 'mark';
    case 'P':
      return 'phala';
    case 'J':
      return 'joined';
    default:
      return 'halant';
  }
}

export function normalize(text: string): string {
  return text.normalize('NFC');
}

function isCons(ch: string | undefined, s: ScriptInfo): boolean {
  return ch !== undefined && s.consonants.has(ch.codePointAt(0)!);
}

export function segmentWord(word: string, s: ScriptInfo): Akshara[] {
  if (s.latin) return s.lang === 'en' ? segmentEnglish(word) : segmentSpanish(word);
  const w = word;
  const n = w.length;
  const out: Akshara[] = [];
  let i = 0;
  const skipZw = (j: number): number => {
    while (j < n && ZW.has(w[j])) j++;
    return j;
  };
  while (i < n) {
    const start = i;
    const ch = w[i];
    const o = ch.codePointAt(0)!;
    const units: string[] = [];
    if (s.vowels.has(o)) {
      units.push('V:' + ch);
      i++;
    } else if (s.consonants.has(o)) {
      const cl: string[] = [];
      let c = ch;
      i++;
      if (w[i] === s.nukta) {
        c += s.nukta;
        i++;
      }
      cl.push(c);
      for (;;) {
        let j = skipZw(i);
        if (w[j] !== s.virama) break;
        j = skipZw(j + 1);
        if (!isCons(w[j], s)) break;
        let d = w[j];
        j++;
        if (w[j] === s.nukta) {
          d += s.nukta;
          j++;
        }
        cl.push(d);
        i = j;
      }
      i = skipZw(i);
      if (w[i] === s.virama) {
        units.push('H:' + s.virama);
        i = skipZw(i + 1);
      }
      for (const x of cl) units.push('C:' + x);
      if (cl.length > 1) {
        let rest = cl.slice();
        if (rest[0] === s.ra) {
          units.push('P:reph');
          rest = rest.slice(1);
        }
        if (rest.length > 1 && rest[rest.length - 1] === s.ra) {
          units.push('P:ra');
          rest = rest.slice(0, -1);
        }
        if (s.hasYaPhala && rest.length > 1 && rest[rest.length - 1] === s.ya) {
          units.push('P:ya');
          rest = rest.slice(0, -1);
        }
        if (rest.length > 1) units.push('J:' + rest.join(s.virama));
      }
    } else if (s.signs.has(o) || s.marks.has(o) || ch === s.virama || ch === s.nukta || ZW.has(ch)) {
      // A sign or mark with nothing before it in this word: attach to the last akshara.
      if (s.signs.has(o)) units.push('K:' + ch);
      if (s.marks.has(o)) units.push('M:' + ch);
      i++;
      if (out.length && !s.signs.has(o)) {
        const last = out[out.length - 1];
        last.end = i;
        last.units.push(...units);
        continue;
      }
    } else {
      i++;
      continue;
    }
    // Vowel signs and marks that belong to this akshara.
    for (;;) {
      const j = skipZw(i);
      const d = w[j];
      if (d === undefined) break;
      const od = d.codePointAt(0)!;
      if (s.signs.has(od)) {
        units.push('K:' + d);
        i = j + 1;
      } else if (s.marks.has(od)) {
        units.push('M:' + d);
        i = j + 1;
      } else if (d === s.nukta) {
        i = j + 1;
      } else break;
    }
    out.push({ start, end: i, units });
  }
  return out;
}

/** Every unit a word needs, without repeats, in reading order. */
export function unitsOfWord(word: string, s: ScriptInfo): string[] {
  const seen = new Set<string>();
  for (const a of segmentWord(word, s)) for (const u of a.units) seen.add(u);
  return [...seen];
}

/** Split text into words of this script and everything else, keeping every character. */
export function tokenize(text: string, s: ScriptInfo): Segment[] {
  const out: Segment[] = [];
  if (s.latin) {
    let at = 0;
    for (const m of text.matchAll(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g)) {
      if (m.index > at) out.push({ text: text.slice(at, m.index), word: false });
      out.push({ text: m[0], word: true });
      at = m.index + m[0].length;
    }
    if (at < text.length) out.push({ text: text.slice(at), word: false });
    return out;
  }
  let buf = '';
  let inWord = false;
  const flush = () => {
    if (!buf) return;
    const hasLetter = [...buf].some((c) => {
      const o = c.codePointAt(0)!;
      return s.consonants.has(o) || s.vowels.has(o);
    });
    if (inWord && hasLetter) out.push({ text: buf, word: true });
    else if (out.length && !out[out.length - 1].word) out[out.length - 1].text += buf;
    else out.push({ text: buf, word: false });
    buf = '';
  };
  for (const ch of text) {
    const w = isWordChar(ch, s);
    if (w !== inWord) {
      flush();
      inWord = w;
    }
    buf += ch;
  }
  flush();
  return out;
}

/** How a unit is written on its own, for a chip or a card. */
export function unitLabel(u: string, s: ScriptInfo): string {
  if (s.latin) return latinLabel(u);
  const body = u.slice(2);
  switch (u[0]) {
    case 'K':
      return s.carrier + body;
    case 'M':
      return s.carrier + body;
    case 'H':
      return s.carrier + s.virama;
    case 'P':
      if (body === 'reph') return s.ra + s.virama + s.carrier;
      if (body === 'ra') return s.carrier + s.virama + s.ra;
      return s.carrier + s.virama + s.ya;
    default:
      return body;
  }
}

/** A short English name for a unit. */
export function unitName(u: string, s: ScriptInfo): string {
  const k = unitKind(u);
  if (s.latin) {
    const eg = latinExample(u);
    if (k === 'letter') return 'letter';
    if (k === 'blend') return 'blend';
    if (isSilent(u)) return `silent, as in ${eg}`;
    return `as in ${eg}`;
  }
  if (k === 'phala') {
    const b = u.slice(2);
    if (b === 'reph') return s.lang === 'bn' ? 'reph (রেফ)' : 'reph (रेफ)';
    if (b === 'ra') return s.lang === 'bn' ? 'ra sign (র-ফলা)' : 'ra sign (्र)';
    return 'ya sign (য-ফলা)';
  }
  if (k === 'vowel') return 'vowel';
  if (k === 'letter') return 'letter';
  if (k === 'sign') return 'vowel sign';
  if (k === 'mark') return 'mark';
  if (k === 'joined') return 'joined letter';
  return 'silent-vowel mark';
}

/** The parts a joined letter is built from, for the practice card. */
export function joinedParts(u: string, s: ScriptInfo): string[] {
  if (u[0] !== 'J') return [];
  return u.slice(2).split(s.virama);
}
