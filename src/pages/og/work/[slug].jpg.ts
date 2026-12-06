import { allWork } from '../../../lib/content';
import { ogRoute } from '../../../lib/og';

const r = ogRoute(async () =>
  (await allWork()).map((e) => ({ slug: e.id, cover: e.data.cover, title: e.data.title, label: e.data.client || e.data.type })));
export const getStaticPaths = r.getStaticPaths;
export const GET = r.GET;
