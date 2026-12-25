// Stop 4: which sign to teach next, counted in the books the child will read next.
import { h } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { chartOrder, shelf, suggestNext, type Suggestion } from '../engine/library.ts';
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
    scopeText = `the ${books.length} books ${name} is closest to reading`;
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
  const [term, terms] = lib.script.term;
  const chartNext = chartOrder(lib.units, lib.lang).find(unknown);
  const freqNext = lib.units.find(unknown);
  const all = suggestNext(lib, c, books, 1000);
  const gainOf = (u: string | undefined) => (u ? all.find((s) => s.unit === u)?.words || 0 : 0);

  const one = scope !== 'next' && scope !== 'all';
  const scopeSel = h(
    'select',
    { 'aria-label': 'Count in', onchange: (e: Event) => ((scope = (e.target as HTMLSelectElement).value === 'one' ? (ctx.pasted ? 'pasted' : lib.books[0].id) : (e.target as HTMLSelectElement).value), ctx.redraw()) },
    h('option', { value: 'next', selected: scope === 'next' }, `The books ${name} is closest to reading`),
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
          lib.script.latin ? h('strong', { class: 'eg' }, unitLabel(s.unit, lib.script), ' ') : null,
          h('strong', null, unitName(s.unit, lib.script)),
          unitKind(s.unit) === 'joined' ? h('span', { class: 'parts', lang: ctx.lang }, ` ${joinedParts(s.unit, lib.script).join(' + ')}`) : null,
          `: ${s.words} more word${s.words === 1 ? '' : 's'}`,
        ),
        h('p', { class: 'muted small' }, h('span', { lang: ctx.lang, class: 'eg' }, s.examples.join(', ')), s.booksUp ? `. ${s.booksUp} book${s.booksUp === 1 ? ' becomes' : 's become'} easier.` : ''),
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
      h('p', { class: 'muted' }, `Counted in ${scopeText}: the words where only one ${term} is missing.`),
      h('div', { class: 'row' }, h('label', { class: 'field inline' }, h('span', null, 'Count in'), scopeSel), finder),
    ),
    sug.length
      ? h('ol', { class: 'sug-list card' }, ...sug.map(card))
      : h('section', { class: 'card' }, h('p', null, `${name} can already sound out these words, or the rest need two or more new ${terms}. Try "All books on this site".`)),
    sug.length
      ? h(
          'section',
          { class: 'card compare' },
          h('h3', null, 'What the usual rules would choose'),
          h(
            'ul',
            { class: 'small' },
            chartNext ? h('li', null, 'Next in the usual teaching order: ', h('span', { lang: ctx.lang, class: 'eg' }, unitLabel(chartNext, lib.script)), `, ${gainOf(chartNext)} word${gainOf(chartNext) === 1 ? '' : 's'}`) : null,
            freqNext ? h('li', null, `Most used ${term} ${name} doesn't know: `, h('span', { lang: ctx.lang, class: 'eg' }, unitLabel(freqNext, lib.script)), `, ${gainOf(freqNext)} word${gainOf(freqNext) === 1 ? '' : 's'}`) : null,
            h('li', null, 'The first one above: ', h('span', { lang: ctx.lang, class: 'eg' }, unitLabel(sug[0].unit, lib.script)), `, ${sug[0].words} words`),
          ),
          h('p', { class: 'muted small' }, 'Over a whole library, "most used first" does as well as this. Over one child’s next few books, the count above can choose better. ', h('a', { href: '#/evidence' }, 'See the comparison')),
        )
      : null,
  );
}
