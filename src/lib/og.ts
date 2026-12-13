import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const W = 1200, H = 630;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function wrap(text: string, max: number, maxLines: number) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const out: string[] = [];
  let i = 0;
  while (i < words.length && out.length < maxLines) {
    let line = words[i++];
    while (i < words.length && (line + ' ' + words[i]).length <= max) line += ' ' + words[i++];
    out.push(line);
  }
  if (i < words.length) out[out.length - 1] = out[out.length - 1].replace(/[\s.,;:!?-]+$/, '') + '…';
  return out;
}

const svg = (inner: string) =>
  Buffer.from(`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="gb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff3d2e"/><stop offset="1" stop-color="#ff8a1f"/></linearGradient>
    <linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#09090b" stop-opacity="0"/><stop offset="1" stop-color="#09090b" stop-opacity="0.95"/></linearGradient>
    <radialGradient id="o1"><stop offset="0" stop-color="#ff3d2e" stop-opacity="0.6"/><stop offset="1" stop-color="#ff3d2e" stop-opacity="0"/></radialGradient>
    <radialGradient id="o2"><stop offset="0" stop-color="#ff8a1f" stop-opacity="0.5"/><stop offset="1" stop-color="#ff8a1f" stop-opacity="0"/></radialGradient>
  </defs>${inner}</svg>`);

// bottom brand strip (delete the two <text> lines if you ever want it without words)
const brand = (label: string) => `
  <rect y="480" width="${W}" height="150" fill="url(#fd)"/>
  <rect y="${H - 10}" width="${W}" height="10" fill="url(#gb)"/>
  <text x="56" y="578" font-family="sans-serif" font-size="32" font-weight="700" fill="#f5f5f4">Riviru Manthilake</text>
  <text x="${W - 56}" y="578" text-anchor="end" font-family="sans-serif" font-size="26" fill="#d6d6de">${esc(label)}</text>`;

export type OgInput = { cover?: string; title: string; label: string; foot?: string; quote?: boolean };

async function fromCover(file: Buffer, p: OgInput) {
  const bg = await sharp(file).resize(W, H, { fit: 'cover' }).blur(30).modulate({ brightness: 0.4 }).toBuffer();
  const fg = await sharp(file).resize({ width: 1000, height: 470, fit: 'inside' }).toBuffer();
  const m = await sharp(fg).metadata();
  const left = Math.round((W - (m.width ?? 0)) / 2);
  const top = Math.round((470 - (m.height ?? 0)) / 2) + 34;
  return sharp(bg).composite([{ input: fg, left, top }, { input: svg(brand(p.label)) }]).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

async function fromCard(p: OgInput) {
  const quote = !!p.quote;
  const lines = wrap(p.title, quote ? 36 : 24, quote ? 4 : 3);
  const size = quote ? 46 : 70, lh = quote ? 56 : 84, y0 = quote ? 288 : 260;
  const body = lines.map((l, i) => `<text x="80" y="${y0 + i * lh}" font-family="sans-serif" font-size="${size}" font-weight="700" fill="#f5f5f4">${esc(l)}</text>`).join('');
  const inner = `
    <rect width="${W}" height="${H}" fill="#09090b"/>
    <circle cx="1060" cy="40" r="380" fill="url(#o1)"/><circle cx="80" cy="640" r="340" fill="url(#o2)"/>
    <text x="80" y="${quote ? 100 : 130}" font-family="sans-serif" font-size="26" font-weight="700" letter-spacing="5" fill="url(#gb)">${esc(p.label.toUpperCase())}</text>
    ${quote ? `<text x="72" y="240" font-family="sans-serif" font-size="130" font-weight="700" fill="url(#gb)">“</text>` : ''}
    ${body}
    ${p.foot ? `<text x="80" y="520" font-family="sans-serif" font-size="30" fill="#c9c9d1">${esc(p.foot)}</text>` : ''}
    ${brand('rivirumanthilake.github.io')}`;
  return sharp(svg(inner)).jpeg({ quality: 86 }).toBuffer();
}

export async function makeOg(p: OgInput): Promise<Buffer> {
  try {
    if (p.cover && !/^https?:/.test(p.cover)) {
      const file = await readFile(path.join(process.cwd(), 'public', p.cover.replace(/^\//, ''))).catch(() => null);
      if (file) return await fromCover(file, p);
    }
    if (p.cover && /^https?:/.test(p.cover)) {
      const res = await fetch(p.cover, { signal: AbortSignal.timeout(15000) }).catch(() => null);
      if (res && res.ok) { try { return await fromCover(Buffer.from(await res.arrayBuffer()), p); } catch {} }
    }
    return await fromCard(p);
  } catch (err) {
    console.warn('[og] could not draw a preview for "' + p.title + '", using the default image.', err);
    return sharp(await readFile(path.join(process.cwd(), 'public', 'og.png'))).jpeg({ quality: 85 }).toBuffer();
  }
}

export function ogRoute(load: () => Promise<(OgInput & { slug: string })[]>) {
  return {
    getStaticPaths: async () => (await load()).map((x) => ({ params: { slug: x.slug }, props: x })),
    GET: async ({ props }: any) =>
      new Response(new Uint8Array(await makeOg(props)), { headers: { 'Content-Type': 'image/jpeg' } }),
  };
}
