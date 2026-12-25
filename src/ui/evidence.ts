// The numbers: every one on this page is read from results made by scripts/measure.ts.
import { h, svg } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { LANGS, SCRIPTS } from '../engine/scripts.ts';

/** Every Level 1 book as one dot, placed by how much of it the same child can sound out. */
export function levelDots(shares: number[], name: string): SVGElement {
  const W = 760;
  const X = (v: number) => 30 + (v / 100) * (W - 60);
  const bins = new Map<number, number>();
  const step = 2;
  const r = 5.4;
  const tallest = Math.max(...shares.map((s) => Math.floor(s / step)).reduce((m, b) => m.set(b, (m.get(b) || 0) + 1), new Map<number, number>()).values());
  const H = 60 + tallest * r * 2.1;
  const base = H - 34;
  const kids: SVGElement[] = [svg('rect', { x: X(90), y: 8, width: X(100) - X(90) + 8, height: base - 4, class: 'zone' }), svg('text', { x: X(100) + 8, y: 24, class: 'axis zone-t', 'text-anchor': 'end' }, 'fits this child')];
  for (const v of [0, 20, 40, 60, 80, 100]) {
    kids.push(svg('line', { x1: X(v), x2: X(v), y1: base + 2, y2: base + 8, class: 'tick' }));
    kids.push(svg('text', { x: X(v), y: base + 24, class: 'axis', 'text-anchor': 'middle' }, `${v}%`));
  }
  kids.push(svg('line', { x1: X(0), x2: X(100), y1: base + 2, y2: base + 2, class: 'tick' }));
  for (const s of [...shares].sort((a, b) => a - b)) {
    const b = Math.floor(s / step);
    const n = bins.get(b) || 0;
    bins.set(b, n + 1);
    kids.push(svg('circle', { cx: X((b + 0.5) * step), cy: base - r - 1 - n * r * 2.1, r, class: s >= 90 ? 'dot ok' : 'dot' }));
  }
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `Each of the ${shares.length} ${name} books labelled Level 1, by the share of its words one child can sound out` }, ...kids);
}

function orderLines(t: any): SVGElement {
  const ks = Object.keys(t.chart).map(Number);
  const W = 460;
  const H = 220;
  const X = (k: number) => 40 + ((k - ks[0]) / (ks[ks.length - 1] - ks[0])) * (W - 60);
  const Y = (v: number) => H - 30 - (v / 100) * (H - 50);
  const kids: SVGElement[] = [];
  for (const y of [0, 25, 50, 75, 100]) {
    kids.push(svg('line', { x1: 40, x2: W - 20, y1: Y(y), y2: Y(y), class: 'grid' }));
    kids.push(svg('text', { x: 34, y: Y(y) + 4, class: 'axis', 'text-anchor': 'end' }, `${y}%`));
  }
  for (const k of ks) kids.push(svg('text', { x: X(k), y: H - 10, class: 'axis', 'text-anchor': 'middle' }, String(k)));
  const line = (key: string, cls: string) => svg('path', { d: ks.map((k, i) => `${i ? 'L' : 'M'}${X(k)},${Y(t[key][k])}`).join(' '), class: cls });
  kids.push(line('chart', 'ln-chart'), line('frequency', 'ln-freq'), line('greedy', 'ln-greedy'));
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Share of words a child can sound out after learning a number of sounds, for three teaching orders' }, ...kids);
}

const link = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

