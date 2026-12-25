// Made-up shapes that stand in for the spellings a child hasn't learned.
// An adult can't stop reading a word they know, so the page has to take the known letters away.
// The same spelling always gets the same shape within a book. They belong to no writing system.
import { svg } from './dom.ts';

const PATHS = [
  'M4 20 L4 8 L12 14 L20 8 L20 20',
  'M4 8 H20 M12 8 V20 M7 14 H17',
  'M5 20 C5 6 19 6 19 20 M12 11 V20',
  'M4 14 C8 6 16 22 20 14 M12 8 V20',
  'M5 8 L19 20 M19 8 L5 20 M12 5 V9',
  'M4 20 H20 L12 8 Z',
  'M12 8 A6 6 0 1 0 12.1 8 M12 8 V20',
  'M5 8 V20 H19 M12 8 V15 H19 V8',
  'M4 11 H20 M4 17 H20 M9 7 L15 21',
  'M6 8 C20 8 20 14 8 14 C20 14 20 20 6 20',
  'M5 20 V10 H12 V20 M12 14 H19 V8',
  'M12 7 L19 14 L12 21 L5 14 Z M12 14 H12.1',
  'M4 9 C10 9 10 19 4 19 M20 9 C14 9 14 19 20 19',
  'M5 8 H19 L5 20 H19',
  'M8 7 V21 M16 7 V21 M8 14 L16 10',
  'M5 13 A7 7 0 0 1 19 13 M5 20 H19 M12 13 V20',
];

/** Give each unknown spelling in this book its own shape, most frequent first. */
export function shapeMap(units: string[]): Map<string, number> {
  return new Map(units.map((u, i) => [u, i]));
}

export function shapeEl(n: number): SVGElement {
  const p = PATHS[n % PATHS.length];
  const el = svg('svg', { viewBox: '0 3 24 20', class: 'shape' + (n >= PATHS.length ? ' flip' : ''), 'aria-hidden': 'true' }, svg('path', { d: p }));
  return el;
}
