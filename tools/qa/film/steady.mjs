#!/usr/bin/env node
/**
 * Is the picture calm? Films the same street twice, standing and driving, exactly as a player with a dense screen sees it, and keeps for every
 * picture the canvas without loss, the depth of the scene and the matrices of the camera. `steady.py` takes the motion of the camera out and
 * says how much every kind of thing flickers.
 *
 *   node tools/qa/film/steady.mjs -o /tmp/s/now                                          both films, 1.5 s each, 30 pictures a second
 *   node tools/qa/film/steady.mjs -o /tmp/s/now --films stand --without wind,leaf-shadows     one film without these causes
 *   python3 tools/qa/film/steady.py /tmp/s/now-stand /tmp/s/other-stand                   numbers side by side, and flicker.jpg in every folder
 *
 * --films: stand, walk, drive, brake (28 km/h, stops during the film), cut (the player is suddenly somewhere else and looks another way), pace (no film: milliseconds
 * of a picture without pauses, for real cards). `walk:2@istiklal/15/rain` = two seconds at another place, hour and weather in the same session.
 * --run: seconds the car drives before its film begins.
 * --without: wind, leaf-shadows (switched off in the running game), grain, sharpening (the source is changed on its way to the browser), smoothing (F3: antialias none).
 * --ways keeps what the smoothing over time works with: the small picture (8 bits, brightness in alpha) and for every pixel of it way (2), farthest metres around, thin line (-1 = no past), half floats;
 * and the last shadow map that was drawn (`sun`, one float per texel).
 * --set "label:value;..." turns switches of the F3 panel, `_` for spaces. --place, --time, --weather, --query, --webgl, --seconds, --fps as they say.
 */
import { createRequire } from 'node:module';
import { deflateSync } from 'node:zlib';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { launchBrowser } from '../../lib/browser.mjs';
import { browserSlot, devServer } from '../../lib/dev-server.mjs';
import { Session } from '../play/session.mjs';

const { values: o } = parseArgs({
  options: {
    out: { type: 'string', short: 'o' }, films: { type: 'string', default: 'stand,drive' }, without: { type: 'string', default: '' }, set: { type: 'string', default: '' }, place: { type: 'string', default: 'ciragan' },
    seconds: { type: 'string', default: '1.5' }, fps: { type: 'string', default: '30' }, query: { type: 'string', default: '' }, webgl: { type: 'boolean', default: false }, time: { type: 'string', default: '12' },
    weather: { type: 'string', default: 'clear' }, ways: { type: 'boolean', default: false }, scale: { type: 'string', default: '0.925' }, quality: { type: 'string', default: 'low' }, size: { type: 'string', default: '1440x900' }, dpr: { type: 'string', default: '2' }, speed: { type: 'string', default: '12.5' }, run: { type: 'string', default: '7' },
  },
});
/** Where one stands or starts to drive, and where to. */
const PLACES = {
  /** Along the wall of Yıldız towards Ortaköy, under old plane trees. */
  ciragan: { at: [41.044, 29.0155], heading: 61, start: [41.0439, 29.01519] },
  taksim: { at: [41.03695, 28.98515], heading: 230 },
  istiklal: { at: [41.03365, 28.97795], heading: 225 },
  galata: { at: [41.0252, 28.97425], heading: 5 },
};
const without = new Set(o.without.split(',').filter(Boolean));
let hour = Number(o.time), sky = o.weather, place = PLACES[o.place] ?? { at: o.place.split(',').slice(0, 2).map(Number), heading: Number(o.place.split(',')[2] ?? 0) };
/** Changes of the source for causes that have no switch: file, what stands there, what comes instead. */
const PATCHES = {
  grain: ['/src/kit/render/fade.ts', /(export const grain = Fn\(\(\) => ).*?\);\n/, '$1float(0.5));\n', "import { float } from 'three/tsl';\n"],
  sharpening: ['/src/modules/engine/render/steady.ts', /const SOFTER = [\d.]+/, 'const SOFTER = 40', ''],
};

let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}
const out = resolve(process.cwd(), o.out), base = `${await devServer()}/index.html`, release = await browserSlot('heavy'), browser = await launchBrowser(playwright);
const [width, height] = o.size.split('x').map(Number), tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(o.dpr) });
const g = new Session(tab, out, performance.now() + 3e6), clock = performance.now(), say = (text) => console.log(`${((performance.now() - clock) / 1000).toFixed(0).padStart(4)} s  ${text}`);
const complaints = new Map();
const complain = (text) => complaints.set(text.slice(0, 400), (complaints.get(text.slice(0, 400)) ?? 0) + 1);
tab.on('console', (m) => m.type() === 'error' && complain(m.text()));
tab.on('pageerror', (e) => complain(`uncaught: ${e.stack || e.message}`));

