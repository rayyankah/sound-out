// Stop 3: the books this child can read today, from the whole library.
import { h, pct, svg } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { planFor, shelf, type BookStat, type Band } from '../engine/library.ts';
import { unitLabel } from '../engine/segment.ts';
import type { ChildRecord } from '../state.ts';
import { bandPill, levelText, coverEl } from './look.ts';
import { shareCard } from './share.ts';

let filter: Band | 'all' = 'all';

// A book without a cover shows the first written syllable of its title, so the row never looks broken.
function firstLetter(title: string): string {
  const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const first = seg ? seg.segment(title.trim())[Symbol.iterator]().next().value?.segment : undefined;
  return first || title.trim().charAt(0);
}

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

let group: string[] = [];
let groupOpen = false;

type Row = BookStat & { lowest?: string };

/** A shelf for several children: each book is as easy as it is for the child it is hardest for. */
function groupShelf(ctx: Ctx, kids: ChildRecord[]): Row[] {
  const per = kids.map((k) => ({ name: k.name, stats: new Map(shelf(ctx.lib, { known: new Set(k.known), sight: new Set(k.sight) }).map((s) => [s.book.id, s])) }));
  return ctx.lib.books
    .map((b) => {
      let worst = per[0].stats.get(b.id)!;
      let who = per[0].name;
      for (const p of per.slice(1)) {
        const s = p.stats.get(b.id)!;
        if (s.share < worst.share) [worst, who] = [s, p.name];
      }
      return { ...worst, lowest: who };
    })
    .sort((a, b) => b.share - a.share || b.total - a.total || (a.book.id < b.book.id ? -1 : 1));
}

export function shelfView(ctx: Ctx): HTMLElement {
  const kids = ctx.store.children[ctx.lang];
  group = group.filter((id) => kids.some((k) => k.id === id));
  const inGroup = group.length >= 2;
  const members = kids.filter((k) => group.includes(k.id));
  const sh: Row[] = inGroup ? groupShelf(ctx, members) : shelf(ctx.lib, ctx.sets());
  const count = (b: Band) => sh.filter((x) => x.band === b).length;
  const name = inGroup ? members.map((m) => m.name).join(', ').replace(/, ([^,]*)$/, ' and $1') : ctx.child.name;

  const groupBox = h(
    'div',
    { class: 'group-box' },
    kids.length < 2
      ? h('p', { class: 'muted small' }, 'Teaching a group? Add each child on step 1, and you can choose books here that suit all of them.')
      : h(
          'details',
          { open: groupOpen || inGroup, ontoggle: (e: Event) => (groupOpen = (e.target as HTMLDetailsElement).open) },
          h('summary', null, inGroup ? `Shelf for a group of ${members.length}` : 'Choose books for a group of children'),
          h('p', { class: 'muted small' }, 'Each book is judged by the child who would find it hardest.'),
          h(
            'div',
            { class: 'checks' },
            ...kids.map((k) =>
              h(
                'label',
                { class: 'check-item' },
                h('input', {
                  type: 'checkbox',
                  checked: group.includes(k.id),
                  onchange: (e: Event) => {
                    const on = (e.target as HTMLInputElement).checked;
                    group = on ? [...group, k.id] : group.filter((x) => x !== k.id);
                    groupOpen = true;
                    ctx.redraw();
                  },
                }),
                ` ${k.name}${k.sample ? ' (made up)' : ''}`,
              ),
            ),
          ),
        ),
  );
  const rows = sh.filter((x) => filter === 'all' || x.band === filter);
  const l1 = sh.filter((x) => x.book.level === '1');
  const l1NotYet = l1.filter((x) => x.band === 'notyet').length;
  const higherEasy = sh.filter((x) => x.book.level && x.book.level !== '1' && x.band !== 'notyet').length;

  const tab = (k: Band | 'all', label: string) =>
    h('button', { class: 'tab' + (filter === k ? ' on' : ''), type: 'button', 'aria-pressed': String(filter === k), onclick: () => ((filter = k), ctx.redraw()) }, label);

  // For a book that is too hard, say what it would take instead of only "no".
  const away = (x: Row) => {
    if (x.band !== 'notyet' || inGroup) return bandPill(x.band, true);
    const plan = planFor(ctx.lib, x.book, ctx.sets());
    const s = ctx.lib.script;
    return h('span', { class: 'pill b-notyet', title: `Teach ${plan.map((u) => unitLabel(u, s)).join(', ')}` }, `${plan.length} ${plan.length === 1 ? s.term[0] : s.term[1]} away`);
  };

  const row = (x: Row) =>
    h(
      'li',
      { class: 'shelf-row' },
      h('a', { class: 'shelf-cover', href: `#/look/${x.book.id}/1`, tabindex: -1, 'aria-hidden': 'true' }, coverEl(x.book, 'row-cover') || h('span', { class: 'no-cover', lang: ctx.lang }, firstLetter(x.book.title))),
      h('a', { class: 'shelf-title', href: `#/look/${x.book.id}/1` }, h('span', { lang: ctx.lang }, x.book.title), x.book.englishTitle ? h('span', { class: 'shelf-en' }, x.book.englishTitle) : null),
      h('span', { class: 'shelf-level muted small' }, levelText(x.book)),
      h('span', { class: 'shelf-bar' }, bar(x.share), h('span', { class: 'shelf-pct' }, pct(x.share))),
      away(x),
      h('span', { class: 'shelf-words muted small' }, inGroup && x.lowest ? `hardest for ${x.lowest}` : `${x.total} words`),
    );

  return h(
    'div',
    { class: 'shelf' },
    h(
      'section',
      { class: 'card' },
      h('h2', null, inGroup ? `Shelf for ${name}` : `${name}'s shelf`),
      h('p', { class: 'muted' }, `${ctx.lib.books.length} ${ctx.lib.script.language} books, sorted by how much ${inGroup ? 'every child here' : name} can sound out today.`),
      groupBox,
      h(
        'div',
        { class: 'shelf-sum' },
        h('div', null, h('strong', { class: 'sum-num' }, String(count('easy'))), h('span', null, 'easy now, 95% or more')),
        h('div', null, h('strong', { class: 'sum-num' }, String(count('help'))), h('span', null, 'fine with help, 90 to 94%')),
        h('div', null, h('strong', { class: 'sum-num' }, String(count('notyet'))), h('span', null, 'not yet, under 90%')),
      ),
      l1.length && !inGroup
        ? h(
            'p',
            { class: 'note' },
            `${l1NotYet} of the ${l1.length} books labelled Level 1 are too hard for ${name} today.${higherEasy ? ` ${higherEasy} from higher levels are not.` : ''}`,
          )
        : null,
      h(
        'div',
        { class: 'shelf-tools' },
        h('div', { class: 'tabs', role: 'group', 'aria-label': 'Show' }, tab('all', 'All'), tab('easy', 'Easy now'), tab('help', 'With help'), tab('notyet', 'Not yet')),
        h('button', { class: 'btn ghost no-print', type: 'button', onclick: () => window.print() }, inGroup ? 'Print this list' : `Print ${name}'s list`),
      ),
    ),
    h('ul', { class: 'shelf-list card' }, ...(rows.length ? rows.map(row) : [h('li', { class: 'muted pad' }, 'No books here yet.')])),
    inGroup ? null : historyCard(ctx),
    inGroup ? null : shareCard(ctx),
  );
}

