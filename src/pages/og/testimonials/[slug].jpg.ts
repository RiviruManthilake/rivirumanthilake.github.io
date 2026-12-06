import { allTestimonials } from '../../../lib/content';
import { ogRoute } from '../../../lib/og';

const r = ogRoute(async () =>
  (await allTestimonials()).map((e) => ({
    slug: e.id, title: '“' + e.data.quote + '”', label: 'Kind words', quote: true,
    foot: [e.data.name, [e.data.role, e.data.org].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
  })));
export const getStaticPaths = r.getStaticPaths;
export const GET = r.GET;
