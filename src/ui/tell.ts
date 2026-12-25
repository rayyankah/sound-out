// Stop 1: tell Sound Out which signs the child knows.
import { h, download, toast } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { PRESETS, presetSight, presetUnits, wordKey, baseUnits, checkOrder, chartRank } from '../engine/library.ts';
import { unitKind, unitLabel, unitName, type UnitKind } from '../engine/segment.ts';
import { exportChild, importChild, newId } from '../state.ts';
import { unitChip } from './words.ts';

const GROUPS: { kind: UnitKind; title: string; native: (ctx: Ctx) => string }[] = [
  { kind: 'vowel', title: 'Vowels', native: (c) => c.lib.script.words.vowel },
  { kind: 'letter', title: 'Letters', native: (c) => c.lib.script.words.letter },
  { kind: 'sign', title: 'Vowel signs', native: (c) => c.lib.script.words.sign },
  { kind: 'mark', title: 'Marks', native: (c) => c.lib.script.words.mark },
  { kind: 'phala', title: 'Ra and ya signs', native: (c) => (c.lang === 'bn' ? 'রেফ ও ফলা' : c.lang === 'hi' ? 'रेफ और र' : 'र्, ्र') },
  { kind: 'pair', title: 'Letters that work together', native: () => '' },
  { kind: 'team', title: 'Vowel spellings', native: () => '' },
  { kind: 'blend', title: 'Blends', native: () => '' },
  { kind: 'other', title: 'Letters with another sound', native: () => '' },
  { kind: 'joined', title: 'Joined letters', native: (c) => c.lib.script.words.joined },
];

let showAllJoined = false;
const long = (k: UnitKind) => k === 'joined' || k === 'other';

