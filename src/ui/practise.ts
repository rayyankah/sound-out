// Stop 5: a printable practice card made of real words and sentences from the books.
import { h, toast } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { practiceWords, practiceSentences, suggestNext, shelf } from '../engine/library.ts';
import { joinedParts, unitKind, unitLabel, unitName } from '../engine/segment.ts';

export function practiseView(ctx: Ctx, unitParam?: string): HTMLElement {
  const lib = ctx.lib;
  const s = lib.script;
  const c = ctx.sets();
  const name = ctx.child.name;
  let unit = unitParam ? decodeURIComponent(unitParam) : '';
  if (!unit || !lib.unitFreq.has(unit)) {
    const sh = shelf(lib, c);
    const books = sh.filter((x) => x.band !== 'easy').slice(0, 20).map((x) => x.book);
    unit = suggestNext(lib, c, books.length ? books : lib.books, 1)[0]?.unit || '';
  }
  if (!unit) {
    return h('section', { class: 'card' }, h('h2', null, 'Practice card'), h('p', null, `${name} already knows every ${s.term[0]} in these books.`));
  }
  const known = c.known.has(unit);
  const words = practiceWords(lib, c, unit, 12);
  const sentences = practiceSentences(lib, c, unit, 3);
  const before = shelf(lib, c);
  const after = shelf(lib, { known: new Set([...c.known, unit]), sight: c.sight });
  const up = after.filter((x) => {
    const b = before.find((y) => y.book.id === x.book.id)!;
    return b.band !== x.band;
  });

  const kind = unitKind(unit);
  let built: (HTMLElement | string)[] = [];
  if (kind === 'joined') {
    const parts = joinedParts(unit, s);
    built = [h('span', { lang: ctx.lang }, parts.join(' + ')), ' → ', h('span', { lang: ctx.lang, class: 'eg' }, unit.slice(2))];
  } else if (kind === 'sign') {
    built = [h('span', { lang: ctx.lang }, `${s.carrier} + ${unitLabel(unit, s).slice(s.carrier.length)}`), ' → ', h('span', { lang: ctx.lang, class: 'eg' }, unitLabel(unit, s))];
  } else if (kind === 'blend') {
    built = [[...unit.slice(2)].join(' + ')];
  } else if (s.latin && kind !== 'letter') {
    built = [unitName(unit, s)];
  } else if (kind === 'phala') {
    const letters = ctx.lang === 'bn' ? ['ক', 'ব', 'ম'] : ['क', 'प', 'ग'];
    const b = unit.slice(2);
    const on = (c: string) => (b === 'reph' ? s.ra + s.virama + c : c + s.virama + (b === 'ra' ? s.ra : s.ya));
    built = ['The same sign on any letter: ', h('span', { lang: ctx.lang, class: 'eg' }, letters.map(on).join('  '))];
  }

  const learn = () => {
    const at90before = before.filter((x) => x.share >= 0.9).length;
    const at90after = after.filter((x) => x.share >= 0.9).length;
    ctx.update(`Learned ${unitLabel(unit, s)}`, (ch) => {
      if (!ch.known.includes(unit)) ch.known.push(unit);
    });
    toast(at90after > at90before ? `${at90after - at90before} more book${at90after - at90before === 1 ? '' : 's'} at 90% or more for ${name}.` : `Saved. ${name} knows ${unitLabel(unit, s)}.`);
  };

  return h(
    'div',
    { class: 'practise' },
    h(
      'div',
      { class: 'row no-print' },
      h('button', { class: 'btn', type: 'button', onclick: () => window.print() }, 'Print this card'),
      known
        ? h('span', { class: 'muted' }, `${name} already knows this ${s.term[0]}.`)
        : h('button', { class: 'btn ghost', type: 'button', onclick: learn }, `${name} has learned it`),
      h('a', { class: 'btn ghost', href: '#/next' }, `Choose another ${s.term[0]}`),
    ),
    h(
      'article',
      { class: 'card practice-card' },
      h(
        'header',
        { class: 'pc-head' },
        h('div', { class: 'pc-glyph', lang: ctx.lang }, unitLabel(unit, s)),
        h('div', null, s.latin ? null : h('p', { class: 'pc-kind' }, unitName(unit, s)), built.length ? h('p', { class: 'pc-built' }, ...built) : null, h('p', { class: 'muted small' }, `Practice card for ${name}`)),
      ),
      h('h3', null, 'Words to read'),
      words.length
        ? h('ol', { class: 'pc-words', lang: ctx.lang }, ...words.map((w) => h('li', null, w)))
        : h('p', { class: 'muted' }, `No word in these books uses this ${s.term[0]} with only ${s.term[1]} ${name} knows, so teach another one first.`),
      h('p', { class: 'muted small' }, `Every word comes from the books and uses only ${s.term[1]} ${name} knows, plus this one.`),
      sentences.length ? h('h3', null, 'Sentences to read') : null,
      sentences.length
        ? h('ul', { class: 'pc-sents' }, ...sentences.map((x) => h('li', null, h('span', { lang: ctx.lang }, x.text), h('span', { class: 'muted small src' }, ` from “${x.title}”`))))
        : null,
      up.length ? h('h3', null, `Books that get easier for ${name}`) : null,
      up.length
        ? h(
            'ul',
            { class: 'pc-books small' },
            ...up.slice(0, 8).map((x) => {
              const b = before.find((y) => y.book.id === x.book.id)!;
              return h('li', null, h('span', { lang: ctx.lang }, x.book.title), `, from ${Math.floor(b.share * 100)}% to ${Math.floor(x.share * 100)}%`);
            }),
          )
        : null,
    ),
  );
}
