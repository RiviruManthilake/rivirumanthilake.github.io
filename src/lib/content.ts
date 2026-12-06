import { getCollection } from 'astro:content';
import { SECTIONS } from '../config';

// drafts show in `npm run dev` but never on the live site
const live = ({ data }: any) => !(import.meta.env.PROD && data.draft);

export const allWork = () => getCollection('work');
export const allMoments = async () => (SECTIONS.recognition ? getCollection('moments', live) : []);
export const allTestimonials = async () => (SECTIONS.recognition ? getCollection('testimonials', live) : []);
