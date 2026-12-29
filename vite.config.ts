import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Include lazy-loaded chunks (including Capacitor's web implementations) in
// the service worker's precache manifest, not just assets referenced by HTML.
function precacheManifest(): Plugin {
  return {
    name: 'aintflix-precache-manifest',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter((fileName) => fileName.startsWith('assets/') && !fileName.endsWith('.map'))
        .map((fileName) => `/${fileName}`)
        .sort();
      this.emitFile({
        type: 'asset',
        fileName: 'precache-manifest.json',
        source: JSON.stringify(assets),
      });
    },
    async closeBundle() {
      // public/sw.js is copied by Vite. Version its cache name after the build
      // so browsers install the new worker when hashed assets change.
      const outDir = resolve(process.cwd(), 'dist');
      const [manifest, html, worker] = await Promise.all([
        readFile(resolve(outDir, 'precache-manifest.json'), 'utf8'),
        readFile(resolve(outDir, 'index.html'), 'utf8'),
        readFile(resolve(outDir, 'sw.js'), 'utf8'),
      ]);
      const version = createHash('sha256').update(manifest).update(html).digest('hex').slice(0, 12);
      await writeFile(
        resolve(outDir, 'sw.js'),
        worker.replace('aintflix-shell-v2', `aintflix-shell-${version}`)
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), precacheManifest()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
});
