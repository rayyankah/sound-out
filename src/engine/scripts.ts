// The five languages, and what each script looks like in Unicode.
// The Indic blocks share one layout, so one table builder serves Bangla, Hindi and Marathi.

export type Lang = 'en' | 'es' | 'hi' | 'bn' | 'mr';
export const LANGS: Lang[] = ['en', 'es', 'hi', 'bn', 'mr'];
export type IndicLang = 'hi' | 'bn' | 'mr';
/** Languages that share a script. */
export const scriptOf = (l: Lang): 'latin' | 'beng' | 'deva' => (l === 'en' || l === 'es' ? 'latin' : l === 'bn' ? 'beng' : 'deva');

export interface ScriptInfo {
  lang: Lang;
  latin: boolean; // English and Spanish: letters and spellings. Otherwise aksharas
  term: [string, string]; // what one thing a child learns is called, one and many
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

function latin(lang: 'en' | 'es'): ScriptInfo {
  const none = new Set<number>();
  return {
    lang,
    latin: true,
    term: ['sound', 'sounds'],
    language: { en: 'English', es: 'Spanish' }[lang],
    nativeName: { en: 'English', es: 'Español' }[lang],
    base: 0,
    virama: '',
    nukta: '',
    ra: '',
    ya: '',
    consonants: none,
    vowels: none,
    signs: none,
    marks: none,
    hasYaPhala: false,
    carrier: '',
    words: { vowel: '', letter: '', sign: '', mark: '', joined: '' },
  };
}

function build(lang: IndicLang): ScriptInfo {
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
    latin: false,
    term: ['sign', 'signs'],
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

export const SCRIPTS: Record<Lang, ScriptInfo> = { en: latin('en'), es: latin('es'), hi: build('hi'), bn: build('bn'), mr: build('mr') };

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

/** Which of the five languages a text is mostly written in, or null. Devanagari is reported as 'hi'. */
export function detectLang(text: string): Lang | null {
  const n = { bn: 0, hi: 0, latin: 0 };
  for (const ch of text) {
    const o = ch.codePointAt(0)!;
    if (o >= 0x0980 && o <= 0x09ff) n.bn++;
    else if (o >= 0x0900 && o <= 0x097f && o !== 0x0964 && o !== 0x0965) n.hi++;
    else if (/[A-Za-zÀ-ÿ]/.test(ch)) n.latin++;
  }
  if (!n.bn && !n.hi && !n.latin) return null;
  if (n.bn > n.hi && n.bn >= n.latin) return 'bn';
  if (n.hi >= n.latin && n.hi) return 'hi';
  // English or Spanish: count small words that only one of them has.
  const count = (re: RegExp) => (text.toLowerCase().match(re) || []).length;
  const es = count(/[ñ¿¡áéíóú]/g) + count(/(?<![a-zà-ÿ])(el|la|los|las|un|una|de|que|en|y|es|con|por|su|del|al|mi)(?![a-zà-ÿ])/g);
  const en = count(/(?<![a-zà-ÿ])(the|and|of|to|is|are|was|he|she|it|you|my|i|in|on|with|they|a)(?![a-zà-ÿ])/g);
  return es > en ? 'es' : 'en';
}
