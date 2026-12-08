import { allWork } from '../../../lib/content';
import { ogRoute } from '../../../lib/og';
import { workImages } from '../../../lib/images';

const r = ogRoute(async () =>
  (await allWork()).map((e) => ({ slug: e.id, cover: workImages(e.data)[0], title: e.data.title, label: e.data.client || e.data.type })));
export const getStaticPaths = r.getStaticPaths;
export const GET = r.GET;
