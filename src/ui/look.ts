// Stop 2: look at one book through the child's eyes.
import { h, pct, tween } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { SAMPLE } from '../ctx.ts';
import { bookStat, shelf, pastedBook, type Book } from '../engine/library.ts';
import { detectLang } from '../engine/scripts.ts';
import { joinedParts, unitKind, unitLabel, unitName } from '../engine/segment.ts';
import { pageEl, unitChip, openWord } from './words.ts';

const BAND_TEXT = { easy: 'Easy now: 95% or more', help: 'With help: 90 to 94%', notyet: 'Too hard for now: under 90%' } as const;

let lastShare: Record<string, number> = {};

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

  const bigNum = h('span', { class: 'big-num' }, pct(st.share));
  const key = book.id + '|' + ctx.child.id;
  if (lastShare[key] !== undefined && lastShare[key] !== st.share) {
    const from = lastShare[key];
    queueMicrotask(() => tween(bigNum, from, st.share, pct));
  }
  lastShare[key] = st.share;

  const sh = shelf(ctx.lib, c);
  const at90 = sh.filter((x) => x.share >= 0.9).length;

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
  const pages = h('div', { class: 'pages' });
  for (let p = start; p <= end; p++) {
    pages.append(h('div', { class: 'page' }, n > 1 ? h('span', { class: 'page-no', 'aria-label': `Page ${p}` }, String(p)) : null, pageEl(ctx, book.pageSegs[p - 1], (ti) => openWord(ctx, ti))));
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
      .map((b) => h('option', { value: b.id, selected: b.id === book.id }, `${b.title} · ${levelText(b)}`)),
  );

  const blockers = st.blockers.slice(0, 4);
  const blockList = blockers.length
    ? h(
        'ul',
        { class: 'blockers' },
        ...blockers.map(([u, count]) =>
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
            h('button', {
              class: 'btn',
              type: 'button',
              onclick: () => ctx.update(`Learned ${unitLabel(u, s)}`, (ch) => ch.known.push(u)),
              text: 'Knows it now',
            }),
          ),
        ),
      )
    : h('p', { class: 'all-clear' }, `${name} knows every sign in this book.`);

  const blockHead = h('h3', { class: 'h-small' }, blockers.length ? `What stops ${name} in this book` : `Nothing stops ${name} in this book`);
  const shelfLine = h('p', { class: 'shelf-line' }, h('a', { href: '#/shelf' }, `${at90} of ${ctx.lib.books.length} books`), ` on this site are at 90% or more for ${name}.`);
  const stat = h(
    'aside',
    { class: 'stat-col card' },
    h('p', { class: 'stat-lead' }, `${name} can sound out`),
    h('p', { class: 'stat-num' }, bigNum, h('span', { class: 'stat-of' }, `of the ${st.total} words in this book`)),
    bandPill(st.band),
    h('div', { class: 'only-wide' }, blockHead, blockList, shelfLine),
  );
  const lower = h('section', { class: 'card only-narrow' }, blockHead.cloneNode(true), blockList.cloneNode(true), shelfLine.cloneNode(true));
  // The cloned buttons need their own handlers.
  lower.querySelectorAll('.blockers .btn').forEach((btn, i) => btn.addEventListener('click', () => ctx.update(`Learned ${unitLabel(blockers[i][0], s)}`, (ch) => ch.known.push(blockers[i][0]))));
  const l1 = ctx.measure?.languages?.[ctx.lang]?.levels?.['StoryWeaver 1'];
  const l3 = ctx.measure?.languages?.[ctx.lang]?.levels?.['StoryWeaver 3'];
  const fact =
    l1 && l3
      ? ` In the ${l1.books} ${s.language} books StoryWeaver labels Level 1, the median book has ${l1.joinedMedian}% of words with a joined letter${ctx.lang === 'bn' ? `, as many as at Level 3 (${l3.joinedMedian}%)` : ` (Level 3: ${l3.joinedMedian}%)`}.`
      : '';
  const intro =
    ctx.child.sample && book.id === SAMPLE[ctx.lang].book
      ? h(
          'p',
          { class: 'intro' },
          h('strong', null, 'Reading levels count words, not the joined letters a child hasn’t learned yet.'),
          fact,
          ` Below is “${SAMPLE[ctx.lang].gloss}”, a Level 1 book, as ${name} meets it. ${name} is a made-up child at the end of Class 1 who knows every letter and vowel sign. The word ${name} can’t sound out most often here is the word for friend, `,
          h('span', { lang: ctx.lang }, SAMPLE[ctx.lang].friend),
          `. Press “Knows it now” to teach ${name} a sign. `,
          h('a', { href: '#/evidence' }, 'How we counted'),
        )
      : null;

  const bookCol = h(
    'section',
    { class: 'book-col card' },
    h(
      'div',
      { class: 'book-head' },
      h(
        'div',
        null,
        h('h2', { class: 'book-title' }, h('span', { lang: ctx.lang }, book.title), book.id === SAMPLE[ctx.lang].book ? h('span', { class: 'gloss' }, ` (${SAMPLE[ctx.lang].gloss})`) : null),
        h('p', { class: 'muted small' }, [levelText(book), book.origin, book.licence].filter(Boolean).join(' · ')),
      ),
      h('div', { class: 'book-tools' }, picker, h('button', { class: 'btn ghost', type: 'button', onclick: () => openPaste(ctx) }, 'Check your own text')),
    ),
    pages,
    pageNav,
    h(
      'p',
      { class: 'legend small' },
      h('span', { class: 'legend-no' }, 'Underlined'),
      ` words have a sign ${name} has not learned yet. The marked part is that sign. Tap any word to see its parts.`,
    ),
    book.credits ? h('p', { class: 'credits small muted' }, `${book.credits}. `, book.url ? h('a', { href: book.url, target: '_blank', rel: 'noopener' }, 'Source') : null, ` · ${book.licence}`) : null,
  );

  return h('div', null, intro, h('div', { class: 'look' }, bookCol, stat, lower));
}

