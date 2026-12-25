// An outside check of the English splits: the word banks of Letters and Sounds (DfES, England, 2007).
// A child who knows the spellings of Phases 2 to 4 should be able to sound out every word those phases list,
// and should not yet manage the words that Phase 5 uses to teach new spellings. Tricky words are left out of the
// child's list here, so every word has to pass on its spelling alone. Writes results/phonics-check.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, today } from './sources.ts';
import { ENGLISH_STAGES, latinExample, latinLabel, loadEnglish, segmentEnglish } from '../src/engine/latin.ts';

export function checkPhonics() {
  const bank = JSON.parse(readFileSync(join(ROOT, 'data', 'phonics-guide-words.json'), 'utf8')).stages as Record<string, string[]>;
  const known = new Set<string>(ENGLISH_STAGES.class1.units);
  const missing = (w: string) => segmentEnglish(w).flatMap((a) => a.units).filter((u) => !known.has(u));
  const early = [...bank['2'], ...bank['3'], ...bank['4']];
  const late = bank['5'];
  const failed = early.filter((w) => missing(w).length);
  const slipped = late.filter((w) => !missing(w).length);
  return { words: early.length, pass: early.length - failed.length, laterWords: late.length, later: late.length - slipped.length, failed: failed.map((w) => ({ word: w, needs: missing(w).map((u) => (u[0] === 'S' ? `${latinLabel(u)} as in ${latinExample(u)}` : latinLabel(u))) })), slipped };
}

if (process.argv[1]?.endsWith('check-phonics.ts')) {
  loadEnglish(JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'en-words.json'), 'utf8')));
  const r = checkPhonics();
  const md = [
    '# Our English splits against a national phonics guide',
    '',
    `Made ${today()} by \`npm run check-phonics\`. Word lists: Letters and Sounds, Department for Education and Skills, England, 2007 (\`data/phonics-guide-words.json\`).`,
    '',
    `- Words listed for Phases 2 to 4 that a child with those phases' spellings can sound out: **${r.pass} of ${r.words}**.`,
    `- Words listed for Phase 5 that the same child can't sound out yet: **${r.later} of ${r.laterWords}**.`,
    '',
    'Every disagreement in the first group, with the spelling our split asks for:',
    '',
    '| Word | Needs |',
    '|---|---|',
    ...r.failed.map((x) => `| ${x.word} | ${x.needs.join(', ')} |`),
    '',
    `Phase 5 words our split already allows: ${r.slipped.join(', ') || 'none'}.`,
  ];
  mkdirSync(join(ROOT, 'results'), { recursive: true });
  writeFileSync(join(ROOT, 'results', 'phonics-check.md'), md.join('\n') + '\n');
  console.log(md.join('\n'));
}
