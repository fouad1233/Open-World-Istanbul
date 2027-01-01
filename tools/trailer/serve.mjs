/** Serves a folder that `vite build` wrote: nothing else of the game's server is needed. */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
};

/** `{ url, close }` of a server on a free port of this machine. */
export async function serve(folder) {
  const root = resolve(folder);
  statSync(join(root, 'index.html'));
  const server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]), file = resolve(root, `.${path.endsWith('/') ? `${path}index.html` : path}`);
    let size = null;
    try {
      const s = statSync(file);
      if (s.isFile() && file.startsWith(root + sep)) size = s.size;
    } catch { /* answered below */ }
    if (size === null) return void res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Content-Length': size });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/index.html`, close: () => server.close() };
}
