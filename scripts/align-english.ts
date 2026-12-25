// Match the letters of an English word to its sounds.
// The sounds come from the CMU Pronouncing Dictionary. The spelling patterns below are the ones phonics
// programmes teach (Letters and Sounds, DfES 2007, plus the rarer ones that children's books need).
// Each word gets the cheapest way to use every letter once and to say every sound once, in order.

/** One spelling pattern: letters, the sounds it can make, the sign a child learns, and how unusual it is. */
interface Rule {
  g: string;
  p: string[]; // each option is a list of sounds joined by spaces; '' means silent
  u: string | null; // null: nothing new to learn
  c: number;
  when?: (w: string, i: number) => boolean; // looked up at the position where the pattern starts
}

const R: Rule[] = [];
const add = (g: string, p: string, u: string | null, c = 1, when?: Rule['when']) => R.push({ g, p: p.split('|'), u, c, when });
const after = (re: RegExp) => (w: string, i: number) => re.test(w.slice(0, i));
const before = (g: string, re: RegExp) => (w: string, i: number) => re.test(w.slice(i + g.length));

// Letters with the sound a child learns first. An unstressed vowel ('@') counts as the letter's own sound,
// because a child who says "chil-dren" slowly gets to the word.
const LETTERS: Record<string, string> = {
  a: 'AE|@|IH0', b: 'B', c: 'K', d: 'D', e: 'EH|@|IH0', f: 'F', g: 'G', h: 'HH', i: 'IH|IH0|@', j: 'JH', k: 'K', l: 'L|@ L', m: 'M|@ M',
  n: 'N|@ N', o: 'AA|AO|@', p: 'P', q: 'K', r: 'R', s: 'S|Z', t: 'T', u: 'AH|@', v: 'V', w: 'W', x: 'K S|G Z', y: 'Y', z: 'Z',
};
for (const [g, p] of Object.entries(LETTERS)) add(g, p, 'L:' + g);
for (const g of 'bdfgklmnprstvz') add(g + g, LETTERS[g], 'L:' + g, 1.1);
add('cc', 'K', 'L:c', 1.1);
add('n', 'NG', 'L:n', 1, before('n', /^[kcgxq]/));
add('r', 'ER|@ R', 'L:r', 1.6);
add('z', 'S', 'L:z', 1.6);

// Two letters, one sound: consonants
add('sh', 'SH', 'D:sh'); add('ch', 'CH', 'D:ch'); add('th', 'TH|DH', 'D:th'); add('ng', 'NG', 'D:ng'); add('ck', 'K', 'D:ck'); add('qu', 'K W', 'D:qu');
add('wh', 'W|HH W', 'D:wh'); add('ph', 'F', 'D:ph'); add('tch', 'CH', 'D:tch'); add('dge', 'JH', 'D:dge'); add('dg', 'JH', 'D:dge', 1.2); add('kn', 'N', 'D:kn'); add('wr', 'R', 'D:wr');
add('mb', 'M', 'D:mb', 1.2, before('mb', /^(s|ing|ed|er|ers)?$/)); add('le', '@ L', 'D:le', 1, before('le', /^[sd]?$/));

