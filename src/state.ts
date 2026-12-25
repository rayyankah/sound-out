// What the visitor has told us about each child. Stored only in this browser.
import { LANGS, type Lang } from './engine/scripts.ts';

export interface HistoryItem {
  t: string; // ISO date and time
  what: string;
  at90: number; // books she could sound out at 90% or more, after this step
  at95: number;
}

export interface ChildRecord {
  id: string;
  name: string;
  sample: boolean;
  known: string[];
  sight: string[];
  history: HistoryItem[];
}

export interface Stored {
  v: 1;
  lang: Lang;
  children: Record<Lang, ChildRecord[]>;
  active: Record<Lang, string>;
}

const KEY = 'soundout.v2';
const perLang = <T>(f: () => T) => Object.fromEntries(LANGS.map((l) => [l, f()])) as Record<Lang, T>;

export function emptyStore(): Stored {
  return { v: 1, lang: 'en', children: perLang<ChildRecord[]>(() => []), active: perLang(() => '') };
}

/** What a saved sign looks like. Anything else in a file or a link is dropped. */
export const UNIT = /^[VCKMPJHLDWSEB]:/;

function isChild(x: any): x is ChildRecord {
  return (
    x &&
    typeof x.id === 'string' &&
    typeof x.name === 'string' &&
    Array.isArray(x.known) &&
    x.known.every((u: unknown) => typeof u === 'string') &&
    Array.isArray(x.sight) &&
    Array.isArray(x.history)
  );
}

export function loadStore(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyStore();
    const s = JSON.parse(raw);
    if (s?.v !== 1) return emptyStore();
    const out = emptyStore();
    out.lang = LANGS.includes(s.lang) ? s.lang : 'en';
    for (const l of LANGS) {
      out.children[l] = (s.children?.[l] || []).filter(isChild);
      out.active[l] = typeof s.active?.[l] === 'string' ? s.active[l] : '';
    }
    return out;
  } catch {
    return emptyStore();
  }
}

export function saveStore(s: Stored): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false; // private mode or full storage: the app still works for this visit
  }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** A saved list as a file the adult can keep or move to another device. */
export function exportChild(c: ChildRecord, lang: Lang): string {
  return JSON.stringify({ app: 'Sound Out', v: 1, lang, child: { ...c, sample: false } }, null, 1);
}

export function importChild(text: string): { lang: Lang; child: ChildRecord } | string {
  let d: any;
  try {
    d = JSON.parse(text);
  } catch {
    return 'This file is not a Sound Out list. It could not be read as JSON.';
  }
  if (d?.app !== 'Sound Out' || !isChild(d.child) || !LANGS.includes(d.lang)) {
    return 'This file is not a Sound Out list.';
  }
  const child: ChildRecord = {
    id: newId(),
    name: String(d.child.name).slice(0, 40),
    sample: false,
    known: d.child.known.filter((u: unknown) => typeof u === 'string' && UNIT.test(u as string)).slice(0, 2000),
    sight: d.child.sight.filter((w: unknown) => typeof w === 'string').slice(0, 2000),
    history: d.child.history.filter((h: any) => h && typeof h.t === 'string' && typeof h.what === 'string').slice(0, 500),
  };
  return { lang: d.lang, child };
}
