import { SITE, SECTIONS } from '../config';
import { allWork, allMoments, allTestimonials } from '../lib/content';

const day = (d?: Date) => (d ? d.toISOString().slice(0, 10) : undefined);

export const GET = async () => {
  const urls: { u: string; d?: string }[] = [
    { u: '/' }, { u: '/work/' }, { u: '/about/' },
    ...(SECTIONS.recognition ? [{ u: '/recognition/' }] : []),
    ...(await allWork()).map((e) => ({ u: `/work/${e.id}/`, d: day(e.data.date) })),
    ...(await allMoments()).map((e) => ({ u: `/moments/${e.id}/`, d: day(e.data.date) })),
    ...(await allTestimonials()).map((e) => ({ u: `/testimonials/${e.id}/`, d: day(e.data.date) })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((x) => `  <url><loc>${SITE.url}${x.u}</loc>${x.d ? `<lastmod>${x.d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
