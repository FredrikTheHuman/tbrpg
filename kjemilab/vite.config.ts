import { defineConfig } from 'vite';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// dev/*.html er isolerte testsider for enkeltdeler (glass, flammer, utstyr …). De er med i
// utviklingsserveren, men ikke i produksjonsbygget.
const devPages = readdirSync(resolve(import.meta.dirname, 'dev')).filter((f) => f.endsWith('.html'));

// «npm run build:lenke»: til nettsteder som bare deler ut kjente filtyper. Modeller og lyskart legges i JSON (se src/render/hent.ts).
const TYPER: Record<string, string> = { '.glb': 'model/gltf-binary', '.exr': 'image/x-exr' };
const somJson = {
  name: 'modeller-som-json',
  writeBundle(o: { dir?: string }) {
    const mappe = resolve(o.dir!, 'assets');
    for (const f of readdirSync(mappe)) {
      const filtype = TYPER[f.slice(-4)];
      if (!filtype) continue;
      const sti = resolve(mappe, f);
      writeFileSync(sti + '.json', JSON.stringify({ filtype, base64: readFileSync(sti).toString('base64') }));
      rmSync(sti);
    }
  },
};

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'lenke' ? [somJson] : [],
  build: {
    outDir: mode === 'lenke' ? 'dist-lenke' : 'dist',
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
