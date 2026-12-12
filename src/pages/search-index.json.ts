import { SECTIONS, TIMELINE, SKILLS, LEARNING } from '../config';
import { workImages } from '../lib/images';
import { allWork, allMoments, allTestimonials } from '../lib/content';

const time = (d?: Date) => (d ? d.valueOf() : 0);

export const GET = async () => {
  const work = (await allWork()).sort((a, b) => time(b.data.date) - time(a.data.date));
  const moments = (await allMoments()).sort((a, b) => time(b.data.date) - time(a.data.date));
  const tests = (await allTestimonials()).sort((a, b) => time(b.data.date) - time(a.data.date));

  const items: any[] = [
    ...work.map((e) => ({
      k: 'work', t: e.data.title, s: [e.data.type, e.data.client].filter(Boolean).join(' · '),
      x: [e.data.description, e.data.skills.join(' '), e.data.client, e.data.collab, e.data.type, e.data.date.getFullYear()].filter(Boolean).join(' '),
      u: `/work/${e.id}/`, i: workImages(e.data)[0],
    })),
    ...moments.map((e) => ({
      k: 'moment', t: e.data.title, s: [e.data.category, e.data.event].filter(Boolean).join(' · '),
      x: [e.data.caption, e.data.event, e.data.category, e.data.date.getFullYear()].filter(Boolean).join(' '),
      u: `/moments/${e.id}/`, i: workImages({ title: e.data.title, cover: e.data.cover ?? e.data.images?.[0], gallery: e.data.images?.slice(1), folder: e.data.folder })[0],
    })),
    ...tests.map((e) => ({
      k: 'testimonial', t: e.data.name, s: [e.data.role, e.data.org].filter(Boolean).join(', '),
      x: [e.data.quote, e.data.org].filter(Boolean).join(' '), u: `/testimonials/${e.id}/`,
    })),
    { k: 'page', m: 1, t: 'About', s: 'Story, experience and skills', u: '/about/',
      x: 'about me story kingswood college media network research university peradeniya experience ' + SKILLS.flatMap((g) => g.items).join(' ') + ' ' + LEARNING.join(' ') },
    { k: 'page', m: 1, t: 'All work', s: 'Every project in one place', u: '/work/', x: 'work projects portfolio gallery designs websites videos posts' },
    ...(SECTIONS.recognition ? [{ k: 'page', m: 1, t: 'Recognition', s: 'Testimonials and moments', u: '/recognition/', x: 'recognition testimonials reviews moments competitions awards events' }] : []),
    { k: 'page', m: 1, t: 'Contact and social links', s: 'Email, WhatsApp, GitHub and more', u: '/about/#connect', x: 'contact email whatsapp github linkedin instagram behance connect social' },
    { k: 'page', m: 1, t: 'Start a project', s: 'Answer a few quick questions', u: '#brief', a: 'brief', x: 'hire project brief quote talk contact work with me' },
    ...TIMELINE.map((t) => ({ k: 'page', t: t.title, s: 'About · ' + t.tag, u: '/about/', x: t.place + ' ' + t.text })),
  ];
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json' } });
};
