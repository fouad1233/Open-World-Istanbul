import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (path: string): string => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

export default defineConfig({
  // GitHub Pages serves the game from /<repo>/; relative URLs work there, on itch.io and from any folder.
  base: './',
  resolve: {
    alias: [
      { find: /^@contracts$/, replacement: src('contracts/index.ts') },
      { find: /^@core$/, replacement: src('core/index.ts') },
      { find: /^@kit$/, replacement: src('kit/index.ts') },
      { find: /^@(contracts|core|kit|modules|content)\//, replacement: `${src('')}$1/` },
      // Addons import plain "three"; one build of three.js is enough.
      { find: /^three$/, replacement: 'three/webgpu' },
    ],
  },
  server: {
    port: 5173,
    strictPort: true,
    // Tools share one server: pages must not reload while a screenshot is taken, but edits must be served.
    hmr: process.env.OWI_NO_HMR ? false : undefined,
    watch: { ignored: ['**/public/worlds/**', '**/shots/**', '**/tools/geo/.cache/**', '**/dist/**'] },
  },
  build: { target: 'es2023', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], environment: 'node', testTimeout: 20000 },
});
