// Stop 1: tell Sound Out which signs the child knows.
import { h, download, toast } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { PRESETS, presetUnits, baseUnits, checkOrder, chartRank } from '../engine/library.ts';
import { unitKind, unitLabel, type UnitKind } from '../engine/segment.ts';
import { exportChild, importChild, newId } from '../state.ts';
import { unitChip } from './words.ts';

const GROUPS: { kind: UnitKind; title: string; native: (ctx: Ctx) => string }[] = [
  { kind: 'vowel', title: 'Vowels', native: (c) => c.lib.script.words.vowel },
  { kind: 'letter', title: 'Letters', native: (c) => c.lib.script.words.letter },
  { kind: 'sign', title: 'Vowel signs', native: (c) => c.lib.script.words.sign },
  { kind: 'mark', title: 'Marks', native: (c) => c.lib.script.words.mark },
  { kind: 'phala', title: 'Ra and ya signs', native: (c) => ({ bn: 'রেফ ও ফলা', hi: 'रेफ और र', mr: 'र्, ्र' }[c.lang]) },
  { kind: 'joined', title: 'Joined letters', native: (c) => c.lib.script.words.joined },
];

let showAllJoined = false;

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
    if (g.kind === 'vowel' || g.kind === 'letter' || g.kind === 'sign' || g.kind === 'mark') units.sort((a, b) => chartRank(lib.script, a) - chartRank(lib.script, b));
    else units.sort((a, b) => (lib.unitFreq.get(b) || 0) - (lib.unitFreq.get(a) || 0));
    const total = units.length;
    let shown = units;
    if (g.kind === 'joined' && !showAllJoined) shown = units.slice(0, 40);
    const nKnown = units.filter((u) => known.has(u)).length;
    return h(
      'section',
      { class: 'sign-group' },
      h('div', { class: 'group-head' }, h('h3', null, g.title, ' ', h('span', { class: 'native', lang: ctx.lang }, g.native(ctx))), h('span', { class: 'muted small' }, `${nKnown} of ${total} known`)),
      g.kind === 'joined' ? h('p', { class: 'muted small' }, 'Most used first, counted in the books on this site.') : null,
      h('div', { class: 'chips' }, ...shown.map((u) => unitChip(ctx, u, { known: known.has(u), onClick: () => toggle(u) }))),
      g.kind === 'joined' && total > 40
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

  const sightInput = h('input', { type: 'text', lang: ctx.lang, placeholder: { bn: 'যেমন: বন্ধু', hi: 'जैसे: क्या', mr: 'उदा.: मित्र' }[ctx.lang], 'aria-label': 'Add a sight word' }) as HTMLInputElement;
  const addSight = () => {
    const words = sightInput.value.normalize('NFC').split(/[\s,;।]+/).map((w) => w.trim()).filter(Boolean);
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
      ctx.child.sample ? h('p', { class: 'note' }, `${name} is a made-up child for trying Sound Out. Change anything, or add your own child below.`) : null,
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
                  const c = { id: newId(), name: 'New child', sample: false, known: [...presetUnits(lib, 'start')], sight: [], history: [] };
                  ctx.store.children[ctx.lang].push(c);
                  ctx.store.active[ctx.lang] = c.id;
                  ctx.update('Added a child, starting from "Just started"', () => {});
                } else {
                  ctx.store.active[ctx.lang] = v;
                  ctx.update('', () => {});
                }
              },
            },
            ...children.map((c) => h('option', { value: c.id, selected: c.id === ctx.child.id }, c.name + (c.sample ? ' (made up)' : ''))),
            h('option', { value: '__new' }, '+ Add a child'),
          ),
        ),
      ),
      h('p', { class: 'muted' }, `Start from a common point, then tap the signs to match ${name}. Or run the quick check with ${name} beside you.`),
      h(
        'div',
        { class: 'presets' },
        ...PRESETS.map((p) =>
          h(
            'button',
            {
              class: 'preset',
              type: 'button',
              onclick: () =>
                ctx.update(`Set to "${p.label}"`, (c) => {
                  c.known = [...presetUnits(lib, p.key)];
                }),
            },
            h('strong', null, p.label),
            h('span', { class: 'muted small' }, p.note),
          ),
        ),
        h('button', { class: 'preset primary', type: 'button', onclick: () => ctx.go('#/check') }, h('strong', null, 'Quick check'), h('span', { class: 'small' }, `Show ${name} one sign at a time and tap what happens`)),
      ),
      h('p', { class: 'count-line' }, h('strong', null, String(known.size)), ` signs known · ${ctx.child.sight.length} sight word${ctx.child.sight.length === 1 ? '' : 's'}`),
    ),
    ...sections,
    h(
      'section',
      { class: 'sign-group' },
      h('div', { class: 'group-head' }, h('h3', null, 'Words known by sight')),
      h('p', { class: 'muted small' }, `Some words are learned whole before their signs. Words added here count as readable for ${name}.`),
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
      h('p', { class: 'muted small' }, `${name}'s list is saved in this browser only. Nothing is sent to a server. Save it as a file to move it to another device or to share it with a teacher.`),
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
      if (unitKind(u) !== 'joined') break;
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
      h('p', null, `Sit with ${name}. Sound Out shows one sign at a time, the ones met most often in books first. Ask ${name} to say it. Tap what happened. Vowel signs are shown on a letter, as they appear in words.`),
      h('p', { class: 'muted' }, 'It stops by itself after five joined letters in a row are not known yet. You can stop at any time; what was tapped is kept.'),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: () => ((state.started = true), (state.onlyJoined = false), (state.order = null), ctx.redraw()) }, 'Check every sign'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => ((state.started = true), (state.onlyJoined = true), (state.order = null), ctx.redraw()) }, 'Only joined letters and ra/ya signs'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => ctx.go('#/tell') }, 'Back'),
      ),
    );
  }
  if (done) {
    return h(
      'div',
      { class: 'check card' },
      h('h2', null, 'Check finished'),
      h('p', null, `${name} read ${state.yes.length} of the ${state.yes.length + state.no.length} signs shown.`),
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
    h('p', { class: 'muted' }, `Sign ${state.i + 1} of up to ${order.length} · ${state.yes.length} read so far · it stops early after five joined letters in a row are not known`),
    h('div', { class: 'check-glyph', lang: ctx.lang }, unitLabel(u, lib.script)),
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
