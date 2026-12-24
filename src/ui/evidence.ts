// How we know: every number here is read from results made by scripts/measure.ts.
import { h, svg } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import type { Lang } from '../engine/scripts.ts';

function levelBars(m: any, lang: Lang): SVGElement {
  const rows = Object.entries(m.languages[lang].levels as Record<string, any>).filter(([k]) => k.startsWith('StoryWeaver'));
  const W = 460;
  const H = 210;
  const max = 16;
  const bw = 64;
  const gap = (W - 40 - rows.length * bw) / Math.max(1, rows.length);
  const kids: SVGElement[] = [];
  for (let y = 0; y <= max; y += 4) {
    const yy = H - 30 - (y / max) * (H - 60);
    kids.push(svg('line', { x1: 36, x2: W, y1: yy, y2: yy, class: 'grid' }));
    kids.push(svg('text', { x: 30, y: yy + 4, class: 'axis', 'text-anchor': 'end' }, `${y}%`));
  }
  rows.forEach(([k, r], i) => {
    const x = 40 + gap / 2 + i * (bw + gap);
    const v = r.joinedMedian as number;
    const bh = (v / max) * (H - 60);
    kids.push(svg('rect', { x, y: H - 30 - bh, width: bw, height: bh, rx: 4, class: k.endsWith(' 1') ? 'bar-hi' : 'bar-lo' }));
    kids.push(svg('text', { x: x + bw / 2, y: H - 36 - bh, class: 'val', 'text-anchor': 'middle' }, `${v}%`));
    kids.push(svg('text', { x: x + bw / 2, y: H - 12, class: 'axis', 'text-anchor': 'middle' }, `Level ${k.slice(-1)} (${r.books})`));
  });
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Share of words with a joined letter in the median book, by publisher level' }, ...kids);
}

function orderLines(m: any, lang: Lang): SVGElement {
  const t = m.languages[lang].teachingOrder;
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
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Share of words a child can sound out after learning N signs, for three teaching orders' }, ...kids);
}

