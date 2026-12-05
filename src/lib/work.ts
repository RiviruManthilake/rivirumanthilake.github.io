import type { CollectionEntry } from 'astro:content';

export function toWork(e: CollectionEntry<'work'>) {
  const d = e.data;
  return {
    id: e.id,
    title: d.title,
    type: d.type as string,
    description: d.description,
    client: d.client ?? '',
    date: d.date.toISOString().slice(0, 10),
    skills: d.skills,
    images: [d.cover, ...(d.gallery ?? [])],
    videoUrl: d.videoUrl ?? '',
    liveUrl: d.liveUrl ?? '',
  };
}
export type Work = ReturnType<typeof toWork>;
