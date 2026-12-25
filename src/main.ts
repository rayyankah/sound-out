import '@fontsource/noto-sans/400.css';
import '@fontsource/noto-sans/600.css';
import '@fontsource/noto-sans-bengali/400.css';
import '@fontsource/noto-sans-bengali/600.css';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/600.css';
import '@fontsource/andika/400.css';
import '@fontsource/andika/700.css';
import './styles.css';

import { h } from './ui/dom.ts';
import type { Ctx } from './ctx.ts';
import { SAMPLE } from './ctx.ts';
import { LANGS, SCRIPTS, type Lang } from './engine/scripts.ts';
import { buildLibrary, presetUnits, presetSight, shelf, type Library, type RawLibrary, type Book } from './engine/library.ts';
import { loadEnglish } from './engine/latin.ts';
import { loadStore, saveStore, newId, type ChildRecord } from './state.ts';
import { lookView } from './ui/look.ts';
import { tellView, checkView, check } from './ui/tell.ts';
import { shelfView } from './ui/shelf.ts';
import { nextView } from './ui/next.ts';
import { practiseView } from './ui/practise.ts';
import { evidenceView } from './ui/evidence.ts';
import { importView, childFrom } from './ui/share.ts';

const app = document.getElementById('app')!;
const libs: Partial<Record<Lang, Library>> = {};
let measure: any = null;
const store = loadStore();
let pasted: Book | null = null;
let saveWarned = false;

async function getLib(lang: Lang): Promise<Library> {
  if (libs[lang]) return libs[lang]!;
  const [r, words] = await Promise.all([fetch(`./data/${lang}.json`), lang === 'en' ? fetch('./data/en-words.json') : null]);
  if (words) {
    if (!words.ok) throw new Error(`The English word list could not be loaded (${words.status}).`);
    loadEnglish(await words.json());
  }
  if (!r.ok) throw new Error(`The ${SCRIPTS[lang].language} books could not be loaded (${r.status}).`);
  const raw = (await r.json()) as RawLibrary;
  libs[lang] = buildLibrary(raw);
  return libs[lang]!;
}

function activeChild(lang: Lang, lib: Library): ChildRecord {
  const list = store.children[lang];
  let c = list.find((x) => x.id === store.active[lang]);
  if (!c) {
    c = list[0];
    if (!c) {
      c = { id: newId(), name: SAMPLE[lang].name, sample: true, known: [...presetUnits(lib, 'class1')], sight: presetSight(lang, 'class1'), history: [] };
      list.push(c);
    }
    store.active[lang] = c.id;
  }
  return c;
}

function counts(lib: Library, c: ChildRecord) {
  const sh = shelf(lib, { known: new Set(c.known), sight: new Set(c.sight) });
  return { at90: sh.filter((x) => x.share >= 0.9).length, at95: sh.filter((x) => x.share >= 0.95).length };
}

function makeCtx(lang: Lang, lib: Library): Ctx {
  const child = activeChild(lang, lib);
  if (child.history.length === 0) child.history.push({ t: new Date().toISOString(), what: 'Started', ...counts(lib, child) });
  const ctx: Ctx = {
    lang,
    lib,
    measure,
    store,
    child,
    sets: () => ({ known: new Set(ctx.child.known), sight: new Set(ctx.child.sight) }),
    update(what, mut) {
      mut(ctx.child);
      const fresh = activeChild(lang, lib);
      ctx.child = fresh;
      if (what) fresh.history.push({ t: new Date().toISOString(), what, ...counts(lib, fresh) });
      if (fresh.history.length > 500) fresh.history.splice(0, fresh.history.length - 500);
      if (!saveStore(store) && !saveWarned) {
        saveWarned = true;
        alert('This browser is not letting Sound Out save. The list works for this visit only. Use "Save as a file" on the first step to keep it.');
      }
      render();
    },
    go(hash) {
      if (location.hash === hash) render();
      else location.hash = hash;
    },
    async setLang(l) {
      store.lang = l;
      saveStore(store);
      pasted = null;
      await render(true);
    },
    get pasted() {
      return pasted;
    },
    setPasted(b) {
      pasted = b;
    },
    redraw: () => render(),
  };
  return ctx;
}

const STEPS = [
  { key: 'tell', n: 1 },
  { key: 'look', n: 2 },
  { key: 'shelf', n: 3 },
  { key: 'next', n: 4 },
  { key: 'practise', n: 5 },
];