export function evidenceView(ctx: Ctx): HTMLElement {
  const m = ctx.measure;
  if (!m) return h('section', { class: 'card' }, h('p', null, 'The measurements could not be loaded. Reload the page, or read results/measure.md in the code repository.'));
  const lang = ctx.lang;
  const L = m.languages[lang];
  const name = ctx.lib.script.language;
  const l1 = L.levels['StoryWeaver 1'];
  const l3 = L.levels['StoryWeaver 3'];
  const t = L.teachingOrder;
  const table = (by: string) =>
    h(
      'table',
      { class: 'tbl small' },
      h('thead', null, h('tr', null, ...['Level', 'Books', 'Words with a joined letter', 'Pages with one', 'End-of-Class-1 child can sound out', 'Books at 90%+', 'at 95%+'].map((x) => h('th', null, x)))),
      h(
        'tbody',
        null,
        ...Object.entries(L.levels as Record<string, any>)
          .filter(([k]) => k.startsWith(by))
          .map(([k, r]) => h('tr', null, h('td', null, k.replace(by + ' ', '')), h('td', null, r.books), h('td', null, `${r.joinedMedian}%`), h('td', null, `${r.pagesMedian}%`), h('td', null, `${r.class1Median}%`), h('td', null, r.at90), h('td', null, r.at95))),
      ),
    );
  const all = h(
    'table',
    { class: 'tbl small' },
    h('thead', null, h('tr', null, ...['', 'Books', 'Level 1 books', 'Words with a joined letter, median Level 1 book', 'Level 3', 'Level 1 books an End-of-Class-1 child can sound out at 90%+', 'Split agrees with Unicode'].map((x) => h('th', null, x)))),
    h(
      'tbody',
      null,
      ...(Object.entries(m.languages) as [string, any][]).map(([k, v]) =>
        h(
          'tr',
          { class: k === lang ? 'on' : '' },
          h('td', null, h('strong', null, ({ bn: 'Bangla', hi: 'Hindi', mr: 'Marathi' } as Record<string, string>)[k])),
          h('td', null, v.books),
          h('td', null, v.levels['StoryWeaver 1']?.books ?? '–'),
          h('td', null, v.levels['StoryWeaver 1'] ? `${v.levels['StoryWeaver 1'].joinedMedian}%` : '–'),
          h('td', null, v.levels['StoryWeaver 3'] ? `${v.levels['StoryWeaver 3'].joinedMedian}%` : '–'),
          h('td', null, v.randomLevel1 ? `${v.randomLevel1.at90} of ${v.randomLevel1.books}` : '–'),
          h('td', null, v.unicodeCheck ? `${v.unicodeCheck.share}% of ${v.unicodeCheck.words.toLocaleString('en')} words` : '–'),
        ),
      ),
    ),
  );
  return h(
    'div',
    { class: 'evidence' },
    h('section', { class: 'card' }, h('h2', null, 'How we know'), h('p', { class: 'lead' }, 'Every number on this site is counted by the app’s own code from open-licensed children’s books, and can be counted again with one command.'), all),
    h(
      'section',
      { class: 'card' },
      h('h3', null, `${name} in detail`),
      h('p', { class: 'lead' }, `We split every word of ${L.books} open ${name} children's books (${L.words.toLocaleString('en')} words) into the signs a child must know, and counted. ${L.joinedWordShare}% of all words have a joined letter or a ra/ya sign.`),
      l1 && l3
        ? h('p', null, `In the median book that StoryWeaver labels Level 1, ${l1.joinedMedian}% of words have a joined letter. At Level 3 it is ${l3.joinedMedian}%. A child who knows every letter, vowel sign and mark, but no joined letters, can sound out ${l1.class1Median}% of the median Level 1 book. ${l1.at90} of the ${l1.books} Level 1 books reach 90%.`)
        : null,
      h('p', { class: 'muted small' }, `Medians of each book's own share. Levels are the publishers' own: StoryWeaver's for Pratham Books stories, matched by exact title, and Global Storybooks' for African Storybook translations. Fetched ${ctx.lib.raw.levelsFetched}.`),
    ),
    h(
      'section',
      { class: 'card two' },
      h('div', null, h('h3', null, 'Words with a joined letter, median book, by StoryWeaver level'), levelBars(m, lang), h('p', { class: 'muted small' }, 'Book counts in brackets. Level 1 is marked because it is the level a beginner is given.')),
      h(
        'div',
        null,
        h('h3', null, 'Words a child can sound out after learning N signs'),
        orderLines(m, lang),
        h('p', { class: 'legend-lines small' }, h('span', { class: 'k-chart' }, 'alphabet chart order'), h('span', { class: 'k-freq' }, 'most used first'), h('span', { class: 'k-greedy' }, 'greedy: unlock the most words')),
        h('p', { class: 'muted small' }, `After 30 signs: chart ${t.chart[30]}%, most used ${t.frequency[30]}%, greedy ${t.greedy[30]}%. The order is learned on half the books and tested on the other half, both ways. Greedy beats "most used" by under two points, so we do not claim a better global order.`),
      ),
    ),
    h(
      'section',
      { class: 'card two' },
      h(
        'div',
        null,
        h('h3', null, 'Against the simple way: pick a Level 1 book'),
        L.randomLevel1
          ? h('p', null, `For a child at the end of Class 1, a StoryWeaver Level 1 ${name} book picked at random is at 90% or more `, h('strong', null, `${L.randomLevel1.at90} times in ${L.randomLevel1.books}`), `. Sound Out lists ${L.class1Shelf.at90} of the ${L.books} books that are, whatever their label.`)
          : null,
      ),
      h(
        'div',
        null,
        h('h3', null, 'Is the splitting right?'),
        L.unicodeCheck
          ? h('p', null, `Our split of every word into aksharas was compared with the Unicode standard's own rules (Unicode ${L.unicodeCheck.unicode}, which keeps joined letters together). They match for `, h('strong', null, `${L.unicodeCheck.agreeWords.toLocaleString('en')} of ${L.unicodeCheck.words.toLocaleString('en')} words (${L.unicodeCheck.share}%)`), '. Every difference is listed in results/unicode-check.md.')
          : null,
      ),
    ),
    h('section', { class: 'card' }, h('h3', null, 'Every level, Pratham Books (StoryWeaver levels)'), table('StoryWeaver'), h('h3', null, 'African Storybook translations (Global Storybooks levels)'), table('Global Storybooks')),
    h(
      'section',
      { class: 'card' },
      h('h3', null, 'What this does and does not show'),
      h(
        'ul',
        null,
        h('li', null, '"Can sound out" means the child knows every sign in the word. Children also know some words by sight, so Sound Out lets the adult add sight words. It is a guide for choosing books, not a reading test.'),
        h('li', null, 'The 90% and 95% cut-offs are the usual running-record bands for reading accuracy (Betts, 1946, and later practice). Researchers have argued about the exact numbers for young readers.'),
        h('li', null, `The Bangla Level 1 result rests on ${l1 ? l1.books : 'a few'} books. The pattern is weaker in Hindi, where joined letters are rarer at Level 1 and rise slowly with level.`),
        h('li', null, 'No child or teacher has used Sound Out yet. The first test we plan is in the README: one teacher, ten children, two weeks.'),
        h('li', null, 'Joined letters are counted from Unicode, not from how a font draws them. A few clusters look like two letters side by side in some fonts.'),
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h3', null, 'Why this matters'),
      h(
        'ul',
        null,
        h('li', null, 'In 2024, only 23.4% of Class 3 children in government schools in rural India could read a Class 2 text. ', h('a', { href: 'https://asercentre.org/wp-content/uploads/2022/12/ASER-2024-National-findings.pdf', target: '_blank', rel: 'noopener' }, 'ASER 2024')),
        h('li', null, 'Akshara scripts have hundreds of symbols. Kannada has more than 400, and weak akshara knowledge is what poor readers have in common. ', h('a', { href: 'https://link.springer.com/article/10.1007/s11145-010-9258-7', target: '_blank', rel: 'noopener' }, 'Nag and Snowling, 2011')),
        h('li', null, 'Children take years longer to learn akshara than English children take to learn letters. ', h('a', { href: 'https://doi.org/10.1111/j.1467-9817.2007.00329.x', target: '_blank', rel: 'noopener' }, 'Nag, 2007')),
        h('li', null, 'Decodable books in an akshara script exist, made by hand for one teaching sequence, for example in Nepal. ', h('a', { href: 'https://shared.rti.org/content/nepal-decodable-book-dadhi-and-ajit', target: '_blank', rel: 'noopener' }, 'Room to Read and RTI')),
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h3', null, 'Run it yourself'),
      h('p', { class: 'small' }, 'The books, the levels and every number here are rebuilt by three commands in the code repository: ', h('code', null, 'npm run levels'), ', ', h('code', null, 'npm run library'), ', ', h('code', null, 'npm run measure'), '.'),
      h('p', { class: 'small' }, 'Books: ', ...ctx.lib.raw.sources.map((s: any, i: number) => [i ? ' and ' : '', h('a', { href: s.repo, target: '_blank', rel: 'noopener' }, s.name)]).flat(), '. Only books under a plain CC BY licence are used. Each book page shows its own credits.'),
    ),
  );
}