// Vowel teams
for (const [g, p, u] of [
  ['ai', 'EY', 'W:ai'], ['ay', 'EY', 'W:ay'], ['ee', 'IY', 'W:ee'], ['ea', 'IY', 'W:ea'], ['igh', 'AY', 'W:igh'], ['oa', 'OW', 'W:oa'], ['oo', 'UW|UH', 'W:oo'], ['ar', 'AA R', 'W:ar'],
  ['or', 'AO R', 'W:or'], ['ur', 'ER', 'W:ur'], ['ir', 'ER', 'W:ir'], ['er', 'ER', 'W:er'], ['ow', 'AW', 'W:ow'], ['ou', 'AW', 'W:ou'], ['oi', 'OY', 'W:oi'], ['oy', 'OY', 'W:oy'], ['ear', 'IH R|IY R', 'W:ear'],
  ['air', 'EH R', 'W:air'], ['ure', 'Y UH R|UH R|Y ER', 'W:ure'], ['are', 'EH R', 'W:are'], ['eer', 'IH R|IY R', 'W:eer'], ['ore', 'AO R', 'W:ore'], ['oar', 'AO R', 'W:oar'], ['aw', 'AO|AA', 'W:aw'], ['au', 'AO|AA', 'W:au'],
  ['ue', 'UW|Y UW', 'W:ue'], ['ew', 'UW|Y UW', 'W:ew'], ['oe', 'OW', 'W:oe'], ['ie', 'AY', 'W:ie'],
] as const) add(g, p, u, 1.1);
add('err', 'ER', 'W:er', 1.2); add('urr', 'ER', 'W:ur', 1.2); add('irr', 'ER', 'W:ir', 1.2); add('arr', 'AA R', 'W:ar', 1.3); add('aur', 'AO R', 'W:au', 1.3); add('awe', 'AO', 'W:aw', 1.3);

