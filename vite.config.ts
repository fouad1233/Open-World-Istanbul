import { createReadStream, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const src = (path: string): string => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

/**
 * Vite lists the public folder once, at start, and does not watch the thousands of map tiles. This serves them straight from
 * the disk, so a world that was compiled while the server runs shows up at once.
 */
const worldFiles: Plugin = {
  name: 'owi-world-files',
  configureServer(server) {
    const root = fileURLToPath(new URL('./public/worlds', import.meta.url));
    server.middlewares.use('/worlds', (req, res, next) => {
      const path = decodeURIComponent((req.url ?? '').split('?')[0]!);
      // `?import`: a module of the source folder /worlds, not a file of the public one.
      if (path.includes('..') || /[?&]import\b/.test(req.url ?? '')) return next();
      try {
        const file = statSync(root + path);
        if (!file.isFile()) return next();
        res.setHeader('Content-Type', path.endsWith('.json') ? 'application/json' : 'application/octet-stream');
        res.setHeader('Content-Length', file.size);
        res.setHeader('Cache-Control', 'no-cache');
        createReadStream(root + path).pipe(res);
      } catch {
        res.statusCode = 404;
        res.end();
      }
    });
  },
};

/**
 * Without hot reload Vite does not tell `import.meta.glob` about new and deleted files, so content packs that are made while
 * the server runs would stay unknown. This forgets the modules with such a list whenever a file comes or goes.
 */
const freshLists = new Set<string>();
const newFiles: Plugin = {
  name: 'owi-new-files',
  enforce: 'pre',
  transform(code, id) {
    if (code.includes('import.meta.glob')) freshLists.add(id);
  },
  configureServer(server) {
    const forget = (): void => {
      const graph = server.environments.client.moduleGraph;
      for (const id of freshLists) {
        const module = graph.getModuleById(id);
        if (module) graph.invalidateModule(module);
      }
    };
    server.watcher.on('add', forget).on('unlink', forget);
  },
};

export default defineConfig({
  plugins: [worldFiles, newFiles],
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
