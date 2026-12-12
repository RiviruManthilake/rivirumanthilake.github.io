import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    type: z.string().min(1),
    cover: z.string().optional(),            // thumbnail. Not needed when you give a folder
    folder: z.string().optional(),           // e.g. "/work/kmn" = public/work/kmn. First image A-Z is the cover, the rest follow
    gallery: z.array(z.string()).optional(),
    date: z.coerce.date(),
    client: z.string().optional(),
    collab: z.string().optional(),       // name of the person you worked with
    collabUrl: z.string().optional(),    // their link (opens in a new tab)
    description: z.string(),
    skills: z.array(z.string()).default([]),
    videoUrl: z.string().optional(),
    videoRatio: z.string().optional(),
    sourceUrl: z.string().optional(),
    liveUrl: z.string().optional(),
    featured: z.boolean().default(false),
  }).refine((d) => d.cover || d.folder, { message: 'Add a cover image or a folder' }),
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
    category: z.string().default('Moment'),
    event: z.string().optional(),
    date: z.coerce.date(),
    images: z.array(z.string()).optional(),  // a list of images, or...
    folder: z.string().optional(),           // ...a folder (first image A-Z is the cover)
    cover: z.string().optional(), // optional: which image of the folder is the thumbnail
    caption: z.string().default(''),
    draft: z.boolean().default(false),
  }).refine((d) => d.folder || d.images?.length, { message: 'Add images or a folder' }),
});

export const collections = { work, testimonials, moments };
