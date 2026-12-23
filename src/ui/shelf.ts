// Stop 3: the books this child can read today, from the whole library.
import { h, pct, svg } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { shelf, type BookStat, type Band } from '../engine/library.ts';
import { bandPill, levelText } from './look.ts';

let filter: Band | 'all' = 'all';

function bar(share: number): SVGElement {
  const w = 160;
  const x = Math.max(0, Math.min(1, share)) * w;
  return svg(
    'svg',
    { viewBox: `0 0 ${w} 12`, width: w, height: 12, class: 'bar', 'aria-hidden': 'true' },
    svg('rect', { x: 0, y: 3, width: w, height: 6, rx: 3, class: 'bar-bg' }),
    svg('rect', { x: 0, y: 3, width: x, height: 6, rx: 3, class: 'bar-fg' }),
    svg('line', { x1: w * 0.9, x2: w * 0.9, y1: 0, y2: 12, class: 'bar-tick' }),
    svg('line', { x1: w * 0.95, x2: w * 0.95, y1: 0, y2: 12, class: 'bar-tick' }),
  );
}

export function shelfView(ctx: Ctx): HTMLElement {
  const sh = shelf(ctx.lib, ctx.sets());
  const count = (b: Band) => sh.filter((x) => x.band === b).length;
  const name = ctx.child.name;
  const rows = sh.filter((x) => filter === 'all' || x.band === filter);
  const l1 = sh.filter((x) => x.book.level === '1');
  const l1NotYet = l1.filter((x) => x.band === 'notyet').length;
  const higherEasy = sh.filter((x) => x.book.level && x.book.level !== '1' && x.band !== 'notyet').length;

  const tab = (k: Band | 'all', label: string) =>
    h('button', { class: 'tab' + (filter === k ? ' on' : ''), type: 'button', 'aria-pressed': String(filter === k), onclick: () => ((filter = k), ctx.redraw()) }, label);

  const row = (x: BookStat) =>
    h(
      'li',
      { class: 'shelf-row' },
      h('a', { class: 'shelf-title', href: `#/look/${x.book.id}/1`, lang: ctx.lang }, x.book.title),
      h('span', { class: 'shelf-level muted small' }, levelText(x.book)),
      h('span', { class: 'shelf-bar' }, bar(x.share), h('span', { class: 'shelf-pct' }, pct(x.share))),
      bandPill(x.band, true),
      h('span', { class: 'shelf-words muted small' }, `${x.total} words`),
    );

  return h(
    'div',
    { class: 'shelf' },
    h(
      'section',
      { class: 'card' },
      h('h2', null, `${name}'s shelf`),
      h('p', { class: 'muted' }, `Every one of the ${ctx.lib.books.length} open ${ctx.lib.script.language} books on this site, sorted by the share of words ${name} can sound out today.`),
      h(
        'div',
        { class: 'shelf-sum' },
        h('div', null, h('strong', { class: 'sum-num' }, String(count('easy'))), h('span', null, 'easy now (95% or more)')),
        h('div', null, h('strong', { class: 'sum-num' }, String(count('help'))), h('span', null, 'with help (90 to 94%)')),
        h('div', null, h('strong', { class: 'sum-num' }, String(count('notyet'))), h('span', null, 'not yet (under 90%)')),
      ),
      l1.length
        ? h(
            'p',
            { class: 'note' },
            `The publisher's level and ${name}'s band often disagree: ${l1NotYet} of the ${l1.length} books labelled Level 1 are not yet right for ${name}, while ${higherEasy} books labelled Level 2 or higher are.`,
          )
        : null,
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Show' }, tab('all', 'All'), tab('easy', 'Easy now'), tab('help', 'With help'), tab('notyet', 'Not yet')),
    ),
    h('ul', { class: 'shelf-list card' }, ...(rows.length ? rows.map(row) : [h('li', { class: 'muted pad' }, 'No books in this group yet.')])),
    historyCard(ctx),
  );
}

function historyCard(ctx: Ctx): HTMLElement | null {
  const hist = ctx.child.history.filter((x) => x.what);
  if (hist.length < 1) return null;
  const pts = hist.slice(-30);
  const W = 520;
  const H = 120;
  const max = Math.max(...pts.map((p) => p.at90), 1);
  const step = pts.length > 1 ? W / (pts.length - 1) : 0;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${(H - (p.at90 / max) * (H - 10)).toFixed(1)}`).join(' ');
  return h(
    'section',
    { class: 'card history' },
    h('h3', null, `${ctx.child.name}'s progress on this device`),
    h('p', { class: 'muted small' }, 'Books at 90% or more after each change.'),
    pts.length > 1
      ? svg('svg', { viewBox: `-6 -6 ${W + 12} ${H + 12}`, class: 'spark', role: 'img', 'aria-label': 'Books at 90% or more over time' }, svg('path', { d: path, class: 'spark-line' }), ...pts.map((p, i) => svg('circle', { cx: i * step, cy: H - (p.at90 / max) * (H - 10), r: 3.5, class: 'spark-dot' })))
      : null,
    h(
      'ol',
      { class: 'hist-list small' },
      ...hist
        .slice(-8)
        .reverse()
        .map((x) => h('li', null, h('span', { class: 'muted' }, new Date(x.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })), ' ', x.what, h('span', { class: 'muted' }, ` → ${x.at90} books at 90%+`))),
    ),
  );
}
