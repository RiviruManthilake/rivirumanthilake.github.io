import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    type: z.enum(['post', 'video', 'website', 'branding', 'other']),
    cover: z.string().optional(),            // thumbnail. Not needed when you give a folder
    folder: z.string().optional(),           // e.g. "/work/kmn" = public/work/kmn. First image A-Z is the cover, the rest are the gallery
    gallery: z.array(z.string()).optional(),
    date: z.coerce.date(),
    client: z.string().optional(),
    description: z.string(),
    skills: z.array(z.string()).default([]),
    videoUrl: z.string().optional(),         // YouTube, Vimeo, Facebook, Google Drive, or a direct .mp4 link
    videoRatio: z.string().optional(),       // optional shape of the video, e.g. "9/16" for reels. Default 16/9
    sourceUrl: z.string().optional(),        // link to the original post: adds a "View original post" button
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
    images: z.array(z.string()).min(1),
    caption: z.string().default(''),
    draft: z.boolean().default(false),
  }),
});

export const collections = { work, testimonials, moments };
