// Hand a child's list to another device (a parent's phone, another teacher) as a link and a QR code.
// The link holds the list itself, compressed. Nothing is stored on a server.
import qrcode from 'qrcode-generator';
import { h, toast } from './dom.ts';
import type { Ctx } from '../ctx.ts';
import { LANGS, SCRIPTS, type Lang } from '../engine/scripts.ts';
import { presetSight, presetUnits } from '../engine/library.ts';
import { newId, UNIT, type ChildRecord } from '../state.ts';

interface Packed {
  v: 1;
  l: Lang;
  n: string;
  a: string[]; // signs added to "End of Class 1"
  r: string[]; // signs taken away from it
  s: string[]; // sight words added to that stage
  x?: string[]; // and taken away from it
}

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function squeeze(bytes: Uint8Array, mode: 'deflate-raw'): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream(mode));
  return new Uint8Array(await new Response(out).arrayBuffer());
}
async function unsqueeze(bytes: Uint8Array): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function packChild(ctx: Ctx): Promise<string> {
  const base = presetUnits(ctx.lib, 'class1');
  const known = new Set(ctx.child.known);
  const sight = presetSight(ctx.lang, 'class1');
  const p: Packed = { v: 1, l: ctx.lang, n: ctx.child.name, a: [...known].filter((u) => !base.has(u)), r: [...base].filter((u) => !known.has(u)), s: ctx.child.sight.filter((w) => !sight.includes(w)), x: sight.filter((w) => !ctx.child.sight.includes(w)) };
  const raw = new TextEncoder().encode(JSON.stringify(p));
  if (typeof CompressionStream === 'function') return 'z' + b64(await squeeze(raw, 'deflate-raw'));
  return 'j' + b64(raw);
}

export async function unpackChild(code: string): Promise<Packed | null> {
  try {
    let bytes: Uint8Array = unb64(code.slice(1));
    if (code[0] === 'z') bytes = await unsqueeze(bytes);
    else if (code[0] !== 'j') return null;
    const p = JSON.parse(new TextDecoder().decode(bytes));
    if (p?.v !== 1 || !LANGS.includes(p.l) || !Array.isArray(p.a) || !Array.isArray(p.r) || !Array.isArray(p.s)) return null;
    const ok = (u: unknown) => typeof u === 'string' && UNIT.test(u as string);
    return { v: 1, l: p.l, n: String(p.n || 'A child').slice(0, 40), a: p.a.filter(ok).slice(0, 2000), r: p.r.filter(ok).slice(0, 2000), s: p.s.filter((w: unknown) => typeof w === 'string').slice(0, 2000), x: Array.isArray(p.x) ? p.x.filter((w: unknown) => typeof w === 'string') : [] };
  } catch {
    return null;
  }
}

export function childFrom(p: Packed, base: Set<string>, sight: string[]): ChildRecord {
  const known = new Set([...base, ...p.a]);
  for (const u of p.r) known.delete(u);
  return { id: newId(), name: p.n, sample: false, known: [...known], sight: [...sight.filter((w) => !p.x?.includes(w)), ...p.s], history: [] };
}

export function shareCard(ctx: Ctx): HTMLElement {
  const name = ctx.child.name;
  const out = h('div', { class: 'share-out' });
  const make = async () => {
    const code = await packChild(ctx);
    const url = `${location.origin}${location.pathname}#/import/${code}`;
    const q = qrcode(0, 'L');
    q.addData(url);
    q.make();
    const qr = h('div', { class: 'qr', role: 'img', 'aria-label': `QR code that opens ${name}'s list` });
    qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    const input = h('input', { type: 'text', readonly: true, value: url, 'aria-label': 'Link to this list', onfocus: (e: Event) => (e.target as HTMLInputElement).select() }) as HTMLInputElement;
    out.replaceChildren(
      qr,
      h(
        'div',
        { class: 'share-text' },
        h('p', { class: 'small' }, `Scan this with a phone, or send the link. It opens ${name}'s list and shelf there. The list, with the name "${name}", is inside the link itself and isn't stored on a server.`),
        input,
        h('div', { class: 'row' }, h('button', {
          class: 'btn ghost',
          type: 'button',
          onclick: async () => {
            try {
              await navigator.clipboard.writeText(url);
              toast('Link copied.');
            } catch {
              input.select();
              toast('Press Ctrl+C to copy the link.');
            }
          },
          text: 'Copy link',
        })),
      ),
    );
  };
  return h(
    'section',
    { class: 'card share' },
    h('h3', null, `Take ${name}'s list home`),
    h('p', { class: 'muted small' }, `A parent or another teacher can open the same shelf on their own phone.`),
    h('button', { class: 'btn', type: 'button', onclick: make }, 'Make a link and a QR code'),
    out,
  );
}

/** The page that opens when someone follows a shared link. */
export function importView(ctx: Ctx, code: string, open: (p: Packed) => void): HTMLElement {
  const box = h('section', { class: 'card import' }, h('p', null, 'Reading the shared list…'));
  unpackChild(code).then((p) => {
    if (!p) {
      box.replaceChildren(h('h2', null, 'This link could not be read'), h('p', null, 'It may have been cut short when it was copied. Ask for the link again, or open the QR code.'), h('a', { class: 'btn', href: '#/look' }, 'Go to the books'));
      return;
    }
    box.replaceChildren(
      h('h2', null, `Open ${p.n}'s list on this device?`),
      h('p', null, `It is a ${SCRIPTS[p.l].language} reading list. It will be added beside any children already on this device.`),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => open(p) }, `Open ${p.n}'s list`), h('a', { class: 'btn ghost', href: '#/look' }, 'Cancel')),
    );
  });
  return box;
}
