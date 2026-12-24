// What each supported script looks like in Unicode.
// Indic blocks share one layout, so one table builder serves both scripts.

export type Lang = 'bn' | 'hi' | 'mr';
export const LANGS: Lang[] = ['bn', 'hi', 'mr'];
/** Languages that share a script. */
export const scriptOf = (l: Lang): 'beng' | 'deva' => (l === 'bn' ? 'beng' : 'deva');

export interface ScriptInfo {
  lang: Lang;
  language: string; // English name of the language
  nativeName: string; // the language's own name
  base: number; // first code point of the Unicode block
  virama: string;
  nukta: string;
  ra: string;
  ya: string;
  consonants: Set<number>;
  vowels: Set<number>;
  signs: Set<number>;
  marks: Set<number>;
  hasYaPhala: boolean; // Bangla writes consonant + ya as a separate sign
  carrier: string; // consonant used to show a vowel sign on its own
  words: {
    vowel: string;
    letter: string;
    sign: string;
    mark: string;
    joined: string;
  };
}

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

function build(lang: Lang): ScriptInfo {
  const deva = lang !== 'bn';
  const base = deva ? 0x0900 : 0x0980;
  const consonants = new Set(range(base + 0x15, base + 0x39));
  const vowels = new Set([...range(base + 0x04, base + 0x14), base + 0x60, base + 0x61]);
  const signs = new Set([
    ...range(base + 0x3e, base + 0x4c),
    base + 0x4e,
    base + 0x4f,
    base + 0x55,
    base + 0x56,
    base + 0x57,
    base + 0x62,
    base + 0x63,
  ]);
  const marks = new Set([base + 0x00, base + 0x01, base + 0x02, base + 0x03]);
  if (deva) {
    // Precomposed nukta letters (they also arrive as letter + nukta), and Marathi's candra a.
    for (const c of range(0x0958, 0x095f)) consonants.add(c);
    vowels.add(0x0972);
  } else {
    // Bangla: ড়, ঢ়, য় and khanda ta (ৎ). Remove unassigned slots.
    for (const c of [0x09dc, 0x09dd, 0x09df, 0x09ce]) consonants.add(c);
    for (const c of [0x09a9, 0x09b1, 0x09b3, 0x09b4, 0x09b5]) consonants.delete(c);
    for (const c of [0x098d, 0x098e, 0x0991, 0x0992]) vowels.delete(c);
    for (const c of [0x09c5, 0x09c6, 0x09c9, 0x09ca]) signs.delete(c);
    for (const c of [0x09ce, 0x09cf, 0x09d5, 0x09d6, 0x0980]) signs.delete(c);
    marks.delete(0x0980);
  }
  // A Unicode code point that is a consonant can never also be a sign.
  for (const c of consonants) signs.delete(c);
  return {
    lang,
    language: { bn: 'Bangla', hi: 'Hindi', mr: 'Marathi' }[lang],
    nativeName: { bn: 'বাংলা', hi: 'हिन्दी', mr: 'मराठी' }[lang],
    base,
    virama: String.fromCodePoint(base + 0x4d),
    nukta: String.fromCodePoint(base + 0x3c),
    ra: String.fromCodePoint(base + 0x30),
    ya: String.fromCodePoint(base + 0x2f),
    consonants,
    vowels,
    signs,
    marks,
    hasYaPhala: lang === 'bn',
    carrier: deva ? 'क' : 'ক',
    words: {
      bn: { vowel: 'স্বরবর্ণ', letter: 'ব্যঞ্জনবর্ণ', sign: 'কার', mark: 'চিহ্ন', joined: 'যুক্তবর্ণ' },
      hi: { vowel: 'स्वर', letter: 'व्यंजन', sign: 'मात्रा', mark: 'चिह्न', joined: 'संयुक्त अक्षर' },
      mr: { vowel: 'स्वर', letter: 'व्यंजन', sign: 'स्वरचिन्ह', mark: 'चिन्ह', joined: 'जोडाक्षर' },
    }[lang],
  };
}

export const SCRIPTS: Record<Lang, ScriptInfo> = { bn: build('bn'), hi: build('hi'), mr: build('mr') };

/** Characters that belong inside a word of this script. */
export function isWordChar(ch: string, s: ScriptInfo): boolean {
  const o = ch.codePointAt(0)!;
  return (
    s.consonants.has(o) ||
    s.vowels.has(o) ||
    s.signs.has(o) ||
    s.marks.has(o) ||
    ch === s.virama ||
    ch === s.nukta ||
    ch === '\u200c' ||
    ch === '\u200d'
  );
}

/** Which supported script a text is mostly written in, or null. Devanagari is reported as 'hi'. */
export function detectLang(text: string): Lang | null {
  let bn = 0;
  let hi = 0;
  for (const ch of text) {
    const o = ch.codePointAt(0)!;
    if (o >= 0x0980 && o <= 0x09ff) bn++;
    else if (o >= 0x0900 && o <= 0x097f && o !== 0x0964 && o !== 0x0965) hi++;
  }
  if (bn === 0 && hi === 0) return null;
  return bn >= hi ? 'bn' : 'hi';
}