// A letter or a team with another sound. The key after '=' is a word a child is likely to know.
const S = (g: string, p: string, key: string, c = 1.6, when?: Rule['when']) => add(g, p, `S:${g}=${key}`, c, when);
S('a', 'EY', 'baby'); S('e', 'IY', 'me'); S('i', 'AY', 'find'); S('o', 'OW', 'go'); S('u', 'Y UW|UW|Y @|Y UH|UH R', 'music'); S('y', 'AY', 'fly'); S('y', 'IY', 'happy', 1.4); S('y', 'IH|IH0', 'gym', 2);
S('a', 'AA|AO|AH', 'want', 1.7, after(/(w|qu|wh)$/)); S('a', 'AO', 'ball', 1.6, before('a', /^l/)); S('a', 'AA|AO|AH', 'father', 2, (w, i) => !/(w|qu|wh)$/.test(w.slice(0, i))); S('a', 'EH', 'any', 2.4);
add('a', 'EH', 'L:a', 1.4, before('a', /^rr/)); add('a', 'EH', 'W:are', 2, before('a', /^r[^r]/));
S('o', 'AH', 'mother', 1.8); S('o', 'UW', 'do', 1.9); S('o', 'UH', 'woman', 2.4); S('o', 'IH', 'women', 3); S('o', 'W AH', 'one', 3); S('u', 'UH', 'put', 1.8); S('u', 'IH|IH0', 'busy', 3); S('u', 'EH', 'bury', 3); S('u', 'W', 'penguin', 2.6);
S('i', 'IY', 'ski', 2); S('i', 'Y', 'onion', 2.4); S('e', 'IH', 'pretty', 2.6); S('e', 'EY', 'cafe', 3); S('e', 'AA', 'encore', 4);
S('c', 'S', 'city', 1.4, before('c', /^[eiy]/)); S('g', 'JH', 'giant', 1.5, before('g', /^[eiy]/)); S('g', 'ZH', 'garage', 3);
S('ch', 'K', 'school', 1.8); S('ch', 'SH', 'machine', 2.2); S('gh', 'G', 'ghost', 2); S('gn', 'N', 'sign', 2.2); S('gu', 'G', 'guess', 1.8, before('gu', /^[eiy]/)); S('gh', 'F', 'laugh', 2); S('wh', 'HH', 'who', 1.8); S('sc', 'S', 'scissors', 2, before('sc', /^[eiy]/));
S('st', 'S', 'listen', 2.4); S('t', 'CH', 'picture', 2, before('t', /^u/)); S('ti', 'SH|CH', 'station', 1.8, before('ti', /^[aeo]/)); S('ce', 'SH', 'ocean', 2, before('ce', /^a/)); S('ci', 'SH', 'special', 2, before('ci', /^[aeo]/)); S('ss', 'SH', 'tissue', 2.2); S('ssi', 'SH', 'mission', 2, before('ssi', /^o/)); S('s', 'SH', 'sugar', 2.4);
S('s', 'ZH', 'treasure', 2); S('si', 'ZH|SH', 'television', 2, before('si', /^[ao]/)); S('d', 'JH', 'soldier', 2.6); S('di', 'JH', 'soldier', 2.6); S('x', 'Z', 'xylophone', 3); S('f', 'V', 'of', 2.4); S('th', 'T', 'Thomas', 3); S('tw', 'T', 'two', 2.4); S('z', 'ZH', 'azure', 3);
S('ed', 'D|T', 'jumped', 1.3, before('ed', /^(ly)?$/)); S('e', '', 'have', 2.2, (w, i) => i > 0 && /^([sdmr]|ly|ful|ness|less|ment|where|thing|one|body|times?)?$/.test(w.slice(i + 1)));
add('ure', 'ER', 'S:ure=picture', 1.6); S('ar', 'ER', 'dollar', 1.8); S('ar', 'AO R', 'warm', 1.6, after(/(w|qu)$/)); S('or', 'ER', 'word', 1.6); S('ear', 'EH R', 'bear', 1.6); S('ear', 'ER', 'learn', 1.6); S('ear', 'AA R', 'heart', 2);
S('ere', 'EH R', 'there', 1.6, before('ere', /^(s|fore|ver)?$/)); S('ere', 'IH R|IY R', 'here', 1.6, before('ere', /^s?$/)); S('ere', 'ER', 'were', 1.8, before('ere', /^(nt)?$/)); S('eyre', 'EH R', 'they\'re', 2); S('oure', 'UH R|AO R', 'you\'re', 2); S('eir', 'EH R', 'their', 1.8); S('are', 'AA R', 'are', 1.8); S('oor', 'AO R|UH R', 'door', 1.6); S('our', 'AO R|UH R', 'four', 1.6); S('our', 'ER', 'journey', 2); S('eir', 'IH R|IY R', 'weird', 2);
S('ier', 'IH R|IY R', 'pier', 2); S('or', 'AA R', 'sorry', 2.6); S('oir', 'W AA R', 'choir', 4);
S('ai', 'EH|@|IH0', 'said', 1.8); S('ay', 'EH', 'says', 1.8); S('ea', 'EH', 'head', 1.6); S('ea', 'EY', 'great', 1.8); S('ie', 'IY', 'field', 1.6); S('ie', 'EH', 'friend', 1.8); S('ei', 'EY', 'veil', 2); S('ei', 'IY', 'receive', 2); S('ei', 'AY', 'height', 2.2); S('eigh', 'EY', 'eight', 1.6);
S('eigh', 'AY', 'height', 2); S('ey', 'IY', 'key', 1.6); S('ey', 'EY', 'they', 1.6); S('eo', 'IY', 'people', 2.2); S('eye', 'AY', 'eye', 1.8); S('uy', 'AY', 'buy', 2); S('ye', 'AY', 'bye', 1.8); S('oo', 'AH', 'blood', 2); S('oo', 'OW', 'brooch', 3);
S('ou', 'UW|Y UW', 'you', 1.7); S('ou', 'AH|@', 'young', 1.7); S('oul', 'UH', 'could', 1.8); S('ou', 'OW', 'shoulder', 2); S('ough', 'OW', 'though', 1.8); S('ough', 'AO|AA', 'thought', 1.8); S('ough', 'UW', 'through', 1.8); S('ough', 'AW', 'bough', 2); S('augh', 'AO|AA', 'caught', 1.8);
S('ow', 'OW', 'snow', 1.4); S('au', 'AE', 'laugh', 2); S('al', 'AO|AA', 'walk', 1.8, before('al', /^k/)); S('al', 'AE|AA', 'half', 2.2, before('al', /^[fvm]/)); S('ui', 'UW', 'fruit', 1.8); S('ui', 'IH', 'build', 2); S('ew', 'OW', 'sew', 2.4); S('eau', 'OW|Y UW', 'beautiful', 2); S('eu', 'UW|Y UW', 'Europe', 2.4);
S('oe', 'AH', 'does', 2); S('oe', 'UW', 'shoe', 2); S('ue', '', 'tongue', 2.4, before('ue', /^s?$/)); S('que', 'K', 'cheque', 2); S('aigh', 'EY', 'straight', 2); S('ae', 'EY|IY', 'aeroplane', 2.6); S('igh', 'AY', 'high', 9); S('ey', 'AY', 'geyser', 4); S('eh', 'EH', 'eh', 2); S('ah', 'AA|@', 'ah', 1.8); S('oh', 'OW', 'oh', 1.8);
// Letters that say nothing
for (const [g, key] of [['h', 'hour'], ['l', 'half'], ['t', 'castle'], ['w', 'answer'], ['b', 'doubt'], ['k', 'knee'], ['p', 'receipt'], ['s', 'island'], ['d', 'Wednesday'], ['g', 'gnat'], ['n', 'autumn'], ['c', 'muscle'], ['u', 'guard'], ['gh', 'night'], ['r', 'February']] as const) S(g, '', key, 3.2);
S('a', '', 'basically', 3.4); S('i', '', 'business', 3.4); S('o', '', 'chocolate', 3.4); S('e', '', 'have', 3.4);

