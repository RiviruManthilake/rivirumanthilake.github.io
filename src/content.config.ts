import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    type: z.enum(['post', 'video', 'website', 'branding', 'other']),
    cover: z.string(),                       // e.g. "/work/my-image.jpg" (file lives in public/work/)
    gallery: z.array(z.string()).optional(), // extra images
    date: z.coerce.date(),
    client: z.string().optional(),
    description: z.string(),
    skills: z.array(z.string()).default([]),
    videoUrl: z.string().optional(),
    liveUrl: z.string().optional(),
    featured: z.boolean().default(false),
  }),
});

export const collections = { work };
