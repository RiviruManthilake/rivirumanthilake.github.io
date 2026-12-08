import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const IMG = /\.(avif|webp|jpe?g|png|gif|svg)$/i;
const VID = /\.(mp4|m4v|webm|mov|ogv)$/i;
const same = (a: string, b: string) => { try { return decodeURIComponent(a) === decodeURIComponent(b); } catch { return a === b; } };

// Returns every file for an item: [cover, ...rest]. With a `folder`, files come from public/<folder>, sorted A-Z.
// The cover is the first IMAGE. Videos are slides after it, in A-Z order.
export function workImages(d: { title: string; cover?: string; gallery?: string[]; folder?: string }): string[] {
  const extra = d.gallery ?? [];
  if (!d.folder) return [d.cover!, ...extra];

  const rel = d.folder.replace(/^\/+|\/+$/g, '');
  const root = path.resolve(process.cwd(), 'public');
  const dir = path.resolve(root, rel);
  if (!dir.startsWith(root + path.sep) || !existsSync(dir))
    throw new Error(`"${d.title}": the folder "${d.folder}" was not found inside the public/ folder.`);

  const all = readdirSync(dir);
  all.filter((f) => /\.avi$/i.test(f)).forEach((f) =>
    console.warn(`[folder] "${d.title}": skipped ${f}. Browsers cannot play .avi. Convert it with:\n  ffmpeg -i "${f}" -c:v libx264 -crf 23 -preset slow -c:a aac -movflags +faststart "${f.replace(/\.avi$/i, '.mp4')}"`));

  const files = all
    .filter((f) => IMG.test(f) || VID.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))   // A-Z, and 2 comes before 10
    .map((f) => `/${rel}/${encodeURIComponent(f)}`);

  const first = d.cover ?? files.find((f) => IMG.test(f));
  if (!first) throw new Error(`"${d.title}": the folder "${d.folder}" needs at least one image to use as the thumbnail.`);
  const list = [first, ...files.filter((f) => !same(f, first))];
  extra.forEach((g) => { if (!list.includes(g)) list.push(g); });
  return list;
}
