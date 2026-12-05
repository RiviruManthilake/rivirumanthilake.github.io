import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rivirumanthilake.github.io',
  redirects: { '/contact': '/about/#connect' },
  vite: { build: { cssMinify: false } }, // keeps backdrop-filter alive in production
});
