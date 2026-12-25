// Stop 2: look at one book through the child's eyes, or listen to her read it.
import { h, pct, tween, toast } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { SAMPLE } from '../ctx.ts';
import { bookStat, shelf, pastedBook, runningRecord, canSoundOut, missingOf, type Book, type RunningRecord, planFor } from '../engine/library.ts';
import { detectLang, scriptOf, SCRIPTS } from '../engine/scripts.ts';
import { joinedParts, unitKind, unitLabel, unitName } from '../engine/segment.ts';
import { pageEl, unitChip, openWord } from './words.ts';
import { shapeEl, shapeMap } from './shapes.ts';

const BAND_TEXT = { easy: 'Easy now', help: 'Fine with help', notyet: 'Too hard for now' } as const;

/** What the made-up child of each language knows. */
const CLASS1 = 'who knows every letter but no joined letters';
const STAGE = { en: 'at the end of the first year of school', es: 'who knows every letter but no blends', hi: CLASS1, bn: CLASS1, mr: CLASS1 } as const;

// What was shown last time, so that the words that just opened can be marked as they change.
const lastShare: Record<string, number> = {};
const lastOk: Record<string, Set<number>> = {};
const lastCount: Record<string, number> = {};

// Listening mode: which book, which word positions were missed, and the result once done.
let listen: { book: string; missed: Set<number>; result: RunningRecord | null; picks: Set<string> } | null = null;

// The page as the child meets it (shapes) or as an adult reads it (underlines).
// Until somebody chooses, a made-up child's book opens in the child's view and a real child's in the adult's.
let childView: boolean | null = null;
// Shapes stay the same while the book is open, so teaching one spelling doesn't redraw the others.
let shapesFor = '';
let shapes = new Map<string, number>();

let justTaught = '';

let showEnglish = localStorage.getItem('soundout.english') !== 'off';

export function bandPill(band: 'easy' | 'help' | 'notyet', short = false) {
  const t = short ? { easy: 'Easy now', help: 'With help', notyet: 'Not yet' }[band] : BAND_TEXT[band];
  return h('span', { class: `pill b-${band}` }, t);
}

export function levelText(b: Book): string {
  if (b.pasted) return 'Your own text';
  return b.level ? `Level ${b.level}` : 'No level given';
}

export function findBook(ctx: Ctx, id: string | undefined): Book {
  if (id === 'pasted' && ctx.pasted) return ctx.pasted;
  return ctx.lib.books.find((b) => b.id === id) || ctx.lib.books.find((b) => b.id === SAMPLE[ctx.lang].book) || ctx.lib.books[0];
}

export function coverEl(b: Book, cls = 'cover'): HTMLElement | null {
  if (!b.cover) return null;
  return h('img', { class: cls, src: b.cover, alt: '', loading: 'lazy', width: 240, height: 129, onerror: (e: Event) => (e.target as HTMLElement).remove() });
}