function header(ctx: Ctx, route: string) {
  const name = ctx.child.name;
  const labels: Record<string, string> = { tell: `What ${name} knows`, look: 'Look at a book', shelf: `${name}'s shelf`, next: `Next ${ctx.lib.script.term[0]}`, practise: 'Practice card' };
  return h(
    'header',
    { class: 'top' },
    h(
      'div',
      { class: 'top-row' },
      h('a', { class: 'brand', href: '#/look' }, h('span', { class: 'brand-name' }, 'Sound Out'), h('span', { class: 'brand-line' }, 'Which words can this child sound out?')),
      h(
        'div',
        { class: 'child-bar' },
        h('span', null, h('strong', null, name), ctx.child.sample ? h('span', { class: 'muted' }, ' (made up)') : null, h('span', { class: 'muted' }, ` knows ${ctx.child.known.length} ${ctx.lib.script.term[1]}`)),
        h('a', { href: '#/tell', class: 'small' }, ctx.child.sample ? 'Add a child' : 'Change'),
      ),
      h(
        'label',
        { class: 'lang' },
        h('span', null, 'Books in'),
        h('select', { onchange: (e: Event) => ctx.setLang((e.target as HTMLSelectElement).value as Lang) }, ...LANGS.map((l) => h('option', { value: l, selected: ctx.lang === l }, SCRIPTS[l].language))),
      ),
    ),
    h(
      'nav',
      { class: 'steps', 'aria-label': 'Steps' },
      ...STEPS.map((s) => h('a', { class: 'step' + (route === s.key || (route === 'check' && s.key === 'tell') ? ' on' : ''), href: `#/${s.key}` }, h('span', { class: 'step-n' }, String(s.n)), h('span', { class: 'step-l' }, labels[s.key]))),
      h('a', { class: 'step evidence-link' + (route === 'evidence' ? ' on' : ''), href: '#/evidence' }, h('span', { class: 'step-l' }, 'The numbers')),
    ),
  );
}

let rendering = 0;
async function render(scrollTop = false) {
  const my = ++rendering;
  const lang = store.lang;
  let lib: Library;
  try {
    if (!libs[lang]) app.replaceChildren(h('div', { class: 'loading' }, h('p', null, `Loading the ${SCRIPTS[lang].language} books…`)));
    lib = await getLib(lang);
    if (!measure) {
      try {
        const r = await fetch('./data/measure.json');
        if (r.ok) measure = await r.json();
      } catch {
        measure = null;
      }
    }
  } catch (e) {
    app.replaceChildren(h('div', { class: 'loading' }, h('h2', null, 'The books did not load'), h('p', null, String((e as Error).message)), h('p', null, 'Check the connection and reload the page. Your lists are saved in this browser and are not lost.'), h('button', { class: 'btn', type: 'button', onclick: () => render() }, 'Try again')));
    return;
  }
  if (my !== rendering) return;
  const ctx = makeCtx(lang, lib);
  document.documentElement.lang = 'en';
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const route = parts[0] || 'look';
  let view: HTMLElement;
  switch (route) {
    case 'tell':
      view = tellView(ctx);
      break;
    case 'check':
      view = checkView(ctx, check);
      break;
    case 'shelf':
      view = shelfView(ctx);
      break;
    case 'next':
      view = nextView(ctx);
      break;
    case 'practise':
      view = practiseView(ctx, parts[1]);
      break;
    case 'evidence':
      view = evidenceView(ctx);
      break;
    case 'import':
      view = importView(ctx, parts.slice(1).join('/'), async (p) => {
        const lib2 = await getLib(p.l);
        const child = childFrom(p, presetUnits(lib2, 'class1'), presetSight(p.l, 'class1'));
        child.history.push({ t: new Date().toISOString(), what: 'Opened from a shared link', ...counts(lib2, child) });
        store.children[p.l].push(child);
        store.active[p.l] = child.id;
        store.lang = p.l;
        saveStore(store);
        location.hash = '#/shelf';
      });
      break;
    default:
      view = lookView(ctx, parts[1], Number(parts[2]) || 1);
  }
  const y = window.scrollY;
  app.replaceChildren(header(ctx, route), h('main', { class: 'main' }, view), footer(ctx));
  window.scrollTo(0, scrollTop ? 0 : y);
}

function footer(ctx: Ctx) {
  return h(
    'footer',
    { class: 'foot small muted' },
    h('p', null, `Books: ${ctx.lib.books.length} open-licensed ${ctx.lib.script.language} stories from ${[...new Set(ctx.lib.books.map((b) => b.origin))].join(' and the ')}, CC BY. Children's lists stay in this browser. After your first visit the site also works offline.`),
    h('p', null, 'Made for ConstructEd 2026 · ', h('a', { href: 'https://github.com/rayyankah/sound-out', target: '_blank', rel: 'noopener' }, 'Code and data')),
  );
}

// Works offline after the first visit: the service worker keeps the app, the books and the fonts.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

let lastRoute = '';
window.addEventListener('hashchange', () => {
  const route = location.hash.replace(/^#\/?/, '').split('/')[0];
  const top = route !== lastRoute || route === 'look';
  lastRoute = route;
  render(top);
});
render();
