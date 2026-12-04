import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://rivirumanthilake.github.io",
  vite: {
    build: { cssMinify: false },
  },
});
