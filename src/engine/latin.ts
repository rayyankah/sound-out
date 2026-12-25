// English and Spanish: which letters in a word make which sound.
// Spanish spelling is regular, so rules are enough. English isn't, so every English word is looked up in
// a list made beforehand from the CMU Pronouncing Dictionary (scripts/align-english.ts). A word that isn't
// in the list, usually a name, is split by the most common spelling rules and marked as a guess.
import type { Akshara } from './segment.ts';

/** The example word a sign is named after, where the sign itself doesn't carry one. */
const EXAMPLE: Record<string, string> = {
  'D:sh': 'ship', 'D:ch': 'chip', 'D:th': 'this', 'D:ng': 'ring', 'D:ck': 'duck', 'D:qu': 'queen', 'D:wh': 'when', 'D:ph': 'phone', 'D:tch': 'catch', 'D:dge': 'bridge', 'D:kn': 'knee', 'D:wr': 'write', 'D:mb': 'thumb', 'D:le': 'little',
  'W:ai': 'rain', 'W:ay': 'day', 'W:ee': 'see', 'W:ea': 'eat', 'W:igh': 'night', 'W:oa': 'boat', 'W:oo': 'moon', 'W:ar': 'car', 'W:or': 'fork', 'W:ur': 'turn', 'W:ir': 'bird', 'W:er': 'sister', 'W:ow': 'cow', 'W:ou': 'out', 'W:oi': 'coin', 'W:oy': 'boy',
  'W:ear': 'hear', 'W:air': 'hair', 'W:ure': 'sure', 'W:are': 'care', 'W:eer': 'deer', 'W:ore': 'more', 'W:oar': 'board', 'W:aw': 'saw', 'W:au': 'August', 'W:ue': 'blue', 'W:ew': 'new', 'W:oe': 'toe', 'W:ie': 'pie',
  'W:a_e': 'cake', 'W:e_e': 'these', 'W:i_e': 'time', 'W:o_e': 'home', 'W:u_e': 'cube', 'W:y_e': 'type',
  'E:ch': 'noche', 'E:ll': 'lluvia', 'E:rr': 'perro', 'E:qu': 'queso', 'E:gu': 'guitarra', 'E:gü': 'pingüino',
};
const SILENT = new Set(['S:e=have', 'S:h=hour', 'S:l=half', 'S:t=castle', 'S:w=answer', 'S:b=doubt', 'S:k=knee', 'S:p=receipt', 'S:s=island', 'S:d=Wednesday', 'S:g=gnat', 'S:n=autumn', 'S:c=muscle', 'S:u=guard', 'S:gh=night', 'S:r=February', 'S:a=basically', 'S:i=business', 'S:o=chocolate', 'S:ue=tongue', 'S:h=hola']);

export function latinExample(u: string): string {
  return u[0] === 'S' ? u.slice(u.indexOf('=') + 1) : EXAMPLE[u] || '';
}
export const isSilent = (u: string) => SILENT.has(u);
export const latinLabel = (u: string) => (u[0] === 'S' ? u.slice(2, u.indexOf('=')) : u.slice(2));

// ---- English ----

const words = new Map<string, Akshara[]>();

/**
 * Load the prepared word list. Each word is written as its letters, where a plain letter stands for its own
 * first sound and "(2k)" means "the next 2 letters are sign number k".
 */
