import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    type: z.enum(['post', 'video', 'website', 'branding', 'other']),
    cover: z.string(),
    gallery: z.array(z.string()).optional(),
    date: z.coerce.date(),
    client: z.string().optional(),
    description: z.string(),
    skills: z.array(z.string()).default([]),
    videoUrl: z.string().optional(),
    liveUrl: z.string().optional(),
    featured: z.boolean().default(false),
  }),
});

// draft: true items show in `npm run dev` but are hidden on the live site
const testimonials = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/testimonials' }),
  schema: z.object({
    name: z.string(),
    role: z.string().optional(),
    org: z.string().optional(),
    quote: z.string(),
    photo: z.string().optional(),
    date: z.coerce.date().optional(),
    draft: z.boolean().default(false),
  }),
});

const moments = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/moments' }),
  schema: z.object({
    title: z.string(),
    category: z.string().default('Moment'),   // e.g. Competition, Award, Event
    event: z.string().optional(),
    date: z.coerce.date(),
    images: z.array(z.string()).min(1),
    caption: z.string().default(''),
    draft: z.boolean().default(false),
  }),
});

export const collections = { work, testimonials, moments };
