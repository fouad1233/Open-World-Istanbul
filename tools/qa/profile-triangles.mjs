/**
 * What the graphics card is asked to draw: triangles and draw calls per place, preset, pass and module.
 * Counts every object the renderer hands to its backend, so culling, levels of detail and instances are all in the numbers.
 * Called by `profile.mjs --triangles`.
 */
import { readFileSync, writeFileSync } from 'node:fs';

/** Street level, looking at what a player looks at. */
export const PLACES = {
  taksim: 'at=41.03695,28.98515&heading=230', istiklal: 'at=41.03365,28.97795&heading=225', galata: 'at=41.02520,28.97425&heading=5', eminonu: 'at=41.01745,28.97155&heading=190',
  sultanahmet: 'at=41.00690,28.97760&heading=35', uskudar: 'at=41.02650,29.01550&heading=100', kadikoy: 'at=40.99060,29.02900&heading=160', levent: 'at=41.07850,29.01150&heading=20',
  bridge: 'at=41.04700,29.02650&heading=80', walls: 'at=40.99960,28.91900&heading=80',
};

/** First match of the names from the mesh up to the scene, then the name of the material. */
const MODULES = [
  [/landmark skyline/, 'skyline'], [/landmark\//, 'landmarks'], [/buildings-far|mosques-far/, 'buildings far'], [/relief|railings/, 'buildings relief'], [/^walls|^roofs/, 'buildings'],
  [/plants|far-woods|grass|vegetation/, 'vegetation'], [/terrain|ground-far/, 'terrain'], [/streets /, 'streets'], [/shop/, 'shopfronts'], [/street-?props|street props/, 'street-props'],
  [/characters/, 'characters'], [/vehicle/, 'vehicles'], [/rails/, 'rails'], [/water|sea/, 'water'], [/sky|stars|cloud/, 'sky'],
].map(([test, name]) => [test.source, name]);

/** Runs in the page: puts a counter in front of the backend. */
function count(modules) {
  const { renderer } = window.owi.services.get('render'), { backend } = renderer, draw = backend.draw, rules = modules.map(([test, name]) => [new RegExp(test), name]);
  const passes = (window.__passes = new Map()), known = new WeakMap();
  const who = (object, material) => {
    let found = known.get(object);
    if (found) return found;
    const path = [];
    for (let o = object; o; o = o.parent) if (o.name) path.push(o.name);
    const text = `${path.join(' < ')} | ${material.name}`;
    found = { module: rules.find(([test]) => test.test(text))?.[1] ?? path.at(-2) ?? material.name ?? '?', what: path.slice(0, 2).join(' < ') || material.name || object.type };
    known.set(object, found);
    return found;
  };
  backend.draw = function (item, info) {
    const { object, camera, material } = item, p = item.getDrawParameters();
    if (p && object.isMesh) {
      const frame = window.owi.time.frame, wide = camera.isOrthographicCamera ? camera.right - camera.left : 0;
      const pass = camera.isPerspectiveCamera ? 'picture' : wide > 2.5 ? `shadow ${wide.toFixed(0)} m` : 'post';
      let list = passes.get(pass);
      if (!list || list.frame !== frame) passes.set(pass, (list = { frame, things: new Map() }));
      const { module, what } = who(object, material), key = `${module}\n${what}`, thing = list.things.get(key) ?? { triangles: 0, calls: 0 };
      const vertices = object.isBatchedMesh ? object._multiDrawCounts.slice(0, object._multiDrawCount).reduce((a, b) => a + b, 0) / (item.geometry.index?.array.BYTES_PER_ELEMENT ?? 1) : p.vertexCount * p.instanceCount;
      thing.triangles += vertices / 3;
      thing.calls++;
      list.things.set(key, thing);
    }
    return draw.call(this, item, info);
  };
}

/** The shadow maps take turns; after ten frames each was drawn at least once. */
async function look(query) {
  const { owi } = window;
  owi.halt();
  owi.run();
  const { failed } = await window.__view(query), end = owi.time.frame + 10;
  window.__passes.clear();
  while (owi.time.frame < end) await new Promise((r) => setTimeout(r, 20));
  owi.halt();
  return { failed, passes: [...window.__passes].map(([pass, { things }]) => [pass, [...things].map(([key, t]) => [...key.split('\n'), Math.round(t.triangles), t.calls])]) };
}

export const sum = (rows) => rows.reduce((s, [, , triangles, calls]) => ({ triangles: s.triangles + triangles, calls: s.calls + calls }), { triangles: 0, calls: 0 });

/** Rows with the same key together, the heaviest first. */
export function grouped(rows, keyOf) {
  const out = new Map();
  for (const r of rows) out.set(keyOf(r), [...(out.get(keyOf(r)) ?? []), r]);
  return [...out].map(([key, list]) => [key, sum(list)]).sort((a, b) => b[1].triangles - a[1].triangles);
}

const million = (n) => (n / 1e6).toFixed(2), thousand = (n) => `${(n / 1000).toFixed(0)}K`;

/** One line per place and preset, then the split. */
export function table(result, old) {
  const lines = ['place         preset   triangles   calls | picture, shadow maps | modules'];
  for (const [id, passes] of Object.entries(result)) {
    const [place, level] = id.split(' '), all = passes.flatMap(([pass, rows]) => rows.map((r) => [...r, pass])), total = sum(all), was = old?.[id] && sum(old[id].flatMap(([, rows]) => rows));
    const change = (now, before) => (was ? `${before} -> ${now}` : now);
    lines.push(`${place.padEnd(13)} ${level.padEnd(7)} ${change(million(total.triangles), was && million(was.triangles))} M ${change(total.calls, was?.calls)} | ${passes.map(([, rows]) => sum(rows)).map((s) => `${thousand(s.triangles)}/${s.calls}`).join(' ')} | ${grouped(all, (r) => r[0]).slice(0, 9).map(([m, s]) => `${m} ${thousand(s.triangles)}/${s.calls}`).join(', ')}`);
  }
  return lines.join('\n');
}

export async function triangles({ browser, base, prepare, levels, places, json, against, query }) {
  const result = {};
  for (const level of levels) {
    const context = await browser.newContext({ viewport: { width: 640, height: 360 } }), tab = await context.newPage();
    tab.on('pageerror', (e) => console.log(`uncaught: ${e.message}`));
    await tab.addInitScript(prepare, false);
    const first = PLACES[places[0]];
    await tab.goto(`${base}?shot=1&settle=1&quality=${level}&time=10&${first}${query ? `&${query}` : ''}`, { waitUntil: 'commit' });
    await tab.waitForFunction('window.__shot && (window.__shot.done || window.__shot.error)', null, { timeout: 200000, polling: 200 });
    await tab.evaluate(count, MODULES);
    for (const place of places) {
      const { passes, failed } = await tab.evaluate(look, PLACES[place]), id = `${place} ${level}`;
      const width = (name) => (name === 'picture' ? -1 : name === 'post' ? Infinity : Number(name.split(' ')[1]));
      result[id] = passes.sort((a, b) => width(a[0]) - width(b[0]));
      if (failed) console.log(`${id}: ${failed.join('; ')}`);
      if (json) writeFileSync(json, JSON.stringify(result));
    }
    await context.close();
  }
  console.log(table(result, against && JSON.parse(readFileSync(against, 'utf8'))));
  return result;
}
