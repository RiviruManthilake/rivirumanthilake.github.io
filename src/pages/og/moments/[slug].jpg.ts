import { allMoments } from '../../../lib/content';
import { ogRoute } from '../../../lib/og';
import { workImages } from '../../../lib/images';

const r = ogRoute(async () =>
  (await allMoments()).map((e) => ({ slug: e.id, cover: workImages({ title: e.data.title, cover: e.data.cover ?? e.data.images?.[0], gallery: e.data.images?.slice(1), folder: e.data.folder })[0], title: e.data.title, label: e.data.event || e.data.category })));
export const getStaticPaths = r.getStaticPaths;
export const GET = r.GET;