try {
  for (const [name, [file, what, instead, before]] of Object.entries(PATCHES)) {
    if (!without.has(name)) continue;
    await tab.route((url) => url.pathname === file, async (route) => {
      const { readFileSync } = await import('node:fs'), source = readFileSync(`.${file}`, 'utf8');
      if (!what.test(source)) throw new Error(`${file} has changed: ${what}`);
      // The dev server has already turned the source into plain JavaScript; the same words stand there.
      const answer = await route.fetch(), text = await answer.text(), next = text.replace(what, instead);
      if (next === text) complain(`patch "${name}" found nothing to change`);
      await route.fulfill({ response: answer, body: before && !/\bfloat\b.*from/.test(text) ? before.replace("'three/tsl'", JSON.stringify(/from "([^"]*three_tsl[^"]*)"/.exec(text)?.[1] ?? 'three/tsl')) + next : next });
    });
  }
  await g.prepare();
  await tab.goto(`${base}?quality=${o.quality}&fsr${o.webgl ? '&webgl' : ''}${o.query ? `&${o.query}` : ''}`, { waitUntil: 'commit' });
  if (!await g.until(() => window.owi?.services.tryGet('menus')?.current === 'start', null, 420)) throw new Error('no start screen');
  await g.eval(() => window.owi.events.on('game:started', () => (window.__started = true)));
  await tab.getByText('Yeni oyun').first().click({ timeout: 60000 });
  await g.until(() => window.__started === true, null, 60);
  await g.until((n) => window.owi.time.frame > n, await g.eval(() => window.owi.time.frame + 4), 240);
  say('the game runs');
  await g.eval(() => window.__qa.freeze());
  // A new game asks whether it should show the player around, and nobody walks before the answer.
  if (await g.run(3, () => !!window.owi.services.tryGet('dialog')?.open)) for (let n = 0; n < 5 && await g.eval(() => !!window.owi.services.tryGet('dialog')?.open); n++) {
    await g.tap('skip');
    await g.run(0.6);
  }
  await g.eval(async ([scale, wanted, off]) => {
    const { services, settings, debug } = window.owi.context ?? window.owi;
    settings.set('renderScale', scale);
    const items = debug.items.filter((i) => i.set), label = (i) => i.label.replaceAll(' ', '_');
    if (off.includes('smoothing')) wanted += `;${label(items.find((i) => i.label.startsWith('antialias')))}:0`;
    for (const wish of wanted.split(';').filter(Boolean)) {
      const at = wish.lastIndexOf(':'), item = items.find((i) => label(i) === wish.slice(0, at)), value = wish.slice(at + 1);
      if (!item) throw new Error(`no switch "${wish}" on the F3 panel, only ${items.map(label).join(' ')}`);
      item.set(item.kind === 'toggle' ? value !== '0' : Number(value));
    }
    if (off.includes('leaf-shadows')) {
      const drop = () => services.get('render').scene.getObjectByName('vegetation')?.traverse((m) => void (m.castShadow = false));
      drop();
      window.__qa.drop = drop;
    }
    if (off.includes('wind')) {
      const { globals } = await import('/src/kit/render/globals.ts');
      Object.defineProperty(globals.time, 'value', { get: () => 100, set() {} });
    }
    window.__steady = await (await import('/tools/qa/film/steady-page.mjs')).watch(services.get('render'));
  }, [Number(o.scale), o.set, [...without]]);

  const prepare = async (at = place.at) => {
    await g.go(at, place.heading);
    await g.eval(async ([hour, weather]) => {
      const e = window.__qa.service('environment');
      e.setTime(hour);
      e.timeScale = 0;
      e.setWeather(weather, 0);
      await window.__qa.run(weather === 'clear' ? 0.5 : 6);
    }, [hour, sky]);
  };
  const FILMS = {
    stand: () => prepare(),
    /** On foot in the middle of the street, the way a player goes. */
    walk: () => prepare(),
    async drive(speed = Number(o.speed)) {
      await prepare(place.start);
      say(await g.eval(async ([heading, speed, seconds]) => {
        const qa = window.__qa, p = qa.player, near = qa.service('roads').nearest(p.position.x, p.position.z, { mode: 'car' });
        // The side of the road that goes our way, beside the player.
        const { s } = near.lane, turned = (yaw) => Math.abs(Math.atan2(Math.sin(yaw + (heading * Math.PI) / 180), Math.cos(yaw + (heading * Math.PI) / 180)));
        const off = (l) => turned(l.yaw) * 1000 + Math.hypot(l.x - p.position.x, l.z - p.position.z);
        const lane = [1, -1].flatMap((direction) => [s, near.edge.length - s].map((at) => ({ ...qa.service('roads').sample({ edge: near.edge.id, direction, lane: 0, s: at }) }))).sort((a, b) => off(a) - off(b))[0];
        await qa.car('egeli-sedan', { at: [lane.x, lane.y ?? qa.service('world').surfaceHeight(lane.x, lane.z), lane.z], turn: lane.yaw - p.yaw, mode: 'dynamic' });
        qa.v.paint('#16181c');
        p.enterVehicle(qa.v);
        await qa.run(5, () => p.vehicle === qa.v);
        p.invincible = true;
        window.__driver?.release();
        window.__driver = qa.service('drivers').drive(qa.v, { style: 'hurried', topSpeed: speed });
        await qa.run(seconds);
        return `drives ${(qa.v.speed * 3.6).toFixed(0)} km/h at ${qa.v.position.x.toFixed(1)}, ${qa.v.position.z.toFixed(1)}`;
      }, [place.heading, speed, Number(o.run)]));
    },
    brake: () => FILMS.drive(8),
    cut: () => prepare(),
    pace: () => prepare(),
  };
  /** What happens in the middle of a film. */
  const EVENTS = {
    brake: [3, () => {
      window.__driver.release();
      window.__driver = window.__qa.service('drivers').drive(window.__qa.v, { style: 'hurried', topSpeed: 0.01 });
    }],
    cut: [5, () => {
      const qa = window.__qa, p = qa.service('world').toLocal([41.0453, 29.0193]), yaw = 2;
      void qa.player.teleport({ x: p.x, z: p.z }, yaw).then(() => qa.service('camera').lookTo(yaw, -0.1));
    }],
  };
  for (const item of o.films.split(',')) {
    const [what, where] = item.split('@'), [name, long = o.seconds] = what.split(':');
    if (where) {
      const [spot, time, weather] = where.split('/');
      [place, hour, sky] = [PLACES[spot], Number(time || o.time), weather || o.weather];
    }
    await FILMS[name]();
    const folder = `${out}-${item.replace(/:[\d.]+/, '').replace(/[@/]/g, '-')}`, log = [], fps = Number(o.fps), count = Math.round(Number(long) * fps), steps = Math.max(1, Math.round(60 / fps));
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    await g.eval(async () => {
      document.getElementById('ui').style.display = 'none';
      window.__qa.stage = null;
      window.__qa.drop?.();
      // Shaders of the new place, exposure at rest, a past for whatever looks back.
      await window.__qa.draw(3);
      window.__machine.start({});
    });
    if (name === 'pace') {
      const times = await g.eval(() => window.__steady.pace(150));
      say(`${what}: ${times}`);
      await g.eval(() => window.__machine.stop());
      continue;
    }
    const film = async () => {
      for (let i = -8; i < count; i++) {
        if (EVENTS[name]?.[0] === i) await g.eval(EVENTS[name][1]);
        const { info, image, depth, size, camera } = await g.eval(([n, t, inside]) => window.__steady.picture(n, t, inside), [steps, i / fps, o.ways]);
        if (i < 0) continue;
        const stem = `${folder}/${String(i).padStart(4, '0')}`;
        writeFileSync(`${stem}.png`, Buffer.from(image, 'base64'));
        for (const part of ['way', 'small', 'sun']) if (camera.inside?.[part]) {
          writeFileSync(`${stem}.${part}`, deflateSync(Buffer.from(camera.inside[part], 'base64'), { level: 1 }));
          delete camera.inside[part];
        }
        writeFileSync(`${stem}.depth`, deflateSync(Buffer.from(depth, 'base64'), { level: 1 }));
        log.push({ ...info, size, camera });
      }
    };
    await (name === 'walk' ? g.hold('move-y', film) : film());
    await g.eval(() => {
      document.getElementById('ui').style.display = '';
      window.__machine.stop();
      window.__driver?.release();
      window.__driver = null;
    });
    writeFileSync(`${folder}/log.json`, JSON.stringify({ name, fps, without: [...without], log }));
    const state = await g.eval(() => window.owi.context.debug.items.find((i) => i.label === 'smoothing')?.read?.() ?? '');
    say(`${folder}: ${state} ${log.length} pictures, scene ${log[0].size}, from ${log[0].at} to ${log.at(-1).at}, ${(log.at(-1).v * 3.6).toFixed(0)} km/h`);
  }
} finally {
  for (const [text, n] of complaints) console.error(`[page] ${n} times: ${text}`);
  await browser.close().catch(() => {});
  release();
}
