// Draw a page of a book the way one child meets it.
import { h } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import type { Child, PageSeg, WordType } from '../engine/library.ts';
import { shapeEl } from './shapes.ts';
import { missingOf } from '../engine/library.ts';
import { unitKind, unitLabel, unitName } from '../engine/segment.ts';

/** One word as the child meets it: unknown parts marked, or drawn as shapes. */
export function wordEl(t: WordType, text: string, c: Child, latin: boolean, shapes: Map<string, number> | null): HTMLElement {
  const miss = new Set(missingOf(t, c));
  if (miss.size === 0) {
    const sight = c.sight.has(t.key) && t.units.some((u) => !c.known.has(u));
    return h('button', { class: 'w ok' + (sight ? ' sight' : ''), type: 'button', title: sight ? 'Known by sight' : undefined }, text);
  }
  const kids: (Node | string)[] = [];
  const drawn = new Set<string>();
  let at = 0;
  for (const a of t.aksharas) {
    if (a.start > at) kids.push(text.slice(at, a.start));
    at = a.end;
    const s = text.slice(a.start, a.end);
    const u = a.units.find((x) => miss.has(x));
    if (!u) kids.push(s);
    else if (!shapes) kids.push(h('span', { class: 'ak' }, s));
    // The e of "cake" is a letter the child can see; only the a gets the shape.
    else if (drawn.has(u) && s.toLowerCase() === 'e') kids.push(s);
    else {
      drawn.add(u);
      kids.push(shapeEl(shapes.get(u) ?? 0));
    }
  }
  if (at < text.length) kids.push(text.slice(at));
  return h('button', { class: 'w no' + (shapes ? ' as-child' : '') + (latin ? '' : ' indic'), type: 'button', 'aria-label': `${text}, not yet` }, ...kids);
}

export interface PageOpts {
  onWord: (ti: number, pos: number) => void;
  first: number; // position of this page's first word in the book
  reading?: Set<number> | null; // listening mode: no predictions shown, missed words marked
  lifted?: Set<number>; // words that just became readable
  shapes: Map<string, number> | null; // draw unknown spellings as shapes
}

export function pageEl(ctx: Ctx, segs: PageSeg[], o: PageOpts): HTMLElement {
  const p = h('div', { class: 'page-text', lang: ctx.lang });
  const c = ctx.sets();
  let pos = o.first;
  for (const s of segs) {
    if (s.type < 0) {
      p.append(s.text);
      continue;
    }
    const t = ctx.lib.types[s.type];
    let el: HTMLElement;
    if (o.reading) {
      const missed = o.reading.has(pos);
      el = h('button', { class: 'w read' + (missed ? ' missed' : ''), type: 'button', 'aria-pressed': String(missed), title: missed ? 'Marked as missed. Tap again to undo.' : 'Tap if this word is missed' }, s.text);
    } else {
      el = wordEl(t, s.text, c, ctx.lib.script.latin, o.shapes);
      if (o.lifted?.has(s.type)) el.classList.add('lifted');
    }
    el.dataset.t = String(s.type);
    el.dataset.p = String(pos);
    p.append(el);
    pos++;
  }
  p.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button.w') as HTMLElement | null;
    if (b) o.onWord(Number(b.dataset.t), Number(b.dataset.p));
  });
  return p;
}

export function unitChip(ctx: Ctx, u: string, opts: { known?: boolean; big?: boolean; onClick?: () => void; label?: string } = {}): HTMLElement {
  const s = ctx.lib.script;
  const kind = unitKind(u);
  return h(
    opts.onClick ? 'button' : 'span',
    {
      class: `chip k-${kind}` + (opts.known ? ' known' : '') + (opts.big ? ' big' : ''),
      type: opts.onClick ? 'button' : undefined,
      lang: ctx.lang,
      title: unitName(u, s),
      'aria-pressed': opts.onClick ? String(!!opts.known) : undefined,
      onclick: opts.onClick,
    },
    h('span', { class: 'glyph' }, unitLabel(u, s)),
    opts.label ? h('span', { class: 'chip-label' }, opts.label) : null,
  );
}

/** The sheet that opens when a word is tapped. */
export function openWord(ctx: Ctx, ti: number) {
  const t = ctx.lib.types[ti];
  const c = ctx.sets();
  const miss = new Set(missingOf(t, c));
  const sight = c.sight.has(t.key);
  const s = ctx.lib.script;
  const dlg = h('dialog', { class: 'sheet', 'aria-label': 'This word' });
  const close = () => {
    dlg.close();
    dlg.remove();
  };
  const tiles = t.aksharas.map((a) => {
    const missing = a.units.filter((u) => miss.has(u));
    return h(
      'div',
      { class: 'tile' + (missing.length ? ' miss' : '') },
      h('div', { class: 'tile-glyph', lang: ctx.lang }, t.text.slice(a.start, a.end)),
      h('div', { class: 'tile-units' }, ...a.units.map((u) => h('span', { class: miss.has(u) ? 'need' : '', lang: ctx.lang }, unitLabel(u, s)))),
    );
  });
  const needs = [...miss];
  dlg.append(
    h('div', { class: 'sheet-head' }, h('p', { class: 'sheet-word', lang: ctx.lang }, t.text), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '×')),
    h('p', { class: 'muted' }, `Appears ${t.count} time${t.count === 1 ? '' : 's'} in the ${ctx.lib.books.length} ${s.language} books.`),
    h('div', { class: 'tiles' }, ...tiles),
    needs.length
      ? h(
          'div',
          { class: 'sheet-needs' },
          h('p', null, needs.length === 1 ? `${ctx.child.name} needs one more ${s.term[0]} for this word:` : `${ctx.child.name} needs ${needs.length} more ${s.term[1]} for this word:`),
          ...needs.map((u) =>
            h(
              'div',
              { class: 'need-row' },
              unitChip(ctx, u, { big: true }),
              h('span', { class: 'need-name' }, unitName(u, s)),
              h('button', {
                class: 'btn teach',
                type: 'button',
                onclick: () => {
                  ctx.update(`Learned ${unitLabel(u, s)}`, (ch) => ch.known.push(u));
                  close();
                },
                text: `Teach it`,
              }),
            ),
          ),
        )
      : h('p', { class: 'sheet-ok' }, sight ? `${ctx.child.name} knows this word by sight.` : `${ctx.child.name} can sound out this word.`),
    h(
      'div',
      { class: 'sheet-actions' },
      h('button', {
        class: 'btn ghost',
        type: 'button',
        onclick: () => {
          ctx.update(sight ? `Removed sight word ${t.text}` : `Knows ${t.text} by sight`, (ch) => {
            if (sight) ch.sight = ch.sight.filter((w) => w !== t.key);
            else ch.sight.push(t.key);
          });
          close();
        },
        text: sight ? 'No longer known by sight' : `${ctx.child.name} knows the whole word by sight`,
      }),
    ),
  );
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  document.body.append(dlg);
  dlg.showModal();
}
