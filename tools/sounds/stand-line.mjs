/**
 * A slow line between the page and the dev server: HTTP/2 like the published page, one bandwidth for all files, the most urgent file first
 * (the browser says how urgent a file is in the header `priority`). `/pretend/<kB>` gives a file of that size: the map that loads meanwhile.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createSecureServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TICK = 5, PIECE = 16384;
/** Without its web socket the client of Vite only complains and asks for the page again. */
const NO_CLIENT = Buffer.from('export const createHotContext = () => ({ accept() {}, dispose() {}, prune() {}, on() {} }), injectQuery = (url) => url, updateStyle = () => {}, removeStyle = () => {};');

export async function slowLine(base, megabits, delay = 40) {
  const dir = mkdtempSync(join(tmpdir(), 'owi-line-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', `${dir}/key.pem`, '-out', `${dir}/cert.pem`], { stdio: 'ignore' });
  const server = createSecureServer({ key: readFileSync(`${dir}/key.pem`), cert: readFileSync(`${dir}/cert.pem`), allowHTTP1: true });
  rmSync(dir, { recursive: true });
  let limited = false, budget = 0;
  const files = new Set(), log = [];
  server.on('request', async (req, res) => {
    const urgency = Number(/u=(\d)/.exec(req.headers.priority ?? '')?.[1] ?? 3), asked = Date.now();
    const pretend = /^\/pretend\/(\d+)/.exec(req.url), own = pretend || req.url.startsWith('/@vite/client'), up = own ? null : await fetch(new URL(req.url, base)).catch(() => null);
    let body = pretend ? Buffer.alloc(pretend[1] * 1000, 7) : own ? NO_CLIENT : up ? Buffer.from(await up.arrayBuffer()) : Buffer.alloc(0), status = own ? 200 : (up?.status ?? 502);
    const head = { 'content-type': up?.headers.get('content-type') ?? (own && !pretend ? 'text/javascript' : 'application/octet-stream'), 'accept-ranges': 'bytes', 'cache-control': /\/(sounds|music)\//.test(req.url) ? 'max-age=600' : 'no-store' };
    const range = status === 200 && /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
    if (range) {
      const from = Number(range[1]), to = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
      head['content-range'] = `bytes ${from}-${to}/${body.length}`;
      body = body.subarray(from, to + 1);
      status = 206;
    }
    if (limited) await new Promise((r) => setTimeout(r, delay));
    if (res.destroyed || res.stream?.destroyed) return;
    res.writeHead(status, { ...head, 'content-length': body.length });
    const file = { res, body, at: 0, urgency, full: false };
    res.on('drain', () => (file.full = false));
    res.on('close', () => files.delete(file));
    res.on('finish', () => limited && /\/(sounds|music)\//.test(req.url) && log.push(`${req.url.split('/').pop()}${range ? ` from ${Math.round(range[1] / 1000)} kB` : ''} u=${urgency} ${((Date.now() - asked) / 1000).toFixed(1)} s`));
    files.add(file);
  });
  const timer = setInterval(() => {
    budget = limited ? Math.min(budget + (megabits * 1e6) / 8 * (TICK / 1000), 65536) : Infinity;
    while (budget > 0) {
      let next = null;
      for (const f of files) if (!f.full && (!next || f.urgency < next.urgency)) next = f;
      if (!next) break;
      // Files of the same urgency take turns.
      files.delete(next);
      const piece = next.body.subarray(next.at, next.at + Math.min(PIECE, budget));
      next.at += piece.length;
      budget -= piece.length || 1;
      if (next.at >= next.body.length) next.res.end(piece);
      else {
        next.full = !next.res.write(piece);
        files.add(next);
      }
    }
  }, TICK);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `https://localhost:${server.address().port}`, log, limit: () => (limited = true, budget = 0), close: () => (clearInterval(timer), server.close()) };
}
