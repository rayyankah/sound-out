// Stop 2: look at one book through the child's eyes, or listen to her read it.
import { h, pct, tween, toast } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { SAMPLE } from '../ctx.ts';
import { bookStat, shelf, pastedBook, runningRecord, canSoundOut, type Book, type RunningRecord } from '../engine/library.ts';
import { detectLang, scriptOf } from '../engine/scripts.ts';
import { joinedParts, unitKind, unitLabel, unitName } from '../engine/segment.ts';
import { pageEl, unitChip, openWord } from './words.ts';

const BAND_TEXT = { easy: 'Easy now: 95% or more', help: 'With help: 90 to 94%', notyet: 'Too hard for now: under 90%' } as const;

// What was shown last time, so that the words that just opened can be marked as they change.
const lastShare: Record<string, number> = {};
const lastOk: Record<string, Set<number>> = {};
const lastCount: Record<string, number> = {};

// Listening mode: which book, which word positions were missed, and the result once done.
let listen: { book: string; missed: Set<number>; result: RunningRecord | null; picks: Set<string> } | null = null;

let showEnglish = localStorage.getItem('soundout.english') !== 'off';

export function bandPill(band: 'easy' | 'help' | 'notyet', short = false) {
  const t = short ? { easy: 'Easy now', help: 'With help', notyet: 'Not yet' }[band] : BAND_TEXT[band];
  return h('span', { class: `pill b-${band}` }, t);
}

