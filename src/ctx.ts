import type { Lang } from './engine/scripts.ts';
import type { Library, Child, Book } from './engine/library.ts';
import type { ChildRecord, Stored } from './state.ts';

export interface Ctx {
  lang: Lang;
  lib: Library;
  measure: any;
  store: Stored;
  child: ChildRecord;
  /** The active child's signs and sight words as sets. */
  sets(): Child;
  /** Change the active child, log it in his history, save, and redraw. */
  update(what: string, mut: (c: ChildRecord) => void): void;
  go(hash: string): void;
  setLang(l: Lang): Promise<void>;
  pasted: Book | null;
  setPasted(b: Book | null): void;
  redraw(): void;
}

export const SAMPLE = {
  bn: { name: 'Rafi', book: 'pb-0064', gloss: 'My Friends', friend: 'বন্ধু' },
  hi: { name: 'Arjun', book: 'pb-0064', gloss: 'My Friends', friend: 'दोस्त' },
  mr: { name: 'Sai', book: 'pb-0064', gloss: 'My Friends', friend: 'मित्र' },
} as const;