export function loadEnglish(raw: { units: string[]; words: Record<string, string> }): void {
  words.clear();
  for (const [w, code] of Object.entries(raw.words)) {
    const out: Akshara[] = [];
    let at = 0;
    for (const m of code.matchAll(/\((\d)([0-9a-z]+)\)|([a-z])|(')/g)) {
      const len = m[1] ? Number(m[1]) : 1;
      if (!m[4]) out.push({ start: at, end: at + len, units: [m[1] ? raw.units[parseInt(m[2], 36)] : 'L:' + m[3]] });
      at += len;
    }
    words.set(w, out);
  }
}
export const englishKnows = (w: string) => words.has(w);

const TEAMS = ['tch', 'dge', 'igh', 'ear', 'air', 'sh', 'ch', 'th', 'ng', 'ck', 'qu', 'ph', 'wh', 'ai', 'ay', 'ee', 'ea', 'oa', 'oo', 'ar', 'or', 'ur', 'ir', 'er', 'ow', 'ou', 'oi', 'oy', 'aw', 'au', 'ew'];
const CONSONANT_TEAMS = new Set(['tch', 'dge', 'sh', 'ch', 'th', 'ng', 'ck', 'qu', 'ph', 'wh']);

/** For names and words that aren't in the list. */
function guessEnglish(w: string): Akshara[] {
  const out: Akshara[] = [];
  let i = 0;
  while (i < w.length) {
    const ch = w[i];
    if (!/[a-z]/.test(ch)) {
      // An accented letter in an English text (é, ü) is read as the letter under it.
      const plain = ch.normalize('NFD')[0];
      if (/[a-z]/.test(plain)) out.push({ start: i, end: i + 1, units: ['L:' + plain] });
      i++;
      continue;
    }
    const team = TEAMS.find((t) => w.startsWith(t, i));
    if (team) {
      out.push({ start: i, end: i + team.length, units: [(CONSONANT_TEAMS.has(team) ? 'D:' : 'W:') + team] });
      i += team.length;
    } else if (w[i + 1] === ch) {
      out.push({ start: i, end: i + 2, units: ['L:' + ch] });
      i += 2;
    } else {
      out.push({ start: i, end: i + 1, units: [ch === 'y' && i === w.length - 1 && i > 1 ? 'S:y=happy' : 'L:' + ch] });
      i++;
    }
  }
  return out;
}

export function segmentEnglish(word: string): Akshara[] {
  const w = word.toLowerCase().replace(/’/g, "'");
  const hit = words.get(w);
  if (hit) return hit;
  // "Rafi's" is Rafi and an s.
  const m = w.match(/^(.+)'s$/);
  if (m) return [...segmentEnglish(m[1]), { start: w.length - 1, end: w.length, units: ['L:s'] }];
  return guessEnglish(w);
}

// ---- Spanish ----

const PLAIN: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };

export function segmentSpanish(word: string): Akshara[] {
  const w = word.toLowerCase();
  const out: Akshara[] = [];
  const put = (n: number, ...units: string[]) => {
    out.push({ start: i, end: i + n, units });
    i += n;
  };
  const soft = (c: string | undefined) => c !== undefined && 'eiéí'.includes(c);
  let i = 0;
  while (i < w.length) {
    const c = w[i];
    const d = w[i + 1];
    if ((c === 'c' && d === 'h') || (c === 'l' && d === 'l') || (c === 'r' && d === 'r')) put(2, 'E:' + c + d);
    else if (c === 'q' && d === 'u') put(2, 'E:qu');
    else if (c === 'g' && (d === 'u' || d === 'ü') && soft(w[i + 2])) put(2, 'E:g' + d);
    else if (/^([pbcgf][lr]|[td]r)/.test(w.slice(i, i + 2))) put(2, 'L:' + c, 'L:' + d, 'B:' + c + d);
    else if ((c === 'c' || c === 'g') && soft(d)) put(1, c === 'c' ? 'S:c=cena' : 'S:g=gente');
    else if (c === 'r' && (i === 0 || 'nls'.includes(w[i - 1]))) put(1, 'S:r=rosa');
    else if (c === 'h') put(1, 'S:h=hola');
    else if (c === 'y' && (d === undefined || w.length === 1)) put(1, 'S:y=muy');
    else if (PLAIN[c]) put(1, 'L:' + PLAIN[c]);
    else if (/[a-zñü]/.test(c)) put(1, 'L:' + (c === 'ü' ? 'u' : c));
    else i++;
  }
  return out;
}

// ---- What a child has usually been taught by when ----

const L = (s: string) => [...s].map((x) => 'L:' + x);

/** English stages follow Letters and Sounds (Department for Education and Skills, England, 2007). */
export const ENGLISH_STAGES = {
  // Phase 2
  start: { units: [...L('satpinmdgockeurhbfl'), 'D:ck'], sight: 'the to i no go into of put as is his' },
  // Phases 2 to 4: the end of the first school year
  class1: {
    units: [...L('abcdefghijklmnopqrstuvwxyz'), ...['ck', 'ch', 'sh', 'th', 'ng', 'qu'].map((x) => 'D:' + x), ...['ai', 'ee', 'igh', 'oa', 'oo', 'ar', 'or', 'ur', 'ow', 'oi', 'ear', 'air', 'ure', 'er'].map((x) => 'W:' + x)],
    sight: 'the to i no go into of put as is his from he she we me be was my you her they all are said so have like some come were there little one do when out what',
  },
  // Phase 5: the end of the second school year
  class2: {
    units: [
      ...['wh', 'ph', 'tch', 'dge', 'kn', 'wr', 'mb', 'le'].map((x) => 'D:' + x),
      ...['ay', 'ou', 'ie', 'ea', 'oy', 'ir', 'ue', 'aw', 'ew', 'oe', 'au', 'a_e', 'e_e', 'i_e', 'o_e', 'u_e', 'are', 'eer', 'ore'].map((x) => 'W:' + x),
      ...['i=find', 'o=go', 'e=me', 'a=baby', 'u=music', 'c=city', 'g=giant', 'u=put', 'ow=snow', 'ie=field', 'ea=head', 'a=want', 'a=ball', 'y=fly', 'y=gym', 'y=happy', 'ch=school', 'ch=machine', 'ou=you', 'oul=could', 'ed=jumped', 'e=have', 'gn=sign', 'st=listen', 'ere=here', 'ere=there', 'ear=bear', 'ey=key', 'our=four', 'al=walk'].map((x) => 'S:' + x),
    ],
    sight: 'oh their people mr mrs looked called asked could water where who again thought through work mouse many laughed because different any eyes friends once please',
  },
} as const;

/** Spanish: first the vowels and a few consonants, then every letter, then the blends (pr, bl, tr). */
export const SPANISH_STAGES = {
  start: L('aeioumpsltnd'),
  class1: [...L('abcdefgijklmnñopqrstuvwxyz'), 'E:ch', 'E:ll', 'E:rr', 'E:qu', 'E:gu', 'E:gü', 'S:c=cena', 'S:g=gente', 'S:r=rosa', 'S:h=hola', 'S:y=muy'],
  class2: ['pr', 'pl', 'br', 'bl', 'cr', 'cl', 'gr', 'gl', 'fr', 'fl', 'tr', 'dr'].map((x) => 'B:' + x),
} as const;
