// The open book collections Sound Out reads, pinned to the commits we measured.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CACHE = join(ROOT, '.cache');

export const SOURCES = [
  {
    key: 'pratham',
    name: 'Pratham Books (StoryWeaver), via global-asp/pb-source',
    repo: 'https://github.com/global-asp/pb-source',
    commit: '9ea530dfb0011dd1cbaf42e6ffe74aa3ef5733ed',
    dir: 'pb-source',
  },
  {
    key: 'asp',
    name: 'African Storybook translations, via global-asp/global-asp',
    repo: 'https://github.com/global-asp/global-asp',
    commit: '37aa41c3bf929b09adaebbefb763d8c6770ff2bf',
    dir: 'global-asp',
  },
  {
    key: 'asp-en',
    name: 'African Storybook originals in English, via global-asp/asp-source',
    repo: 'https://github.com/global-asp/asp-source',
    commit: 'b5c3d5b2266ad936e5f20fa878e839b32b02b4ba',
    dir: 'asp-source',
  },
] as const;

/** Clone each source at its pinned commit into .cache, if it is not there yet. */
export function ensureSources(): void {
  if (!existsSync(CACHE)) mkdirSync(CACHE, { recursive: true });
  for (const s of SOURCES) {
    const dest = join(CACHE, s.dir);
    if (!existsSync(dest)) {
      console.log(`Cloning ${s.repo} ...`);
      execFileSync('git', ['clone', '--quiet', s.repo, dest], { stdio: 'inherit' });
    }
    execFileSync('git', ['-C', dest, 'checkout', '--quiet', s.commit], { stdio: 'inherit' });
  }
}

/** Today's date in Bangladesh, where this was made. */
export const today = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
