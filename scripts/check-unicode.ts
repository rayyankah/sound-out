// An outside check of the splitter: compare our akshara boundaries with the
// Unicode standard's own grapheme clusters (Intl.Segmenter, Unicode 16, which keeps
// conjuncts together under rule GB9c). Writes results/unicode-check.md and .json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, today } from './sources.ts';
import { buildLibrary, type RawLibrary } from '../src/engine/library.ts';

export function compare(lang: 'bn' | 'hi' | 'mr') {
  const raw = JSON.parse(readFileSync(join(ROOT, 'public', 'data', `${lang}.json`), 'utf8')) as RawLibrary;
  const lib = buildLibrary(raw);
  const seg = new Intl.Segmenter(lang, { granularity: 'grapheme' });
  let tokens = 0;
  let agree = 0;
  let types = 0;
  let typesAgree = 0;
  const diffs: { word: string; ours: string; unicode: string; count: number }[] = [];
  for (const t of lib.types) {
    const ours = t.aksharas.map((a) => t.text.slice(a.start, a.end)).join('|');
    const uni = [...seg.segment(t.text)].map((x) => x.segment).join('|');
    types++;
    tokens += t.count;
    if (ours === uni) {
      typesAgree++;
      agree += t.count;
    } else diffs.push({ word: t.text, ours, unicode: uni, count: t.count });
  }
  diffs.sort((a, b) => b.count - a.count);
  return { lang, words: tokens, agreeWords: agree, types, typesAgree, share: agree / tokens, diffs };
}

if (process.argv[1]?.endsWith('check-unicode.ts')) {
  const out: any = { made: today(), icu: process.versions.icu, unicode: process.versions.unicode, languages: {} };
  const md = ['# Our splitter against the Unicode standard', '', `Made ${out.made} with Node ${process.version} (ICU ${out.icu}, Unicode ${out.unicode}). For each distinct word, our akshara boundaries are compared with \`Intl.Segmenter\` grapheme clusters.`, ''];
  for (const lang of ['bn', 'hi', 'mr'] as const) {
    const r = compare(lang);
    out.languages[lang] = { words: r.words, agreeWords: r.agreeWords, types: r.types, typesAgree: r.typesAgree, examples: r.diffs.slice(0, 30) };
    md.push(`## ${({ bn: 'Bangla', hi: 'Hindi', mr: 'Marathi' } as const)[lang]}`, '', `Same boundaries for ${r.agreeWords.toLocaleString('en')} of ${r.words.toLocaleString('en')} words (${(Math.floor(10000 * r.share) / 100).toFixed(2)}%), ${r.typesAgree.toLocaleString('en')} of ${r.types.toLocaleString('en')} distinct words.`, '');
    if (r.diffs.length) {
      md.push('Every disagreement, most frequent first (up to 30):', '', '| Word | Times | Ours | Unicode |', '|---|---|---|---|');
      for (const d of r.diffs.slice(0, 30)) md.push(`| ${d.word} | ${d.count} | ${d.ours} | ${d.unicode} |`);
      md.push('');
    }
  }
  mkdirSync(join(ROOT, 'results'), { recursive: true });
  writeFileSync(join(ROOT, 'results', 'unicode-check.json'), JSON.stringify(out, null, 1));
  writeFileSync(join(ROOT, 'results', 'unicode-check.md'), md.join('\n') + '\n');
  console.log(md.join('\n'));
}