export function lookView(ctx: Ctx, bookId?: string, pageNo = 1): HTMLElement {
  const book = findBook(ctx, bookId);
  const c = ctx.sets();
  const st = bookStat(ctx.lib, book, c);
  const n = book.pageSegs.length;
  // Short books are shown whole, as a child would leaf through them. Long ones four pages at a time.
  const chunk = book.tokens.length <= 400 && n <= 16 ? n : 4;
  const first = Math.min(Math.max(1, pageNo), n);
  const start = Math.floor((first - 1) / chunk) * chunk + 1;
  const end = Math.min(n, start + chunk - 1);
  const name = ctx.child.name;
  const s = ctx.lib.script;
  if (listen && listen.book !== book.id) listen = null;
  const reading = listen && !listen.result ? listen.missed : null;

  // Which words opened since the last time this book was drawn for this child.
  const key = book.id + '|' + ctx.child.id + '|' + ctx.lang;
  const okNow = new Set<number>();
  for (const ti of book.tokens) if (canSoundOut(ctx.lib.types[ti], c)) okNow.add(ti);
  const lifted = new Set<number>();
  if (lastOk[key]) for (const ti of okNow) if (!lastOk[key].has(ti)) lifted.add(ti);
  const opened = lastCount[key] !== undefined ? st.ok - lastCount[key] : 0;
  lastOk[key] = okNow;
  lastCount[key] = st.ok;

  const bigNum = h('span', { class: 'big-num' }, pct(st.share));
  if (lastShare[key] !== undefined && lastShare[key] !== st.share) {
    const from = lastShare[key];
    queueMicrotask(() => tween(bigNum, from, st.share, pct, 700));
  }
  lastShare[key] = st.share;

  const asChild = childView ?? ctx.child.sample;
  if (shapesFor !== key) {
    shapesFor = key;
    shapes = shapeMap(st.blockers.map(([u]) => u));
  }
  for (const [u] of st.blockers) if (!shapes.has(u)) shapes.set(u, shapes.size);
  if (justTaught && opened === 0) {
    // Some words need two new spellings, so say which one is still in the way.
    const near = ctx.lib.types.find((t, i) => book.tokens.includes(i) && t.units.includes(justTaught) && missingOf(t, c).length > 0);
    if (near) {
      const next = missingOf(near, c)[0];
      queueMicrotask(() => toast(`"${near.text}" still needs ${unitLabel(next, s)}, ${unitName(next, s)}.`));
    }
  }
  justTaught = '';
  if (opened > 0) queueMicrotask(() => toast(`${name} can now sound out ${opened} more word${opened === 1 ? '' : 's'}.`));

  const sh = shelf(ctx.lib, c);
  const at90 = sh.filter((x) => x.share >= 0.9).length;

  // Word positions of the pages on screen.
  const firstPos: number[] = [];
  let p0 = 0;
  for (const segs of book.pageSegs) {
    firstPos.push(p0);
    p0 += segs.filter((x) => x.type >= 0).length;
  }
  const shownPositions: number[] = [];
  for (let p = start; p <= end; p++) {
    const a = firstPos[p - 1];
    const b = p < n ? firstPos[p] : book.tokens.length;
    for (let k = a; k < b; k++) shownPositions.push(k);
  }

  const onWord = (ti: number, pos: number) => {
    if (reading && listen) {
      if (listen.missed.has(pos)) listen.missed.delete(pos);
      else listen.missed.add(pos);
      ctx.redraw();
    } else openWord(ctx, ti);
  };

  const pageNav =
    chunk >= n
      ? null
      : h(
          'div',
          { class: 'page-nav' },
          h('button', { class: 'btn ghost', type: 'button', disabled: start <= 1, onclick: () => ctx.go(`#/look/${book.id}/${start - chunk}`) }, '← Earlier pages'),
          h('span', { class: 'muted' }, `Pages ${start} to ${end} of ${n}`),
          h('button', { class: 'btn ghost', type: 'button', disabled: end >= n, onclick: () => ctx.go(`#/look/${book.id}/${end + 1}`) }, 'Later pages →'),
        );
  const pages = h('div', { class: 'pages' + (book.pics ? ' with-pics' : '') });
  for (let p = start; p <= end; p++) {
    const pic = book.pics?.[p - 1];
    const en = showEnglish ? book.english?.[p - 1] : null;
    pages.append(
      h(
        'div',
        { class: 'page' },
        n > 1 ? h('span', { class: 'page-no', 'aria-label': `Page ${p}` }, String(p)) : h('span'),
        pic ? h('img', { class: 'page-pic', src: pic, alt: '', loading: 'lazy', onerror: (e: Event) => (e.target as HTMLElement).remove() }) : null,
        h('div', { class: 'page-body' }, pageEl(ctx, book.pageSegs[p - 1], { onWord, first: firstPos[p - 1], reading, lifted, shapes: asChild ? shapes : null }), en ? h('p', { class: 'page-en' }, en) : null),
      ),
    );
  }

  const picker = h(
    'select',
    {
      class: 'book-pick',
      'aria-label': 'Choose a book',
      onchange: (e: Event) => ctx.go(`#/look/${(e.target as HTMLSelectElement).value}/1`),
    },
    ...(ctx.pasted ? [h('option', { value: 'pasted', selected: book.id === 'pasted' }, 'Your own text')] : []),
    ...[...ctx.lib.books]
      .sort((a, b) => (a.level || '9').localeCompare(b.level || '9') || a.title.localeCompare(b.title))
      .map((b) => h('option', { value: b.id, selected: b.id === book.id }, `${b.title}${b.englishTitle ? ` (${b.englishTitle})` : ''} · ${levelText(b)}`)),
  );

  // Until the book fits, list the sounds in the order that gets there soonest. After that, whatever is left.
  const plan = planFor(ctx.lib, book, c);
  const inBook = new Map(st.blockers);
  const blockers: [string, number][] = plan.length ? plan.slice(0, 5).map((u) => [u, inBook.get(u) || 0]) : st.blockers.slice(0, 4);
  const term = s.term[0];
  const teach = (u: string) => ((justTaught = u), ctx.update(`Learned ${unitLabel(u, s)}`, (ch) => ch.known.push(u)));
  const blockRow = (u: string, count: number) =>
    h(
      'li',
      null,
      asChild ? h('span', { class: 'chip big shape-chip' }, shapeEl(shapes.get(u) ?? 0)) : unitChip(ctx, u, { big: true }),
      h(
        'div',
        { class: 'blk-text' },
        h('strong', null, s.latin || asChild ? h('span', { class: 'eg', lang: ctx.lang }, unitLabel(u, s), ' ') : null, h('span', { class: s.latin ? 'as-in' : '' }, unitName(u, s)), unitKind(u) === 'joined' ? h('span', { class: 'parts', lang: ctx.lang }, ` ${joinedParts(u, s).join(' + ')}`) : null),
        h('span', { class: 'muted' }, `in ${count} word${count === 1 ? '' : 's'} here`),
      ),
      h('button', { class: 'btn teach', type: 'button', onclick: () => teach(u), 'aria-label': `Teach ${name} the ${term} ${unitLabel(u, s)}, ${unitName(u, s)}`, text: 'Teach it' }),
    );
  const harder = sh.filter((x) => x.band === 'help' && x.book.id !== book.id).slice(0, 3);
  const blockPart = () =>
    blockers.length
      ? [
          h('h3', { class: 'h-small' }, plan.length ? `${plan.length} ${plan.length === 1 ? term : s.term[1]} until this ${book.pasted ? 'text' : 'book'} fits ${name}` : `Still new to ${name} here`),
          h('ul', { class: 'blockers' }, ...blockers.map(([u, k]) => blockRow(u, k))),
          plan.length > blockers.length ? h('p', { class: 'muted small' }, `and ${plan.length - blockers.length} more`) : null,
        ]
      : [
          h('h3', { class: 'h-small' }, `Nothing stops ${name} in this book`),
          harder.length ? h('p', { class: 'muted small' }, `Books a little harder for ${name}:`) : null,
          harder.length ? h('ul', { class: 'mini-books' }, ...harder.map((x) => h('li', null, h('a', { href: `#/look/${x.book.id}/1`, lang: ctx.lang }, x.book.title), h('span', { class: 'muted small' }, ` ${pct(x.share)}`)))) : null,
        ];
  const shelfLine = () => h('p', { class: 'shelf-line' }, h('a', { href: '#/shelf' }, `${at90} of ${ctx.lib.books.length} books`), ` suit ${name} today.`);

  const otherWords = book.pasted ? countOtherWords(book) : 0;
  const statTop = [
    h('p', { class: 'stat-lead' }, `${name} can sound out`),
    h('p', { class: 'stat-num' }, bigNum, h('span', { class: 'stat-of' }, `of the ${st.total} words in this ${book.pasted ? 'text' : 'book'}`)),
    bandPill(st.band),
    otherWords ? h('p', { class: 'muted small' }, `${otherWords} word${otherWords === 1 ? '' : 's'} in another script weren't counted.`) : null,
  ];

  let side: HTMLElement;
  if (listen && !listen.result) {
    const missed = listen.missed.size;
    side = h(
      'aside',
      { class: 'stat-col card listen' },
      h('h3', null, `Listening to ${name} read`),
      h('p', null, `Ask ${name} to read ${start === 1 && end === n ? 'the book' : `pages ${start} to ${end}`} aloud, and tap every word that goes wrong.`),
      h('p', { class: 'listen-count' }, h('strong', null, String(missed)), ` missed of ${shownPositions.length} words`),
      h(
        'div',
        { class: 'row' },
        h('button', {
          class: 'btn',
          type: 'button',
          onclick: () => {
            listen!.result = runningRecord(ctx.lib, book, c, shownPositions, listen!.missed);
            listen!.picks = new Set([...listen!.result.learned.map((x) => '+' + x.unit), ...listen!.result.doubtful.map((x) => '-' + x.unit)]);
            ctx.redraw();
          },
          text: `${name} has finished`,
        }),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => ((listen = null), ctx.redraw()), text: 'Cancel' }),
      ),
    );
  } else if (listen && listen.result) {
    const r = listen.result;
    const pick = (k: string, label: HTMLElement | string, u: string) =>
      h(
        'label',
        { class: 'pick' },
        h('input', { type: 'checkbox', checked: listen!.picks.has(k), onchange: (e: Event) => ((e.target as HTMLInputElement).checked ? listen!.picks.add(k) : listen!.picks.delete(k)) }),
        unitChip(ctx, u),
        h('span', { class: 'small' }, label),
      );
    side = h(
      'aside',
      { class: 'stat-col card listen' },
      h('h3', null, `${name} read ${r.correct} of ${r.total} words`),
      h('p', { class: 'stat-num' }, h('span', { class: 'big-num' }, pct(r.accuracy)), h('span', { class: 'stat-of' }, `read correctly. The list predicted ${pct(r.predicted)}.`)),
      bandPill(r.accuracy >= 0.95 ? 'easy' : r.accuracy >= 0.9 ? 'help' : 'notyet'),
      r.learned.length ? h('p', { class: 'small pick-head' }, `${name} read these, so add them to the list:`) : null,
      ...r.learned.slice(0, 6).map((x) => pick('+' + x.unit, h('span', null, 'in ', h('span', { lang: ctx.lang }, x.words.join(', '))), x.unit)),
      r.doubtful.length ? h('p', { class: 'small pick-head' }, `${name} missed these every time, so take them off:`) : null,
      ...r.doubtful.slice(0, 6).map((x) => pick('-' + x.unit, h('span', null, 'in ', h('span', { lang: ctx.lang }, x.words.join(', '))), x.unit)),
      !r.learned.length && !r.doubtful.length ? h('p', { class: 'small' }, `This matches ${name}'s list, so nothing needs to change.`) : null,
      r.missedWords.length ? h('p', { class: 'small muted' }, `Missed: `, h('span', { lang: ctx.lang }, [...new Set(r.missedWords)].slice(0, 12).join(', ')), r.doubtful.length ? '' : `. ${name} read the same ${s.term[1]} correctly in other words, so these may be slips.`) : null,
      h(
        'div',
        { class: 'row' },
        h('button', {
          class: 'btn',
          type: 'button',
          onclick: () => {
            const add = [...listen!.picks].filter((k) => k[0] === '+').map((k) => k.slice(1));
            const del = new Set([...listen!.picks].filter((k) => k[0] === '-').map((k) => k.slice(1)));
            const title = book.pasted ? 'a pasted text' : `“${book.title}”`;
            ctx.update(`Read ${title} aloud: ${pct(r.accuracy)} correct (expected ${pct(r.predicted)})`, (ch) => {
              ch.known = [...new Set([...ch.known.filter((u) => !del.has(u)), ...add])];
            });
            listen = null;
            ctx.redraw();
          },
          text: listen.picks.size ? 'Update the list' : 'Save this reading',
        }),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => ((listen = null), ctx.redraw()), text: 'Discard' }),
      ),
    );
  } else {
    side = h(
      'aside',
      { class: 'stat-col card' },
      ...statTop,
      h('button', { class: 'btn ghost listen-btn', type: 'button', onclick: () => ((listen = { book: book.id, missed: new Set(), result: null, picks: new Set() }), ctx.redraw()) }, `Listen to ${name} read it`),
      blockers.length ? h('ul', { class: 'blockers only-narrow first-blocker' }, blockRow(blockers[0][0], blockers[0][1])) : null,
      h('div', { class: 'only-wide' }, ...blockPart(), shelfLine()),
    );
  }
  const startListening = () => ((listen = { book: book.id, missed: new Set(), result: null, picks: new Set() }), ctx.redraw());
  const lower = listen ? null : h('section', { class: 'card only-narrow' }, ...blockPart(), h('button', { class: 'btn ghost listen-btn intro-only', type: 'button', onclick: startListening }, `Listen to ${name} read it`), shelfLine());
  // Phones show the first blocker in the number card; the full list stays below the book.

  // The opening screen of the made-up child: the problem in one sentence, and one thing to do.
  const intro =
    ctx.child.sample && book.id === SAMPLE[ctx.lang].book && !listen
      ? h(
          'section',
          { class: 'intro' },
          h('h1', null, `This book is labelled Level ${book.level}. ${name} can sound out ${pct(st.share)} of it.`),
          h(
            'p',
            null,
            `${name} is a made-up child ${STAGE[ctx.lang]}. ${asChild ? 'Each shape' : 'Each marked part'} is a ${term} ${name} hasn't learned. `,
            blockers.length ? h('strong', null, plan.length ? `Teach one and watch the page.` : 'This book fits now.') : h('strong', null, `Now ${name} can read all of it.`),
          ),
        )
      : null;

  const viewBtn = (on: boolean, label: string) =>
    h('button', { type: 'button', class: 'seg-btn' + (asChild === on ? ' on' : ''), 'aria-pressed': String(asChild === on), onclick: () => ((childView = on), ctx.redraw()) }, label);

  const bookCol = h(
    'section',
    { class: 'book-col card' + (reading ? ' is-listening' : '') },
    h(
      'div',
      { class: 'book-head' },
      book.pics ? null : coverEl(book, 'head-cover'),
      h(
        'div',
        { class: 'head-text' },
        h('h2', { class: 'book-title' }, h('span', { lang: ctx.lang }, book.title), book.englishTitle ? h('span', { class: 'gloss' }, ` (${book.englishTitle})`) : null),
        h('p', { class: 'muted small' }, [book.level ? `${book.levelBy} ${levelText(book)}` : levelText(book), book.origin].filter(Boolean).join(' · ')),
      ),
    ),
    h(
      'div',
      { class: 'book-tools' },
      reading ? null : h('div', { class: 'seg', role: 'group', 'aria-label': 'How the page is shown' }, viewBtn(true, `What ${name} sees`), viewBtn(false, 'What you see')),
      picker,
      h('button', { class: 'btn ghost', type: 'button', onclick: () => openPaste(ctx) }, 'Use your own text'),
      book.english
        ? h(
            'label',
            { class: 'toggle' },
            h('input', { type: 'checkbox', checked: showEnglish, onchange: (e: Event) => ((showEnglish = (e.target as HTMLInputElement).checked), localStorage.setItem('soundout.english', showEnglish ? 'on' : 'off'), ctx.redraw()) }),
            ' Show the English',
          )
        : null,
    ),
    pages,
    pageNav,
    reading
      ? null
      : h('p', { class: 'legend small' }, ...(asChild ? [`Each shape is a ${term} ${name} hasn't learned. `] : [h('span', { class: 'legend-no' }, 'Underlined'), ` words have a ${term} ${name} hasn't learned. `]), 'Tap any word to see its parts.'),
    book.credits ? h('p', { class: 'credits small muted' }, `${book.credits}. `, book.url ? h('a', { href: book.url, target: '_blank', rel: 'noopener' }, 'Source') : null, ` · ${book.licence}`) : null,
  );

  return h('div', { class: intro ? 'has-intro' : '' }, intro, h('div', { class: 'look' }, bookCol, side, lower));
}