// The long vowel with an e at the end: cake, kite, home, cube, these, type.
const SPLIT: Record<string, string> = { a: 'EY', e: 'IY', i: 'AY', o: 'OW', u: 'UW|Y UW', y: 'AY' };
// Only when the e closes the syllable: "cake", "cakes", "lonely", not "paper" or "over".
const SPLIT_AHEAD = /^(b|c|d|dg|f|g|gu|k|l|m|n|ng|p|r|s|st|t|th|v|x|z|ch)e($|s$|d$|ly|ful|ment|less|ness|time|line|side|where|thing|one|body|way|boy|man|room|self|selves)/;

const BY_LETTER = new Map<string, Rule[]>();
for (const r of R) (BY_LETTER.get(r.g[0]) || BY_LETTER.set(r.g[0], []).get(r.g[0])!).push(r);

export interface Piece {
  start: number;
  end: number;
  unit: string | null;
}

function sounds(cmu: string): string[] {
  const raw = cmu.trim().split(/\s+/);
  const out: string[] = [];
  raw.forEach((x, k) => {
    // A weak "er" before another vowel is heard as a vowel and an r: ev-er-y, a-round.
    if (x === 'ER0' && raw[k + 1] && /\d$/.test(raw[k + 1])) out.push('@', 'R');
    else out.push(x === 'AH0' ? '@' : x === 'IH0' || x === 'IH2' ? 'IH0' : x.replace(/\d/, ''));
  });
  return out;
}
const same = (rule: string, ph: string) => rule === ph || (rule === 'IH' && ph === 'IH0');

