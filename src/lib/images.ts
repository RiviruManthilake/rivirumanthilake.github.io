import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const EXT = /\.(avif|webp|jpe?g|png|gif|svg)$/i;

// Returns every image for a work: [cover, ...gallery]. With a `folder`, the images come from public/<folder>, sorted A-Z.
export function workImages(d: { title: string; cover?: string; gallery?: string[]; folder?: string }): string[] {
  const extra = d.gallery ?? [];
  if (!d.folder) return [d.cover!, ...extra];

  const rel = d.folder.replace(/^\/+|\/+$/g, '');
  const root = path.resolve(process.cwd(), 'public');
  const dir = path.resolve(root, rel);
  if (!dir.startsWith(root + path.sep) || !existsSync(dir))
    throw new Error(`"${d.title}": the folder "${d.folder}" was not found inside the public/ folder.`);

  const files = readdirSync(dir)
    .filter((f) => EXT.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))   // A-Z, and 2 comes before 10
    .map((f) => `/${rel}/${encodeURIComponent(f)}`);

  const list = d.cover ? [d.cover, ...files.filter((f) => f !== d.cover)] : files;   // an explicit cover goes first
  extra.forEach((g) => { if (!list.includes(g)) list.push(g); });
  if (!list.length) throw new Error(`"${d.title}": no images found in "${d.folder}".`);
  return list;
}