function historyCard(ctx: Ctx): HTMLElement | null {
  const hist = ctx.child.history.filter((x) => x.what);
  if (hist.length < 1) return null;
  // The history is stored oldest first. The line starts at zero, so a small gain looks small,
  // and the first and last dots carry their numbers.
  const pts = hist.slice(-30);
  const W = 520;
  const H = 90;
  const max = Math.max(...pts.map((p) => p.at90), 1);
  const step = pts.length > 1 ? W / (pts.length - 1) : 0;
  const y = (v: number) => H - (v / max) * (H - 24);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${y(p.at90).toFixed(1)}`).join(' ');
  const label = (i: number) => svg('text', { x: i * step, y: y(pts[i].at90) - 10, class: 'spark-num', 'text-anchor': i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle' }, String(pts[i].at90));
  return h(
    'section',
    { class: 'card history' },
    h('h3', null, `${ctx.child.name}'s progress`),
    h('p', { class: 'muted small' }, 'How many books suit this child after each change.'),
    pts.length > 2
      ? svg(
          'svg',
          { viewBox: `-6 -6 ${W + 12} ${H + 12}`, class: 'spark', role: 'img', 'aria-label': `Books at 90% or more, from ${pts[0].at90} to ${pts[pts.length - 1].at90}` },
          svg('path', { d: path, class: 'spark-line' }),
          ...pts.map((p, i) => svg('circle', { cx: i * step, cy: y(p.at90), r: 4, class: 'spark-dot' })),
          label(0),
          label(pts.length - 1),
        )
      : null,
    h(
      'ol',
      { class: 'hist-list small' },
      ...hist
        .slice(-8)
        .reverse()
        .map((x) => h('li', null, h('span', { class: 'muted' }, new Date(x.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })), ' ', x.what, h('span', { class: 'muted' }, `: ${x.at90} ${x.at90 === 1 ? 'book' : 'books'}`))),
    ),
  );
}
