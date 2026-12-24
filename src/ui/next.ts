// Stop 4: which sign to teach next, counted in the books the child will read next.
import { h } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { shelf, suggestNext, type Suggestion } from '../engine/library.ts';
import { joinedParts, unitKind, unitLabel, unitName } from '../engine/segment.ts';
import { unitChip } from './words.ts';

let scope: 'next' | 'all' | string = 'next';

export function nextView(ctx: Ctx): HTMLElement {
  const lib = ctx.lib;
  const c = ctx.sets();
  const name = ctx.child.name;
  const sh = shelf(lib, c);
  let books = lib.books;
  let scopeText = `all ${lib.books.length} books`;
  if (scope === 'next') {
    books = sh.filter((x) => x.band !== 'easy').slice(0, 20).map((x) => x.book);
    scopeText = `the ${books.length} books closest to ${name}'s reach that are not easy yet`;
  } else if (scope !== 'all') {
    const b = lib.books.find((x) => x.id === scope) || (ctx.pasted && ctx.pasted.id === scope ? ctx.pasted : null);
    if (b) {
      books = [b];
      scopeText = `the book “${b.title}”`;
    }
  }
  const sug = suggestNext(lib, c, books, 6);

  // The two simple alternatives a teacher would use, for an honest comparison.
  const unknown = (u: string) => !c.known.has(u);
  const rank = { vowel: 0, letter: 1, sign: 2, mark: 3, halant: 4, phala: 5, joined: 6 } as const;
  const chartNext = [...lib.units].filter(unknown).sort((a, b) => rank[unitKind(a)] - rank[unitKind(b)] || (a < b ? -1 : 1))[0];
  const freqNext = lib.units.find(unknown);
  const all = suggestNext(lib, c, books, 1000);
  const gainOf = (u: string | undefined) => (u ? all.find((s) => s.unit === u)?.words || 0 : 0);

  const one = scope !== 'next' && scope !== 'all';
  const scopeSel = h(
    'select',
    { 'aria-label': 'Count in', onchange: (e: Event) => ((scope = (e.target as HTMLSelectElement).value === 'one' ? (ctx.pasted ? 'pasted' : lib.books[0].id) : (e.target as HTMLSelectElement).value), ctx.redraw()) },
    h('option', { value: 'next', selected: scope === 'next' }, `The books closest to ${name}'s reach`),
    h('option', { value: 'all', selected: scope === 'all' }, 'All books on this site'),
    h('option', { value: 'one', selected: one }, 'One book I choose'),
  );
  const label = (b: { title: string; englishTitle?: string | null }) => `${b.title}${b.englishTitle ? ` (${b.englishTitle})` : ''}`;
  const finder = one
    ? h(
        'label',
        { class: 'field inline' },
        h('span', null, 'Book'),
        h('input', {
          type: 'search',
          list: 'book-titles',
          lang: ctx.lang,
          placeholder: 'Type a title in any language',
          value: scope === 'pasted' ? 'Your own text' : label(lib.books.find((b) => b.id === scope) || lib.books[0]),
          onchange: (e: Event) => {
            const v = (e.target as HTMLInputElement).value.trim();
            if (v === 'Your own text' && ctx.pasted) scope = 'pasted';
            else {
              const b = lib.books.find((x) => label(x) === v) || lib.books.find((x) => label(x).toLowerCase().includes(v.toLowerCase()));
              if (b) scope = b.id;
            }
            ctx.redraw();
          },
        }),
        h('datalist', { id: 'book-titles' }, ...(ctx.pasted ? [h('option', { value: 'Your own text' })] : []), ...[...lib.books].sort((a, b) => a.title.localeCompare(b.title)).map((b) => h('option', { value: label(b) }))),
      )
    : null;

  const card = (s: Suggestion, i: number) =>
    h(
      'li',
      { class: 'sug' + (i === 0 ? ' first' : '') },
      unitChip(ctx, s.unit, { big: true }),
      h(
        'div',
        { class: 'sug-body' },
        h(
          'p',
          { class: 'sug-title' },
          h('strong', null, unitName(s.unit, lib.script)),
          unitKind(s.unit) === 'joined' ? h('span', { class: 'parts', lang: ctx.lang }, ` ${joinedParts(s.unit, lib.script).join(' + ')}`) : null,
          ` · ${s.words} more word${s.words === 1 ? '' : 's'} ${name} can sound out`,
        ),
        h('p', { class: 'muted small' }, s.booksUp ? `${s.booksUp} book${s.booksUp === 1 ? '' : 's'} move up a band.` : 'No book changes band yet.', ` Words like: `, h('span', { lang: ctx.lang, class: 'eg' }, s.examples.join(' · '))),
      ),
      h('button', { class: 'btn' + (i === 0 ? '' : ' ghost'), type: 'button', onclick: () => ctx.go(`#/practise/${encodeURIComponent(s.unit)}`) }, 'Make a practice card'),
    );

  return h(
    'div',
    { class: 'next' },
    h(
      'section',
      { class: 'card' },
      h('h2', null, `What should ${name} learn next?`),
      h('p', { class: 'muted' }, `For each sign ${name} doesn't know yet, Sound Out counts the words that need only that sign, in ${scopeText}. Every count is real: learn the sign and the count on the shelf goes up by exactly that much.`),
      h('div', { class: 'row' }, h('label', { class: 'field inline' }, h('span', null, 'Count in'), scopeSel), finder),
    ),
    sug.length
      ? h('ol', { class: 'sug-list card' }, ...sug.map(card))
      : h('section', { class: 'card' }, h('p', null, `${name} can already sound out every word here, or every blocked word needs two or more new signs. Try "All books on this site".`)),
    sug.length
      ? h(
          'section',
          { class: 'card compare' },
          h('h3', null, 'Compared with the simple ways'),
          h(
            'ul',
            { class: 'small' },
            chartNext ? h('li', null, 'Next on the alphabet chart: ', h('span', { lang: ctx.lang, class: 'eg' }, unitLabel(chartNext, lib.script)), ` would add ${gainOf(chartNext)} word${gainOf(chartNext) === 1 ? '' : 's'} here.`) : null,
            freqNext ? h('li', null, 'Most used sign she lacks: '.replace('she', name), h('span', { lang: ctx.lang, class: 'eg' }, unitLabel(freqNext, lib.script)), ` would add ${gainOf(freqNext)} word${gainOf(freqNext) === 1 ? '' : 's'} here.`) : null,
            h('li', null, 'Sound Out’s first choice: ', h('span', { lang: ctx.lang, class: 'eg' }, unitLabel(sug[0].unit, lib.script)), ` adds ${sug[0].words}.`, freqNext === sug[0].unit ? ' Here it is the same as "most used". Counting in her own next books is what changes the answer.'.replace('her', `${name}'s`) : ''),
          ),
          h('p', { class: 'muted small' }, 'Across all books, "most used first" is a strong rule. On the evidence page we show that our greedy order beats it by under two points, so the value is in counting the books this child will read next, not in a cleverer global order.'),
        )
      : null,
  );
}
