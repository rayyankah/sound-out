// Fetch the reading level each open book was given by its publisher.
// Pratham Books levels come from StoryWeaver's public search (matched by exact title).
// African Storybook levels come from the Global Storybooks site for Bangladesh and Pakistan.
// Writes data/levels.json. Gentle: one request per second.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE, ROOT, ensureSources, today } from './sources.ts';

const LANGS = { bn: 'Bengali', hi: 'Hindi', mr: 'Marathi' } as const;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string): Promise<any> {
  const r = await fetch(url, { headers: { 'User-Agent': 'sound-out level fetch (github.com/rayyankah/sound-out)' } });
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return r.json();
}

async function prathamLevels(code: keyof typeof LANGS) {
  const dir = join(CACHE, 'pb-source', code);
  const titles = new Map<string, string>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const first = readFileSync(join(dir, f), 'utf8').split('\n')[0].replace(/^#\s*/, '').trim();
    titles.set(first.normalize('NFC'), f);
  }
  const found: Record<string, { level: string; slug: string }> = {};
  for (const level of ['1', '2', '3', '4']) {
    for (let page = 1; ; page++) {
      const q = new URLSearchParams({ 'languages[]': LANGS[code], 'levels[]': level, page: String(page), per_page: '100' });
      const d = await getJson('https://storyweaver.org.in/api/v1/books-search?' + q);
      for (const b of d.data) {
        const t = String(b.title).trim().normalize('NFC');
        const f = titles.get(t);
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
const levels = {
  fetched: today(),
  pratham: { bn: await prathamLevels('bn'), hi: await prathamLevels('hi'), mr: await prathamLevels('mr') },
  asp: await aspLevels(),
};
mkdirSync(join(ROOT, 'data'), { recursive: true });
writeFileSync(join(ROOT, 'data', 'levels.json'), JSON.stringify(levels, null, 1));
console.log('Wrote data/levels.json:', Object.keys(levels.pratham.bn).length, 'bn,', Object.keys(levels.pratham.hi).length, 'hi Pratham books;', Object.keys(levels.asp).length, 'African Storybook stories.');