export function tellView(ctx: Ctx): HTMLElement {
  const known = new Set(ctx.child.known);
  const lib = ctx.lib;
  const all = new Set([...baseUnits(lib.script), ...lib.units]);
  const name = ctx.child.name;

  const toggle = (u: string) => {
    const has = known.has(u);
    ctx.update(has ? `Unmarked ${unitLabel(u, lib.script)}` : `Learned ${unitLabel(u, lib.script)}`, (c) => {
      if (has) c.known = c.known.filter((x) => x !== u);
      else c.known.push(u);
    });
  };

  const sections = GROUPS.map((g) => {
    let units = [...all].filter((u) => unitKind(u) === g.kind);
    // Order: letters and vowels in chart order, the rest by how often they appear in the books.
    if (!units.length) return null;
    if (g.kind === 'vowel' || g.kind === 'letter' || g.kind === 'sign' || g.kind === 'mark') units.sort((a, b) => chartRank(lib.script, a) - chartRank(lib.script, b));
    else units.sort((a, b) => (lib.unitFreq.get(b) || 0) - (lib.unitFreq.get(a) || 0));
    const total = units.length;
    let shown = units;
    if (long(g.kind) && !showAllJoined) shown = units.slice(0, 40);
    const nKnown = units.filter((u) => known.has(u)).length;
    return h(
      'section',
      { class: 'sign-group' },
      h('div', { class: 'group-head' }, h('h3', null, g.title, ' ', lib.script.latin ? null : h('span', { class: 'native', lang: ctx.lang }, g.native(ctx))), h('span', { class: 'muted small' }, `${nKnown} of ${total} known`)),
      long(g.kind) ? h('p', { class: 'muted small' }, 'Most used first.') : null,
      h('div', { class: 'chips' }, ...shown.map((u) => unitChip(ctx, u, { known: known.has(u), onClick: () => toggle(u), label: g.kind === 'pair' || g.kind === 'team' || g.kind === 'other' ? unitName(u, lib.script).replace('as in ', '').replace('silent, ', 'silent: ') : undefined }))),
      long(g.kind) && total > 40
        ? h('button', { class: 'btn ghost small-btn', type: 'button', onclick: () => ((showAllJoined = !showAllJoined), ctx.redraw()) }, showAllJoined ? 'Show the 40 most used' : `Show all ${total}`)
        : null,
    );
  });

  const nameInput = h('input', {
    type: 'text',
    value: ctx.child.name,
    maxlength: 40,
    'aria-label': 'Name or nickname',
    onchange: (e: Event) => {
      const v = (e.target as HTMLInputElement).value.trim().slice(0, 40) || 'This child';
      ctx.update(`Renamed to ${v}`, (c) => {
        c.name = v;
        c.sample = false;
      });
    },
  });

  const sightInput = h('input', { type: 'text', lang: ctx.lang, placeholder: { en: 'because', es: 'hay', bn: 'বন্ধু', hi: 'क्या', mr: 'मित्र' }[ctx.lang], 'aria-label': 'Add a sight word' }) as HTMLInputElement;
  const addSight = () => {
    const words = wordKey(sightInput.value.normalize('NFC')).split(/[\s,;।]+/).map((w) => w.trim()).filter(Boolean);
    if (!words.length) return;
    ctx.update(`Knows ${words.join(', ')} by sight`, (c) => {
      for (const w of words) if (!c.sight.includes(w)) c.sight.push(w);
    });
  };

  const children = ctx.store.children[ctx.lang];
  const fileInput = h('input', {
    type: 'file',
    accept: '.json,application/json',
    class: 'visually-hidden',
    onchange: async (e: Event) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      if (f.size > 2_000_000) return toast('That file is too large to be a Sound Out list.');
      const r = importChild(await f.text());
      if (typeof r === 'string') return toast(r);
      ctx.store.children[r.lang].push(r.child);
      ctx.store.active[r.lang] = r.child.id;
      if (r.lang !== ctx.lang) await ctx.setLang(r.lang);
      ctx.update(`Opened a saved list`, () => {});
      toast(`Opened ${r.child.name}'s list.`);
    },
  }) as HTMLInputElement;

  return h(
    'div',
    { class: 'tell' },
    h(
      'section',
      { class: 'card tell-head' },
      h('h2', null, `What does ${name} know?`),
      ctx.child.sample ? h('p', { class: 'note' }, `${name} is made up, so you can change anything here. To set up a real child, choose "Add a child".`) : null,
      h(
        'div',
        { class: 'tell-row' },
        h('label', { class: 'field' }, h('span', null, 'Name or nickname'), nameInput),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Child'),
          h(
            'select',
            {
              onchange: (e: Event) => {
                const v = (e.target as HTMLSelectElement).value;
                if (v === '__new') {
                  const c = { id: newId(), name: 'New child', sample: false, known: [...presetUnits(lib, 'start')], sight: presetSight(ctx.lang, 'start'), history: [] };
                  ctx.store.children[ctx.lang].push(c);
                  ctx.store.active[ctx.lang] = c.id;
                  ctx.update('Added', () => {});
                } else {
                  ctx.store.active[ctx.lang] = v;
                  ctx.update('', () => {});
                }
              },
            },
            ...children.map((c) => h('option', { value: c.id, selected: c.id === ctx.child.id }, c.name + (c.sample ? ' (made up)' : ''))),
            h('option', { value: '__new' }, 'Add a child'),
          ),
        ),
      ),
      h('p', { class: 'muted' }, `Pick the closest stage, then tap to correct it. With ${name} beside you, the quick check is faster.`),
      h(
        'div',
        { class: 'presets' },
        ...PRESETS[ctx.lang].map((p) =>
          h(
            'button',
            {
              class: 'preset',
              type: 'button',
              onclick: () =>
                ctx.update(`Set to "${p.label}"`, (c) => {
                  c.known = [...presetUnits(lib, p.key)];
                  if (ctx.lang === 'en') c.sight = presetSight(ctx.lang, p.key);
                }),
            },
            h('strong', null, p.label),
            h('span', { class: 'muted small' }, p.note),
          ),
        ),
        h('button', { class: 'preset primary', type: 'button', onclick: () => ctx.go('#/check') }, h('strong', null, 'Quick check'), h('span', { class: 'small' }, `Show ${name} one ${lib.script.term[0]} at a time`)),
      ),
      h('p', { class: 'count-line' }, h('strong', null, String(known.size)), ` ${lib.script.term[1]} known · ${ctx.child.sight.length} sight word${ctx.child.sight.length === 1 ? '' : 's'}`),
    ),
    ...sections,
    h(
      'section',
      { class: 'sign-group' },
      h('div', { class: 'group-head' }, h('h3', null, 'Words known by sight')),
      h('p', { class: 'muted small' }, `Whole words ${name} recognises, like a name or "the". They count as readable.`),
      h('div', { class: 'sight-add' }, sightInput, h('button', { class: 'btn', type: 'button', onclick: addSight }, 'Add')),
      h(
        'div',
        { class: 'chips' },
        ...ctx.child.sight.map((w) =>
          h('button', { class: 'chip known', type: 'button', lang: ctx.lang, title: 'Remove', onclick: () => ctx.update(`Removed sight word ${w}`, (c) => (c.sight = c.sight.filter((x) => x !== w))) }, h('span', { class: 'glyph' }, w), h('span', { class: 'chip-label' }, '×')),
        ),
      ),
    ),
    h(
      'section',
      { class: 'card keep' },
      h('h3', null, 'Keep this list'),
      h('p', { class: 'muted small' }, `${name}'s list is saved only in this browser. Save it as a file to move it to another device.`),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => download(`sound-out-${ctx.child.name.replace(/[^\w-]+/g, '_')}.json`, exportChild(ctx.child, ctx.lang)) }, 'Save as a file'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => fileInput.click() }, 'Open a saved file'),
        fileInput,
      ),
    ),
  );
}

