/**
 * The program as a page of Playwright, so that every test of the game can play it: `npm run -s play -- --program native/.game`.
 *
 * On a Mac and on Windows a web view of the system lies over the picture. It runs no script of ours, gets the interface bit by bit and sends back what
 * mouse and keys do. Here a browser stands in for that view and the program runs without a window, so it works on a machine without a screen too:
 * keyboard, mouse and texts belong to the view, `evaluate` runs in the program, a picture is the scene of the program with the view over it.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HOME = 'http://threert.localhost/index.html', sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function programTab(browser, folder, { width, height }) {
  const view = await browser.newPage({ viewport: { width, height } }), work = mkdtempSync(join(tmpdir(), 'owi-program-')), copy = join(folder, `play-${process.pid}.js`);
  const events = [], waiting = new Map(), queue = [], first = ['globalThis.__native.sys.canvasPictures = 1;'], listeners = { console: [], pageerror: [] }, traffic = { updates: 0, bytes: 0, whole: 0 };
  let files = {}, last = Promise.resolve(), child = null, calls = 0, shots = 0, closed = false;

  // What the view of the system may load, and nothing else.
  await view.route('**/*', (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname), known = files[path];
    const canvas = /^\/_canvas\/(\d+)\//.exec(path)?.[1];
    if (canvas) return own.evaluate((id) => globalThis.__native.c2d.toDataURL(id, 'image/png', NaN), Number(canvas))
      .then((url) => route.fulfill({ contentType: 'image/png', body: Buffer.from(url.slice(url.indexOf(',') + 1), 'base64') }), () => route.abort()).catch(() => {});
    if (path === '/index.html') return route.fulfill({ contentType: 'text/html', body: readFileSync(join(import.meta.dirname, 'view.html'), 'utf8') });
    return known && /^(image|font)\/|^text\/css/.test(known[1]) ? route.fulfill({ contentType: known[1], body: readFileSync(join(folder, '_assets', known[0])) }) : route.fulfill({ status: 404, body: '' });
  });
  await view.exposeFunction('up', (message) => {
    const event = JSON.parse(message);
    if (event.type !== 'mark') events.push(event);
  });
  await view.addInitScript(`window.ipc = { postMessage: (m) => window.up(m) }; document.addEventListener('DOMContentLoaded', () => {\n${readFileSync(join(folder, 'hud.js'), 'utf8')}\n}, { once: true });`);
  const complain = (text) => listeners.console.forEach((f) => f({ type: () => 'error', text: () => text }));
  view.on('pageerror', (e) => complain(`view: ${e.message}`));
  view.on('console', (m) => m.type() === 'error' && complain(`view: ${m.text()}`));

  // The program asks every few milliseconds: brings what has changed in the interface, takes what the person did and what it shall run.
  const server = createServer((request, reply) => {
    let body = '';
    request.on('data', (part) => (body += part)).on('end', () => {
      const { hello, update, results } = JSON.parse(body);
      reply.setHeader('Content-Type', 'application/json');
      if (hello) {
        files = hello.files;
        last = view.goto(HOME).then(() => {});
        return reply.end('{}');
      }
      if (update) {
        traffic.updates++;
        traffic.bytes += body.length;
        if (update.body !== undefined) traffic.whole++;
        last = last.then(() => view.evaluate((u) => window.applyHUD(u), update)).catch((e) => complain(`view refused an update: ${e.message.slice(0, 300)}`));
      }
      for (const { id, value, error } of results ?? []) {
        const { done, fail } = waiting.get(id);
        waiting.delete(id);
        if (error) fail(new Error(error));
        else done(value);
      }
      reply.end(JSON.stringify({ events: events.splice(0), run: queue.splice(0) }));
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));

  const stop = () => {
    child?.removeAllListeners('exit');
    child?.kill();
    for (const { fail } of waiting.values()) fail(new Error('the program was closed'));
    waiting.clear();
  };
  const start = (query) => {
    stop();
    writeFileSync(copy, `${first.join('\n')}\n${readFileSync(join(folder, 'sample.js'), 'utf8')}\n;(${bridge})(${server.address().port});\n`);
    child = spawn(join(folder, process.platform === 'win32' ? 'threert-hybrid.exe' : 'threert-hybrid'),
      ['--script', copy, '--size', `${width}x${height}`, '--query', query, '--shot', join(work, 'spare.png'), '--frames', '100000000', '--timeout', '100000'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let rest = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (part) => {
      const lines = (rest + part).split('\n');
      rest = lines.pop();
      for (const line of lines) if (/^\[error\]|validation error/i.test(line)) complain(line);
    });
    child.on('exit', (code, signal) => {
      closed = true;
      complain(`the program ended: ${code ?? signal}`);
      for (const { fail } of waiting.values()) fail(new Error('the program crashed'));
    });
  };

  /** What the person has done is on its way to the program. (Messages of the view arrive in their order: when this one has, so have those before it.) */
  const heard = () => view.evaluate(() => window.up?.('{"type":"mark"}')).catch(() => {});

  const own = {
    traffic,
    on: (what, f) => void listeners[what]?.push(f),
    isClosed: () => closed,
    addInitScript: async (f, arg) => void first.push(typeof f === 'function' ? `(${f})(${JSON.stringify(arg) ?? ''});` : f),
    goto: async (url) => start(new URL(url).search.slice(1)),
    async evaluate(f, arg) {
      await heard();
      return new Promise((done, fail) => {
        if (closed) return fail(new Error('the program crashed'));
        const id = ++calls;
        waiting.set(id, { done, fail });
        queue.push({ id, code: typeof f === 'function' ? `(${f})(${JSON.stringify(arg) ?? ''})` : f });
      });
    },
    /** What the person sees: the last picture of the program and the interface over it. */
    async screenshot({ path, type = 'png', quality } = {}) {
      await sleep(120);
      await last;
      const scene = join(work, `${++shots}.png`);
      await own.evaluate((to) => void globalThis.__native.sys.shot(to), scene);
      for (let i = 0; i < 600 && !existsSync(scene); i++) await sleep(100);
      await sleep(250);
      const layer = await view.screenshot({ omitBackground: true }), sheet = await browser.newPage({ viewport: { width, height } });
      const url = (b) => `data:image/png;base64,${b.toString('base64')}`, style = 'position:absolute;inset:0;width:100%';
      await sheet.setContent(`<body style="margin:0"><img src="${url(readFileSync(scene))}" style="${style}"><img src="${url(layer)}" style="${style}">`);
      const picture = await sheet.screenshot({ path, type, ...(quality && { quality }) });
      await sheet.close();
      rmSync(scene);
      return picture;
    },
    /** Runs in the view instead, to see what a person sees of the interface. */
    evaluateView: (f, arg) => view.evaluate(f, arg),
    /** The interface alone. */
    layer: async (path) => (await sleep(150), await last, view.screenshot({ path, omitBackground: true })),
    async close() {
      closed = true;
      stop();
      server.close();
      await view.close();
      rmSync(copy, { force: true });
      rmSync(work, { recursive: true, force: true });
    },
  };
  return new Proxy(view, { get: (page, name) => (name in own ? own[name] : typeof page[name] === 'function' ? page[name].bind(page) : page[name]) });
}

/** Runs behind the game in the program and does what the host does with the view of the system. */
function bridge(port) {
  const { sys } = globalThis.__native, results = [], post = (body) => fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json());
  void (async () => {
    await post({ hello: { files: sys.files } });
    for (let reset = false; ; await new Promise((done) => setTimeout(done, 8))) {
      const update = sys.hudFlush(performance.now(), reset), { events, run } = await post({ update, results: results.splice(0) });
      reset = false;
      for (const event of events) {
        if (event.type === 'hud-ready') reset = true;
        else sys.hudEvent(event);
      }
      for (const { id, code } of run) void (async () => {
        try {
          results.push({ id, value: (await (0, eval)(code)) ?? null });
        } catch (e) {
          results.push({ id, error: `${e?.message ?? e}\n${e?.stack ?? ''}` });
        }
      })();
    }
  })();
}
