import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// dev/*.html er isolerte testsider for enkeltdeler (glass, flammer, utstyr …). De er med i
// utviklingsserveren, men ikke i produksjonsbygget.
const devPages = readdirSync(resolve(import.meta.dirname, 'dev')).filter((f) => f.endsWith('.html'));

export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: Object.fromEntries([
        ['index', resolve(import.meta.dirname, 'index.html')],
        ...(mode === 'dev-pages' ? devPages.map((f) => [f.replace('.html', ''), resolve(import.meta.dirname, 'dev', f)]) : []),
      ]),
    },
  },
}));