/** The quick check: one sign at a time, the adult taps what the child did. */
export function checkView(ctx: Ctx, state: CheckState): HTMLElement {
  const lib = ctx.lib;
  const order = state.order || (state.order = state.onlyJoined ? checkOrder(lib).filter((u) => ['joined', 'phala'].includes(unitKind(u))) : checkOrder(lib));
  const name = ctx.child.name;
  const finish = () => {
    const keep = state.onlyJoined ? ctx.child.known.filter((u) => !['joined', 'phala'].includes(unitKind(u))) : [];
    const learned = [...new Set([...keep, ...state.yes])];
    ctx.update(`Quick check: ${state.yes.length} read, ${state.no.length} not yet`, (c) => (c.known = learned));
    resetCheck();
    ctx.go('#/look');
  };
  // Stop asking about joined letters after five misses in a row: rarer ones will not be known.
  const joinedMissRun = (() => {
    let n = 0;
    for (let i = state.log.length - 1; i >= 0; i--) {
      const [u, ok] = state.log[i];
      if (!['joined', 'other'].includes(unitKind(u))) break;
      if (ok) break;
      n++;
    }
    return n;
  })();
  const done = state.i >= order.length || joinedMissRun >= 5;
  if (!state.started) {
    return h(
      'div',
      { class: 'check card' },
      h('h2', null, 'Quick check'),
      h('p', null, `Sit with ${name}. You'll see one ${lib.script.term[0]} at a time, the most used first. Ask ${name} to say it, and tap what happened.`),
      h('p', { class: 'muted' }, 'You can stop at any time and keep what you tapped.'),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: () => ((state.started = true), (state.onlyJoined = false), (state.order = null), ctx.redraw()) }, 'Start'),
        lib.script.latin ? null : h('button', { class: 'btn ghost', type: 'button', onclick: () => ((state.started = true), (state.onlyJoined = true), (state.order = null), ctx.redraw()) }, 'Only joined letters'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => ctx.go('#/tell') }, 'Back'),
      ),
    );
  }
  if (done) {
    return h(
      'div',
      { class: 'check card' },
      h('h2', null, 'Check finished'),
      h('p', null, `${name} read ${state.yes.length} of the ${state.yes.length + state.no.length} ${lib.script.term[1]} shown.`),
      h('button', { class: 'btn', type: 'button', onclick: finish }, `Save and see ${name}'s books`),
    );
  }
  const u = order[state.i];
  const answer = (ok: boolean | null) => {
    if (ok === true) state.yes.push(u);
    if (ok === false) state.no.push(u);
    if (ok !== null) state.log.push([u, ok]);
    state.i++;
    ctx.redraw();
  };
  return h(
    'div',
    { class: 'check card' },
    h('p', { class: 'muted' }, `${state.i + 1} of up to ${order.length} · ${state.yes.length} read so far`),
    h('div', { class: 'check-glyph', lang: ctx.lang }, unitLabel(u, lib.script)),
    lib.script.latin && unitKind(u) !== 'letter' ? h('p', { class: 'center muted' }, `For you: ${unitName(u, lib.script)}`) : null,
    h('p', { class: 'center' }, `Can ${name} say this?`),
    h(
      'div',
      { class: 'check-btns' },
      h('button', { class: 'btn big', type: 'button', onclick: () => answer(true) }, 'Read it'),
      h('button', { class: 'btn ghost big', type: 'button', onclick: () => answer(false) }, 'Not yet'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => answer(null) }, 'Skip'),
    ),
    h('button', { class: 'link-btn', type: 'button', onclick: finish }, 'Stop here and save'),
  );
}

export interface CheckState {
  started: boolean;
  onlyJoined: boolean;
  order: string[] | null;
  i: number;
  yes: string[];
  no: string[];
  log: [string, boolean][];
}

export const check: CheckState = { started: false, onlyJoined: false, order: null, i: 0, yes: [], no: [], log: [] };
export function resetCheck() {
  Object.assign(check, { started: false, onlyJoined: false, order: null, i: 0, yes: [], no: [], log: [] });
}