function countOtherWords(book: Book): number {
  let n = 0;
  for (const segs of book.pageSegs) for (const s of segs) if (s.type < 0) n += (s.text.match(/[A-Za-z\u00C0-\u024F]{2,}/g) || []).length;
  return n;
}

const s0 = (ctx: Ctx) => ctx.lib.script.language;

/** Paste any text and see it the same way. Nothing leaves the browser. */
export function openPaste(ctx: Ctx) {
  const dlg = h('dialog', { class: 'sheet wide', 'aria-label': 'Use your own text' });
  const area = h('textarea', {
    rows: 8,
    lang: ctx.lang,
    placeholder: { en: 'The cat sat by the fire and fell asleep.', es: 'El gato duerme cerca del fuego.', bn: 'আমার অনেক বন্ধু আছে।', hi: 'मेरे बहुत सारे दोस्त हैं।', mr: 'मला खूप सारे मित्र आहेत.' }[ctx.lang],
    'aria-label': 'Your text',
  }) as HTMLTextAreaElement;
  const msg = h('p', { class: 'form-msg', role: 'alert' });
  const live = h('p', { class: 'live small muted' }, '');
  const close = () => {
    dlg.close();
    dlg.remove();
  };
  const check = (final: boolean): boolean => {
    const text = area.value.trim();
    msg.textContent = '';
    if (!text) {
      if (final) msg.textContent = 'Paste or type some text first.';
      return false;
    }
    if (text.length > 60000) {
      msg.textContent = 'That is longer than 60,000 characters. Paste one book or one chapter at a time.';
      return false;
    }
    const lang = detectLang(text);
    const here = ctx.lib.script.language;
    if (!lang) {
      msg.textContent = `This text has no words Sound Out can read. It works with English, Spanish, Hindi, Bangla and Marathi.`;
      return false;
    }
    if (scriptOf(lang) !== scriptOf(ctx.lang)) {
      msg.textContent =
        ctx.lang === 'bn' && lang === 'en'
          ? 'This text has no Bangla letters. If it came from an old Bijoy or SutonnyMJ document, convert it to Unicode first, because its letters look like English ones to a computer.'
          : `This text isn't in ${here}. Close this box, choose its language under "Books in", and paste it again.`;
      return false;
    }
    if (final && lang !== ctx.lang && ctx.lib.script.latin && text.length > 40) {
      msg.textContent = `This looks like ${SCRIPTS[lang].language}. Close this box, choose ${SCRIPTS[lang].language} under "Books in", and paste it again.`;
      return false;
    }
    const b = pastedBook(ctx.lib, 'Your own text', text);
    if (b.tokens.length === 0) {
      msg.textContent = 'No words were found in this text.';
      return false;
    }
    const st = bookStat(ctx.lib, b, ctx.sets());
    live.textContent = `${ctx.child.name} can sound out ${pct(st.share)} of these ${st.total} words. ${st.band === 'easy' ? 'Easy now.' : st.band === 'help' ? 'With help.' : 'Too hard for now.'}`;
    if (final) {
      ctx.setPasted(b);
      close();
      ctx.go('#/look/pasted/1');
    }
    return true;
  };
  area.addEventListener('input', () => check(false));
  dlg.append(
    h('div', { class: 'sheet-head' }, h('h2', null, 'Use your own text'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '×')),
    h('p', { class: 'muted' }, `Paste a page from any book or worksheet in ${s0(ctx)}, or write a story for ${ctx.child.name}. The text stays on this device.`),
    area,
    live,
    msg,
    h('div', { class: 'sheet-actions' }, h('button', { class: 'btn', type: 'button', onclick: () => check(true) }, 'Check this text')),
  );
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  area.focus();
}
