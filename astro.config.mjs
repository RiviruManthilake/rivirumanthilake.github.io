import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rivirumanthilake.github.io',
  redirects: { '/home': '/', '/contact': '/about/#connect' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  build: { inlineStylesheets: 'always' },   // CSS is inlined, so the page can paint straight away
  vite: { build: { cssMinify: false } },    // keeps backdrop-filter alive in production
});