export function evidenceView(ctx: Ctx): HTMLElement {
  const m = ctx.measure;
  if (!m) return h('section', { class: 'card' }, h('p', null, 'The measurements could not be loaded. Reload the page, or read results/measure.md in the code repository.'));
  const L = m.languages[ctx.lang];
  const s = ctx.lib.script;
  const name = s.language;
  const [term, terms] = s.term;
  const l1 = L.level1;
  const t = L.teachingOrder;
  const n = (x: number) => x.toLocaleString('en');

  const all = h(
    'table',
    { class: 'tbl' },
    h('thead', null, h('tr', null, ...['Language', 'Books', 'Labelled Level 1', 'Median share the child can sound out', 'Suit the child (90% or more)'].map((x) => h('th', null, x)))),
    h(
      'tbody',
      null,
      ...LANGS.map((k) => {
        const v = m.languages[k];
        return h('tr', { class: k === ctx.lang ? 'on' : '' }, h('td', null, h('strong', null, SCRIPTS[k].language)), h('td', null, v.books), h('td', null, v.level1.books), h('td', null, `${v.level1.median}%`), h('td', null, `${v.level1.at90} of ${v.level1.books}`));
      }),
    ),
  );

  const check =
    ctx.lang === 'en'
      ? h(
          'p',
          null,
          `England's phonics guide Letters and Sounds lists words for each stage. Of the ${L.phonicsCheck.words} words it gives for the first year, our split lets a first-year child sound out `,
          h('strong', null, String(L.phonicsCheck.pass)),
          `. Of the ${L.phonicsCheck.laterWords} it saves for the second year, ${L.phonicsCheck.later} stay out of reach. The ${L.phonicsCheck.words - L.phonicsCheck.pass} we disagree on are listed in results/phonics-check.md.`,
        )
      : ctx.lang === 'es'
        ? h('p', null, 'Spanish is spelled by fixed rules, so the app applies those rules, and we checked them on words chosen by hand in the tests. There is no larger outside check for Spanish yet.')
        : h(
            'p',
            null,
            `We compared our split with the Unicode standard's own rules for ${name}. They agree on `,
            h('strong', null, `${n(L.unicodeCheck.agreeWords)} of ${n(L.unicodeCheck.words)} words`),
            '. The differences are listed in results/unicode-check.md.',
          );

  return h(
    'div',
    { class: 'evidence' },
    h(
      'section',
      { class: 'card' },
      h('h1', { class: 'ev-title' }, `${l1.at90} of ${l1.books} ${name} books labelled Level 1 suit a child ${m.stage[ctx.lang]}.`),
      levelDots(l1.shares, name),
      h('p', { class: 'muted small' }, `Each dot is one Level 1 book, placed by the share of its words that child can sound out. Teachers usually look for 90% or more. The labels are the publishers' own, from ${ctx.lang === 'es' ? 'Global Storybooks' : ctx.lang === 'mr' ? 'StoryWeaver' : 'StoryWeaver and Global Storybooks'}, fetched ${ctx.lib.raw.levelsFetched}.`),
      ctx.lang === 'en' ? h('p', { class: 'muted small' }, `The stories come from India and Africa, so some have names that are hard to sound out. Leaving names out, it is ${l1.at90NoNames} of ${l1.books}.`) : null,
      ctx.lang === 'en' ? h('p', null, `A year later the same child could sound out 90% of ${l1.at90Later} of these ${l1.books} books. So the label fits the second year of school, and a first-year child needs a median of ${l1.planMedian} more sounds before a Level 1 book fits.`) : null,
    ),
    h('section', { class: 'card' }, h('h2', null, 'All five languages'), h('div', { class: 'tbl-wrap' }, all), h('p', { class: 'muted small' }, `English and Spanish teach letters and pairs first. For Hindi, Bangla and Marathi the child knows every letter and vowel sign, but no joined letters.`)),
    h(
      'section',
      { class: 'card two' },
      h('div', null, h('h2', null, 'Are words split correctly?'), check, ctx.lang === 'en' ? h('p', { class: 'muted small' }, `Sounds come from the CMU Pronouncing Dictionary, which has ${L.dictionary.share}% of the words in these books. The rest, mostly names, are split by the common spelling rules.`) : null),
      h(
        'div',
        null,
        h('h2', null, `Does the order of ${terms} matter?`),
        orderLines(t),
        h('p', { class: 'legend-lines small' }, h('span', { class: 'k-chart' }, 'usual teaching order'), h('span', { class: 'k-freq' }, 'most used first'), h('span', { class: 'k-greedy' }, 'Sound Out')),
        h('p', { class: 'muted small' }, `Share of words a child can sound out after learning 10 to 80 ${terms}, tested on books that weren't used to choose the order. Sound Out does about as well as "most used first" over a whole library. Its count is useful for one child's next few books.`),
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', null, "What we can't say yet"),
      h(
        'ul',
        null,
        h('li', null, 'The numbers on this page come from books and word lists. The next step is a two-week test with one teacher and ten children, and the plan is in the README.'),
        h('li', null, `"Can sound out" means the child knows every ${term} in the word. It says nothing about whether the child knows what the word means.`),
        h('li', null, 'The 90% and 95% lines are the ones teachers use in running records. Researchers still argue about the exact numbers.'),
        ctx.lang === 'en' ? h('li', null, 'The English split follows American pronunciation, so a few words, such as "bath", may differ from how your class says them.') : null,
        ctx.lang === 'es' ? h('li', null, 'The Spanish shelf is small, and the publisher gave a level to only some of its books.') : null,
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', null, 'Why reading by age ten matters'),
      h(
        'ul',
        null,
        h('li', null, 'In the United States, 40% of fourth graders read below the Basic level in 2024. ', link('https://www.nationsreportcard.gov/reports/reading/2024/g4_8/', 'The Nation’s Report Card')),
        h('li', null, 'In low- and middle-income countries, about 70% of ten-year-olds can’t read and understand a simple text. ', link('https://www.worldbank.org/en/news/press-release/2022/06/23/70-of-10-year-olds-now-in-learning-poverty-unable-to-read-and-understand-a-simple-text', 'World Bank and UNICEF, 2022')),
        h('li', null, 'In rural India, 23.4% of Class 3 children in government schools could read a Class 2 text in 2024. ', link('https://asercentre.org/wp-content/uploads/2022/12/ASER-2024-National-findings.pdf', 'ASER 2024')),
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', null, 'Count it again'),
      h('p', null, 'Everything here is rebuilt from the code repository with ', h('code', null, 'npm run levels'), ', ', h('code', null, 'npm run library'), ' and ', h('code', null, 'npm run measure'), '.'),
      h('p', { class: 'small' }, 'Books: ', ...ctx.lib.raw.sources.map((x: any, i: number) => [i ? ' and ' : '', link(x.repo, x.name)]).flat(), '. All are under a plain CC BY licence, and each book page shows its credits.'),
    ),
  );
}
