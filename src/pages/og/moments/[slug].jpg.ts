import { allMoments } from '../../../lib/content';
import { ogRoute } from '../../../lib/og';

const r = ogRoute(async () =>
  (await allMoments()).map((e) => ({ slug: e.id, cover: e.data.images[0], title: e.data.title, label: e.data.event || e.data.category })));
export const getStaticPaths = r.getStaticPaths;
export const GET = r.GET;