/** The cheapest match of letters to sounds, or null when the patterns above can't explain the word. */
export function align(word: string, cmu: string): { cost: number; pieces: Piece[] } | null {
  const at: number[] = []; // position of each letter in the word as written
  const w = [...word.toLowerCase()].filter((ch, k) => /[a-z]/.test(ch) && at.push(k)).join('');
  const ph = sounds(cmu);
  const n = w.length;
  const memo = new Map<string, { cost: number; pieces: Piece[] } | null>();
  const go = (i: number, j: number, pend: string): { cost: number; pieces: Piece[] } | null => {
    if (i === n) return j === ph.length && !pend ? { cost: 0, pieces: [] } : null;
    const key = `${i}|${j}|${pend}`;
    if (memo.has(key)) return memo.get(key)!;
    let best: { cost: number; pieces: Piece[] } | null = null;
    const offer = (cost: number, piece: Piece | null, rest: { cost: number; pieces: Piece[] } | null) => {
      if (!rest) return;
      const c = cost + rest.cost;
      if (!best || c < best.cost - 1e-9) best = { cost: c, pieces: piece ? [piece, ...rest.pieces] : rest.pieces };
    };
    const eat = (g: string, p: string, unit: string | null, cost: number, nextPend: string) => {
      const ps = p ? p.split(' ') : [];
      if (!ps.every((x, k) => ph[j + k] !== undefined && same(x, ph[j + k]))) return;
      offer(cost, { start: i, end: i + g.length, unit }, go(i + g.length, j + ps.length, nextPend));
    };
    if (pend && w[i] === 'e') {
      // The e that belongs to the vowel before it.
      offer(0, { start: i, end: i + 1, unit: pend }, go(i + 1, j, ''));
      // "liked": the d says t, as in "jumped".
      if (i + 2 === n && w[i + 1] === 'd' && ph[j] === 'T' && j + 1 === ph.length)
        offer(0.1, { start: i, end: i + 1, unit: pend }, { cost: 0, pieces: [{ start: i + 1, end: n, unit: 'S:ed=jumped' }] });
    }
    const vowelStart = 'aeiou'.includes(w[i]);
    if (!pend && SPLIT[w[i]] && SPLIT_AHEAD.test(w.slice(i + 1))) for (const p of SPLIT[w[i]].split('|')) eat(w[i], p, `W:${w[i]}_e`, 1.1, `W:${w[i]}_e`);
    if (!(pend && vowelStart)) {
      for (const r of BY_LETTER.get(w[i]) || []) {
        if (!w.startsWith(r.g, i)) continue;
        if (r.when && !r.when(w, i)) continue;
        if (pend && /[aeiou]/.test(r.g)) continue;
        for (const p of r.p) eat(r.g, p, r.u, r.c, pend);
      }
    }
    memo.set(key, best);
    return best;
  };
  const r = go(0, 0, '');
  return r && { cost: r.cost, pieces: r.pieces.map((p) => ({ start: at[p.start], end: at[p.end - 1] + 1, unit: p.unit })) };
}

/** Pronunciations by word, in the dictionary's order. */
export function parseCmu(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const line of text.split('\n')) {
    const m = line.replace(/#.*$/, '').match(/^(\S+)\s+(.+)$/);
    if (!m) continue;
    const w = m[1].replace(/\(\d+\)$/, '');
    (out.get(w) || out.set(w, []).get(w)!).push(m[2].trim());
  }
  return out;
}

// Words with two pronunciations where the everyday one in a children's book is not the first choice.
const PICK: Record<string, string> = { live: 'L IH V', lives: 'L IH V Z', read: 'R IY D', wind: 'W IH N D', a: 'AH0', the: 'DH AH0', close: 'K L OW Z', use: 'Y UW Z', tear: 'T IH R', bow: 'B OW', row: 'R OW', lead: 'L IY D', minute: 'M IH N AH0 T', do: 'D UW', does: 'D AH Z', was: 'W AA Z', because: 'B IH0 K AO Z', our: 'AW ER', with: 'W IH TH', been: 'B IY N', lived: 'L IH V D', wounds: 'W UW N D Z', reading: 'R IY D IH NG', used: 'Y UW Z D', clothes: 'K L OW DH Z', anyone: 'EH N IY W AH N', children: 'CH IH L D R AH0 N', house: 'HH AW S', excuse: 'IH0 K S K Y UW Z', again: 'AH0 G EH N', often: 'AO F AH0 N', either: 'IY DH ER', aunt: 'AE N T', wound: 'W UW N D' };

/** The best split of a word over all its pronunciations. */
export function splitWord(word: string, cmu: Map<string, string[]>): { cost: number; pieces: Piece[] } | null {
  const w = word.toLowerCase().replace(/’/g, "'");
  const prons = PICK[w] ? [PICK[w]] : cmu.get(w);
  if (!prons) return null;
  let best: { cost: number; pieces: Piece[] } | null = null;
  prons.forEach((p, k) => {
    const a = align(w, p);
    if (a && (!best || a.cost + 0.3 * k < best.cost)) best = { cost: a.cost + 0.3 * k, pieces: a.pieces };
  });
  return best;
}