/** Paste any text and see it the same way. Nothing leaves the browser. */
export function openPaste(ctx: Ctx) {
  const dlg = h('dialog', { class: 'sheet wide', 'aria-label': 'Check your own text' });
  const area = h('textarea', {
    rows: 8,
    lang: ctx.lang,
    placeholder: ctx.lang === 'bn' ? 'এখানে বাংলা লেখা দিন। যেমন: আমার অনেক বন্ধু আছে।' : 'यहाँ हिन्दी लिखें। जैसे: मेरे बहुत सारे दोस्त हैं।',
    'aria-label': 'Your text',
  }) as HTMLTextAreaElement;
  const msg = h('p', { class: 'form-msg', role: 'alert' });
  const close = () => {
    dlg.close();
    dlg.remove();
  };
  const go = () => {
    const text = area.value.trim();
    if (!text) {
      msg.textContent = 'Paste or type some text first.';
      return;
    }
    if (text.length > 60000) {
      msg.textContent = 'That is longer than 60,000 characters. Paste one book or one chapter at a time.';
      return;
    }
    const lang = detectLang(text);
    if (!lang) {
      const latin = (text.match(/[A-Za-z]/g) || []).length;
      msg.textContent =
        latin > 10
          ? 'This text has no Bangla or Hindi letters. If it came from an old Bijoy or SutonnyMJ document, it looks like English letters to a computer. Convert it to Unicode first (for example with Avro or an online Bijoy-to-Unicode converter), then paste it again.'
          : 'Sound Out reads Bangla and Hindi. This text has neither.';
      return;
    }
    if (lang !== ctx.lang) {
      msg.textContent = `This text looks like ${lang === 'bn' ? 'Bangla' : 'Hindi'}. Switch the language at the top first, then paste it again.`;
      return;
    }
    const b = pastedBook(ctx.lib, 'Your own text', text);
    if (b.tokens.length === 0) {
      msg.textContent = 'No words were found in this text.';
      return;
    }
    ctx.setPasted(b);
    close();
    ctx.go('#/look/pasted/1');
  };
  dlg.append(
    h('div', { class: 'sheet-head' }, h('h2', null, 'Check your own text'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '×')),
    h('p', { class: 'muted' }, `Paste a page of a class reader, a worksheet or a story you wrote. It is checked against ${ctx.child.name}'s signs on this device and sent nowhere. A blank line starts a new page.`),
    area,
    msg,
    h('div', { class: 'sheet-actions' }, h('button', { class: 'btn', type: 'button', onclick: go }, 'Check this text')),
  );
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  area.focus();
}
