import type { CollectionEntry } from 'astro:content';
import { workImages } from './images';

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function toWork(e: CollectionEntry<'work'>) {
  const d = e.data;
  return {
    id: e.id, slug: e.id, url: `/work/${e.id}/`, title: d.title, type: d.type as string, description: d.description,
    client: d.client ?? '', collab: d.collab ?? '', collabUrl: d.collabUrl ?? '', clientLabel: 'Client', date: iso(d.date), skills: d.skills,
    images: workImages(d),
    videoUrl: d.videoUrl ?? '', videoRatio: d.videoRatio ?? '', sourceUrl: d.sourceUrl ?? '', liveUrl: d.liveUrl ?? '',
    parent: '/work/', parentTitle: 'Work • Riviru Manthilake',
  };
}
export type Work = ReturnType<typeof toWork>;

export function toMoment(e: CollectionEntry<'moments'>): Work {
  const d = e.data;
  return {
    id: e.id, slug: e.id, url: `/moments/${e.id}/`, title: d.title, type: d.category, description: d.caption,
    client: d.event ?? '', collab: '', collabUrl: '', clientLabel: 'Event', date: iso(d.date), skills: [],
    images: workImages({ title: d.title, cover: d.cover ?? d.images?.[0], gallery: d.images?.slice(1), folder: d.folder }), videoUrl: '', videoRatio: '', sourceUrl: '', liveUrl: '',
    parent: '/recognition/', parentTitle: 'Recognition • Riviru Manthilake',
  };
}
