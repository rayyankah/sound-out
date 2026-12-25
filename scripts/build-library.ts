// Build the book library the app reads: one file for each language in public/data.
// Only books under a plain CC BY licence (or public domain) are included.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE, ROOT, SOURCES, ensureSources, today } from './sources.ts';

export interface BookOut {
  id: string;
  title: string;
  level: string | null;
  levelBy: string | null;
  origin: string;
  credits: string;
  licence: string;
  url: string;
  pages: string[];
  english: string[] | null;
  englishTitle: string | null;
  cover: string | null;
  pics: (string | null)[] | null;
}

function parse(md: string) {
  const lines = md.replace(/\r/g, '').split('\n');
  const title = (lines[0] || '').replace(/^#\s*/, '').trim();
  const meta: Record<string, string> = {};
  const pages: string[] = [];
  let cur: string[] = [];
  for (const line of lines.slice(1)) {
    const m = line.match(/^\*\s*([A-Za-z ]+):\s*(.*)$/);
    if (m) {
      meta[m[1].trim().toLowerCase()] = m[2].trim();
      continue;
    }
    if (line.trim() === '##') {
      if (cur.join('').trim()) pages.push(cur.join('\n').trim());
      cur = [];
      continue;
    }
    if (line.startsWith('[') && line.includes(']:')) continue; // link references
    cur.push(line.replace(/<[^>]+>/g, '').replace(/\*\*/g, ''));
  }
  if (cur.join('').trim()) pages.push(cur.join('\n').trim());
  return { title, meta, pages };
}

function licenceOf(raw: string | undefined): string | null {
  const l = (raw || '').toUpperCase();
  if (l.includes('NC') || l.includes('ND') || l.includes('SA')) return null; // keep only plain CC BY
  if (l.includes('CC-BY') || l.includes('CC BY')) return 'CC BY';
  if (l.includes('PUBLIC DOMAIN') || l.includes('CC0')) return 'Public domain';
  return null;
}

const RAW = 'https://raw.githubusercontent.com/global-asp';

/** The English edition of the same story, if it has the same number of pages. */
function englishOf(kind: 'pb' | 'asp', num: string, pageCount: number): { pages: string[]; title: string } | null {
  const dir = join(CACHE, kind === 'pb' ? 'pb-source' : 'asp-source', 'en');
  const f = readdirSync(dir).find((x) => x.startsWith(num + '_'));
  if (!f) return null;
  const en = parse(readFileSync(join(dir, f), 'utf8'));
  return en.pages.length === pageCount ? { pages: en.pages, title: en.title } : null;
}

// The image bank's file numbers are not always in page order, so page pictures are only used
// where the order was checked by eye against the English text. Picture number for each page:
const CHECKED_PICTURES: Record<string, number[]> = {
  'pb-0064': [3, 6, 7, 8, 9, 10, 11, 12, 2, 5, 4],
  'asp-0156': [2, 3, 4, 5, 6],
};

function picturesOf(kind: 'pb' | 'asp', num: string, pageCount: number, images: any): (string | null)[] | null {
  const order = CHECKED_PICTURES[`${kind}-${num}`];
  const info = images[kind]?.[num];
  if (!order || !info || order.length !== pageCount || !order.every((k) => info.ok.includes(k))) return null;
  const local = existsSync(join(ROOT, 'public', 'books', `${kind}-${num}`));
  return order.map((k) => {
    const name = String(k).padStart(2, '0') + '.jpg';
    return local ? `./books/${kind}-${num}/${name}` : `${RAW}/pb-imagebank/master/medium/${num}/${name}`;
  });
}

export function buildLibrary() {
  ensureSources();
  const levels = JSON.parse(readFileSync(join(ROOT, 'data', 'levels.json'), 'utf8'));
  const images = existsSync(join(ROOT, 'data', 'images.json')) ? JSON.parse(readFileSync(join(ROOT, 'data', 'images.json'), 'utf8')) : { pb: {}, asp: {} };
  const summary: Record<string, { books: number; skipped: number }> = {};
  for (const lang of ['en', 'es', 'hi', 'bn', 'mr'] as const) {
    const books: BookOut[] = [];
    let skipped = 0;
    for (const src of SOURCES) {
      // The English originals come from asp-source; the translations from global-asp.
      if ((src.key === 'asp-en') !== (lang === 'en') && src.key !== 'pratham') continue;
      const dir = join(CACHE, src.dir, lang);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
        const { title, meta, pages } = parse(readFileSync(join(dir, f), 'utf8'));
        const licence = licenceOf(meta['license']);
        if (!licence || pages.length === 0) {
          skipped++;
          continue;
        }
        const num = f.slice(0, 4);
        let level: string | null = null;
        let levelBy: string | null = null;
        let url = `${src.repo}/blob/${src.commit}/${lang}/${encodeURIComponent(f)}`;
        if (src.key === 'pratham') {
          const m = levels.pratham[lang]?.[f];
          if (m) {
            level = m.level;
            levelBy = 'StoryWeaver';
            url = `https://storyweaver.org.in/stories/${m.slug}`;
          }
        } else if (levels.asp[num]) {
          level = levels.asp[num];
          levelBy = 'Global Storybooks';
        }
        const credits = ['text', 'illustration', 'translation']
          .filter((k) => meta[k])
          .map((k) => `${k[0].toUpperCase() + k.slice(1)}: ${meta[k]}`)
          .join(' · ');
        const kind = src.key === 'pratham' ? 'pb' : 'asp';
        // There are far more English books than any shelf needs: keep the ones whose publisher gave them a level.
        if (lang === 'en' && !level) {
          skipped++;
          continue;
        }
        const en = lang === 'en' || (kind === 'asp' && lang !== 'es') ? null : englishOf(kind, num, pages.length);
        books.push({
          id: `${kind}-${num}`,
          title: title.normalize('NFC'),
          level,
          levelBy,
          origin: src.key === 'pratham' ? 'Pratham Books' : 'African Storybook',
          credits,
          licence,
          url,
          pages: pages.map((p) => p.normalize('NFC')),
          english: en?.pages ?? null,
          englishTitle: en?.title ?? null,
          cover: existsSync(join(ROOT, 'public', 'covers', `${kind}-${num}.jpg`)) ? `./covers/${kind}-${num}.jpg` : null,
          pics: picturesOf(kind, num, pages.length, images),
        });
      }
    }
    const out = {
      lang,
      built: today(),
      sources: SOURCES.map((s) => ({ name: s.name, repo: s.repo, commit: s.commit })),
      levelsFetched: levels.fetched,
      books,
    };
    mkdirSync(join(ROOT, 'public', 'data'), { recursive: true });
    writeFileSync(join(ROOT, 'public', 'data', `${lang}.json`), JSON.stringify(out));
    summary[lang] = { books: books.length, skipped };
  }
  return summary;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('build-library.ts')) {
  const s = buildLibrary();
  console.log('Library built:', JSON.stringify(s));
}