export function levelText(b: Book): string {
  if (b.pasted) return 'Your own text';
  return b.level ? `${b.levelBy} Level ${b.level}` : 'No publisher level';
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
  if (opened > 0) queueMicrotask(() => toast(`${opened} more word${opened === 1 ? '' : 's'} ${name} can sound out in this book.`));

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
        h('div', { class: 'page-body' }, pageEl(ctx, book.pageSegs[p - 1], { onWord, first: firstPos[p - 1], reading, lifted }), en ? h('p', { class: 'page-en' }, en) : null),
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

  const blockers = st.blockers.slice(0, 4);
  const teach = (u: string) => ctx.update(`Learned ${unitLabel(u, s)}`, (ch) => ch.known.push(u));
  const blockRow = (u: string, count: number) =>
    h(
      'li',
      null,
      unitChip(ctx, u, { big: true }),
      h(
        'div',
        { class: 'blk-text' },
        h('strong', null, unitName(u, s), unitKind(u) === 'joined' ? h('span', { class: 'parts', lang: ctx.lang }, ` ${joinedParts(u, s).join(' + ')}`) : null),
        h('span', { class: 'muted' }, `stops ${count} word${count === 1 ? '' : 's'} in this book`),
      ),
      h('button', { class: 'btn', type: 'button', onclick: () => teach(u), text: 'Knows it now' }),
    );
  const harder = sh.filter((x) => x.band === 'help' && x.book.id !== book.id).slice(0, 3);
  const blockPart = () =>
    blockers.length
      ? [h('h3', { class: 'h-small' }, `What stops ${name} in this book`), h('ul', { class: 'blockers' }, ...blockers.map(([u, k]) => blockRow(u, k)))]
      : [
          h('h3', { class: 'h-small' }, `Nothing stops ${name} in this book`),
          harder.length ? h('p', { class: 'muted small' }, `Books a little harder for ${name}:`) : null,
          harder.length ? h('ul', { class: 'mini-books' }, ...harder.map((x) => h('li', null, h('a', { href: `#/look/${x.book.id}/1`, lang: ctx.lang }, x.book.title), h('span', { class: 'muted small' }, ` ${pct(x.share)}`)))) : null,
        ];
  const shelfLine = () => h('p', { class: 'shelf-line' }, h('a', { href: '#/shelf' }, `${at90} of ${ctx.lib.books.length} books`), ` on this site are at 90% or more for ${name}.`);

  const otherWords = book.pasted ? countOtherWords(book) : 0;
  const statTop = [
    h('p', { class: 'stat-lead' }, `${name} can sound out`),
    h('p', { class: 'stat-num' }, bigNum, h('span', { class: 'stat-of' }, `of the ${st.total} words in this ${book.pasted ? 'text' : 'book'}`)),
    bandPill(st.band),
    otherWords ? h('p', { class: 'muted small' }, `${otherWords} word${otherWords === 1 ? '' : 's'} in another script (for example English) were not counted.`) : null,
  ];

  let side: HTMLElement;
  if (listen && !listen.result) {
    const missed = listen.missed.size;
    side = h(
      'aside',
      { class: 'stat-col card listen' },
      h('h3', null, `Listening to ${name} read`),
      h('p', null, `Ask ${name} to read ${start === 1 && end === n ? 'the book' : `pages ${start} to ${end}`} aloud. Tap every word ${name} misses or can't say. Tap again to undo.`),
      h('p', { class: 'listen-count' }, h('strong', null, String(missed)), ` missed of ${shownPositions.length} words`),
      h('p', { class: 'muted small' }, 'The underlines are hidden while you listen, so they don’t guide you.'),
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
      h('p', { class: 'stat-num' }, h('span', { class: 'big-num' }, pct(r.accuracy)), h('span', { class: 'stat-of' }, `read correctly. Sound Out expected ${pct(r.predicted)}.`)),
      bandPill(r.accuracy >= 0.95 ? 'easy' : r.accuracy >= 0.9 ? 'help' : 'notyet'),
      r.learned.length ? h('p', { class: 'small pick-head' }, `Read correctly, but not on ${name}'s list yet:`) : null,
      ...r.learned.slice(0, 6).map((x) => pick('+' + x.unit, h('span', null, 'in ', h('span', { lang: ctx.lang }, x.words.join(', '))), x.unit)),
      r.doubtful.length ? h('p', { class: 'small pick-head' }, `On ${name}'s list, but missed every time:`) : null,
      ...r.doubtful.slice(0, 6).map((x) => pick('-' + x.unit, h('span', null, 'in ', h('span', { lang: ctx.lang }, x.words.join(', '))), x.unit)),
      !r.learned.length && !r.doubtful.length ? h('p', { class: 'small' }, `What ${name} read matches the list. Nothing to change.`) : null,
      r.missedWords.length ? h('p', { class: 'small muted' }, `Missed: `, h('span', { lang: ctx.lang }, [...new Set(r.missedWords)].slice(0, 12).join(', ')), r.doubtful.length ? '' : `. Every sign in them was read correctly in other words, so these may be slips or new words.`) : null,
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
          text: listen.picks.size ? 'Save and update the list' : 'Save this reading',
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
  const lower = listen ? null : h('section', { class: 'card only-narrow' }, ...blockPart(), shelfLine());
  // Phones show the first blocker in the number card; the full list stays below the book.

  const l1 = ctx.measure?.languages?.[ctx.lang]?.levels?.['StoryWeaver 1'];
  const l3 = ctx.measure?.languages?.[ctx.lang]?.levels?.['StoryWeaver 3'];
  const fact =
    l1 && l3
      ? ` In the ${l1.books} ${s.language} books StoryWeaver labels Level 1, the median book has ${l1.joinedMedian}% of words with a joined letter${ctx.lang === 'bn' ? `, as many as at Level 3 (${l3.joinedMedian}%)` : ` (Level 3: ${l3.joinedMedian}%)`}.`
      : '';
  const intro =
    ctx.child.sample && book.id === SAMPLE[ctx.lang].book && !listen
      ? h(
          'p',
          { class: 'intro' },
          h('strong', null, 'Reading levels count words, not the joined letters a child hasn’t learned yet.'),
          h('span', { class: 'fact' }, fact),
          ` Below is “${SAMPLE[ctx.lang].gloss}”, a Level 1 book, as ${name} meets it: a made-up child at the end of Class 1 who knows every letter and vowel sign. The word ${name} can’t sound out most often here is friend, `,
          h('span', { lang: ctx.lang }, SAMPLE[ctx.lang].friend),
          `. Press “Knows it now” to teach ${name} a sign. `,
          h('a', { href: '#/evidence' }, 'How we counted'),
        )
      : null;

  const bookCol = h(
    'section',
    { class: 'book-col card' + (reading ? ' is-listening' : '') },
    h(
      'div',
      { class: 'book-head' },
      coverEl(book, 'head-cover'),
      h(
        'div',
        { class: 'head-text' },
        h('h2', { class: 'book-title' }, h('span', { lang: ctx.lang }, book.title), book.englishTitle ? h('span', { class: 'gloss' }, ` (${book.englishTitle})`) : null),
        h('p', { class: 'muted small' }, [levelText(book), book.origin, book.licence].filter(Boolean).join(' · ')),
      ),
    ),
    h(
      'div',
      { class: 'book-tools' },
      picker,
      h('button', { class: 'btn ghost', type: 'button', onclick: () => openPaste(ctx) }, 'Check your own text'),
      book.english
        ? h(
            'label',
            { class: 'toggle' },
            h('input', { type: 'checkbox', checked: showEnglish, onchange: (e: Event) => ((showEnglish = (e.target as HTMLInputElement).checked), localStorage.setItem('soundout.english', showEnglish ? 'on' : 'off'), ctx.redraw()) }),
            ' English edition',
          )
        : null,
    ),
    pages,
    pageNav,
    reading
      ? null
      : h('p', { class: 'legend small' }, h('span', { class: 'legend-no' }, 'Underlined'), ` words have a sign ${name} has not learned yet. The marked part is that sign. Tap any word to see its parts.`),
    book.credits ? h('p', { class: 'credits small muted' }, `${book.credits}. `, book.english ? 'English lines from the English edition. ' : '', book.url ? h('a', { href: book.url, target: '_blank', rel: 'noopener' }, 'Source') : null, ` · ${book.licence}`) : null,
  );

  return h('div', null, intro, h('div', { class: 'look' }, bookCol, side, lower));
}

function countOtherWords(book: Book): number {
  let n = 0;
  for (const segs of book.pageSegs) for (const s of segs) if (s.type < 0) n += (s.text.match(/[A-Za-z\u00C0-\u024F]{2,}/g) || []).length;
  return n;
}

/** Paste any text and see it the same way. Nothing leaves the browser. */
export function openPaste(ctx: Ctx) {
  const dlg = h('dialog', { class: 'sheet wide', 'aria-label': 'Check your own text' });
  const area = h('textarea', {
    rows: 8,
    lang: ctx.lang,
    placeholder: { bn: 'এখানে বাংলা লেখা দিন। যেমন: আমার অনেক বন্ধু আছে।', hi: 'यहाँ हिन्दी लिखें। जैसे: मेरे बहुत सारे दोस्त हैं।', mr: 'इथे मराठी लिहा. उदा.: मला खूप सारे मित्र आहेत.' }[ctx.lang],
    'aria-label': 'Your text',
  }) as HTMLTextAreaElement;
  const msg = h('p', { class: 'form-msg', role: 'alert' });
  const live = h('p', { class: 'live small muted' }, 'As you type, Sound Out counts the words this child can sound out.');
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
    if (!lang) {
      const latin = (text.match(/[A-Za-z]/g) || []).length;
      msg.textContent =
        latin > 10
          ? 'This text has no Bangla or Devanagari letters. If it came from an old Bijoy or SutonnyMJ document, it looks like English letters to a computer. Convert it to Unicode first (for example with Avro or an online Bijoy-to-Unicode converter), then paste it again.'
          : 'Sound Out reads Bangla, Hindi and Marathi. This text has none of them.';
      return false;
    }
    if (scriptOf(lang) !== scriptOf(ctx.lang)) {
      msg.textContent = `This text is in ${lang === 'bn' ? 'the Bangla script' : 'Devanagari (Hindi or Marathi)'}. Switch the language at the top first, then paste it again.`;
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
    h('div', { class: 'sheet-head' }, h('h2', null, 'Check your own text'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '×')),
    h('p', { class: 'muted' }, `Paste a page of a class reader or a worksheet, or write a story for ${ctx.child.name}. It is checked against ${ctx.child.name}'s signs on this device and sent nowhere. A blank line starts a new page.`),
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
