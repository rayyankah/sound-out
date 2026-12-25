// Fetch the reading level each open book was given by its publisher.
// Pratham Books levels come from StoryWeaver's public search (matched by exact title).
// African Storybook levels come from the Global Storybooks site for Bangladesh and Pakistan.
// Writes data/levels.json. Gentle: one request per second.
// Fetch one collection again and keep the rest: npm run levels -- en      (en, hi, bn, mr or asp)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE, ROOT, ensureSources, today } from './sources.ts';

const LANGS = { en: 'English', hi: 'Hindi', bn: 'Bengali', mr: 'Marathi' } as const;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const plain = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

async function getJson(url: string): Promise<any> {
  const r = await fetch(url, { headers: { 'User-Agent': 'book-level-fetch/1.0' } });
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return r.json();
}

async function prathamLevels(code: keyof typeof LANGS) {
  const dir = join(CACHE, 'pb-source', code);
  const titles = new Map<string, string>();
  const writers = new Map<string, string>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const md = readFileSync(join(dir, f), 'utf8');
    const first = md.split('\n')[0].replace(/^#\s*/, '').trim();
    titles.set(first.normalize('NFC'), f);
    writers.set(f, plain([...md.matchAll(/^\* (?:Text|Translation):\s*(.*)$/gm)].map((m) => m[1]).join(' ')));
  }
  const found: Record<string, { level: string; slug: string }> = {};
  for (const level of ['1', '2', '3', '4']) {
    for (let page = 1; ; page++) {
      const q = new URLSearchParams({ 'languages[]': LANGS[code], 'levels[]': level, page: String(page), per_page: '100' });
      const d = await getJson('https://storyweaver.org.in/api/v1/books-search?' + q);
      for (const b of d.data) {
        const t = String(b.title).trim().normalize('NFC');
        const f = titles.get(t);
        // English has thousands of titles, so the writer or the translator must match as well.
        if (f && code === 'en' && !(b.authors || []).some((a: any) => writers.get(f)!.includes(plain(a.name)))) continue;
        if (f && !found[f]) found[f] = { level, slug: b.slug };
      }
      console.log(`${code} level ${level} page ${page}/${d.metadata.totalPages}: ${Object.keys(found).length} of ${titles.size} matched`);
      if (page >= d.metadata.totalPages) break;
      await sleep(1000);
    }
  }
  return found;
}

async function aspLevels() {
  const out: Record<string, string> = {};
  for (const site of ['storybooks-bangladesh', 'storybooks-pakistan']) {
    const r = await fetch(`https://raw.githubusercontent.com/global-asp/${site}/master/stories/index.html`);
    const html = await r.text();
    const re = /stories\/[a-z]+\/(\d{4})\/"[\s\S]*?data-tooltip="Level (\d)"/g;
    for (const m of html.matchAll(re)) if (!out[m[1]]) out[m[1]] = m[2];
    await sleep(1000);
  }
  return out;
}

ensureSources();
const FILE = join(ROOT, 'data', 'levels.json');
const only = process.argv.slice(2);
const levels: any = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { pratham: {}, asp: {} };
for (const code of Object.keys(LANGS) as (keyof typeof LANGS)[]) if (!only.length || only.includes(code)) levels.pratham[code] = await prathamLevels(code);
if (!only.length || only.includes('asp')) levels.asp = await aspLevels();
levels.fetched = today();
mkdirSync(join(ROOT, 'data'), { recursive: true });
writeFileSync(FILE, JSON.stringify(levels, null, 1));
console.log('Wrote data/levels.json:', Object.entries(levels.pratham).map(([k, v]) => `${Object.keys(v as object).length} ${k}`).join(', '), 'Pratham books;', Object.keys(levels.asp).length, 'African Storybook stories.');
