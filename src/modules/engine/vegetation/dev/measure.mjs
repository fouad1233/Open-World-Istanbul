#!/usr/bin/env node
/**
 * How alike are the levels of every plant where they change, and does anything open between them? Prints one line per plant; what the numbers mean: README.md.
 *   node src/modules/engine/vegetation/dev/measure.mjs [--shapes 5,24] [--out folder for pictures] [--webgl]
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { launchBrowser } from '../../../../../tools/lib/browser.mjs';
import { browserSlot, devServer } from '../../../../../tools/lib/dev-server.mjs';

const { values: o } = parseArgs({ options: { shapes: { type: 'string' }, out: { type: 'string' }, webgl: { type: 'boolean' } } });
/** Distances of a 12 m tree: middle of a change, and beyond both of its ends (`reach.ts`). */
const band = { mid: 24.25, pic: 91, from: 17, to: 32, pfrom: 80, pto: 107 };

let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}
const base = await devServer(), release = await browserSlot('light'), browser = await launchBrowser(playwright), all = [];
if (o.out) mkdirSync(o.out, { recursive: true });
const save = (name, base64) => writeFileSync(`${o.out}/${name}`, Buffer.from(base64, 'base64'));
try {
  const tab = await browser.newPage({ viewport: { width: 480, height: 300 } });
  tab.on('pageerror', (e) => console.error(e.stack || e.message));
  await tab.goto(`${base}/src/modules/engine/vegetation/dev/index.html?quality=low${o.webgl ? '&webgl' : ''}`, { waitUntil: 'commit' });
  await tab.waitForFunction('window.__shot && (window.__shot.done || window.__shot.error)', null, { timeout: 170000, polling: 200 });
  const { error, done } = await tab.evaluate('window.__shot');
  if (error) throw new Error(error);
  const shapes = o.shapes ? o.shapes.split(',').map(Number) : Array.from({ length: done.plants }, (_, i) => i);
  for (const shape of shapes) {
    const r = await tab.evaluate(async ({ shape, band, sheet }) => {
      const b = window.bench, s = b.SHAPES[shape], f = b.sizeFactor(s.height), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, pics = [];
      b.plant([{ x: 0, y: 0, z: 0, shape, yaw: Math.PI, scale: 1, rank: 0 }]);
      const box = (d) => [Math.max(64, Math.min(1008, Math.ceil(((Math.max(s.radius, 0.5) * 2.9) / (d * f)) * 530 / 16) * 16)), Math.max(48, Math.min(640, Math.ceil(((s.height * 1.35 + 0.4) / (d * f)) * 530)))];
      const shot = async (d, as, around) => { b.look(shape, { distance: d * f, around, as: as * f, aim: 0.48 }); await b.steps(1); return b.alone(box(d)); };
      const pair = async (d, a1, a2, name) => {
        const o = { area: [], light: [], outline: [], pixels: [], sun: [], shade: [] };
        for (const around of [20, 110, 200, 290]) {
          const p = await shot(d, a1, around), q = await shot(d, a2, around), n = b.numbers(p), m = b.numbers(q), t = b.shared(p, q);
          o.area.push(m.area / n.area); o.light.push(m.light / n.light); o.outline.push(t.outline); o.pixels.push(t.pixels);
          (around === 20 ? o.sun : around === 200 ? o.shade : []).push(m.light / n.light);
          if (sheet && (around === 20 || around === 200)) pics.push([`${name}-${around}-a`, await b.png(p, n.light * 3)], [`${name}-${around}-b`, await b.png(q, n.light * 3)]);
        }
        return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +avg(v).toFixed(3)]));
      };
      const fewer = await pair(band.mid, 14, 45, 'fewer'), soft = await pair(band.pic, 45, 81, 'soft'), picture = await pair(band.pic, 81, 115, 'picture'), way = [];
      if (sheet) for (const [from, to, a1, a2] of [[band.from, band.to, 14, 45], [band.pfrom, band.pto, 81, 115]]) {
        const row = [], mid = (from + to) / 2, one = await shot(mid, a1, 20), two = await shot(mid, a2, 20), n = b.numbers(one), m = b.numbers(two);
        for (let i = 0; i <= 10; i++) { const as = from + ((to - from) * i) / 10, x = await shot(mid, as, 20), k = b.numbers(x), t = b.shared(one, two, x); row.push([+as.toFixed(1), +(k.area / n.area).toFixed(3), +(k.light / n.light).toFixed(3), +t.holes.toFixed(3)]); if (i % 2 === 0 || i === 5) pics.push([`${from < 50 ? 'way' : 'pway'}-${String(i).padStart(2, '0')}`, await b.png(x, n.light * 3)]); }
        way.push({ ends: [+(m.area / n.area).toFixed(3), +(m.light / n.light).toFixed(3)], row });
      }
      return { name: `${b.PLANTS[s.plant].id}-${s.variant}`, fewer, soft, picture, way, pics };
    }, { shape, band, sheet: !!o.out });
    const line = (o) => `area ${o.area.toFixed(2)} light ${o.light.toFixed(2)} (sun ${o.sun.toFixed(2)} shade ${o.shade.toFixed(2)}) outline ${o.outline.toFixed(2)}`;
    console.log(`${String(shape).padStart(2)} ${r.name.padEnd(14)} fewer: ${line(r.fewer)} | soft: area ${r.soft.area.toFixed(2)} light ${r.soft.light.toFixed(2)} | picture: ${line(r.picture)}`);
    for (const w of r.way) console.log(`     way (distance, area, light, holes) ends ${w.ends}: ${w.row.map((x) => x.join('/')).join('  ')}`);
    if (o.out) r.pics.forEach(([n, p]) => save(`${r.name}-${n}.png`, p)); delete r.pics; all.push(r);
  }
  const mean = (g) => (all.reduce((a, r) => a + g(r), 0) / all.length).toFixed(3), worst = (g) => Math.max(...all.map(g)).toFixed(3);
  for (const k of ['fewer', 'soft', 'picture']) console.log(k, 'mean |area-1|', mean((r) => Math.abs(r[k].area - 1)), 'worst', worst((r) => Math.abs(r[k].area - 1)), '| mean |light-1|', mean((r) => Math.abs(r[k].light - 1)), 'worst', worst((r) => Math.abs(r[k].light - 1)), '| mean outline', mean((r) => r[k].outline), 'least', (-worst((r) => -r[k].outline)).toFixed(3));
} finally {
  await browser.close();
  release();
}
