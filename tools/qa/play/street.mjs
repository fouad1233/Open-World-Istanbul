/** What the city itself offers, used with a finger (`--phone`): a car at the kerb, the door of the flat, a cat, a bench, a shop. */
import { find, go, hold, SQUARE, stick, tap } from './touch.mjs';

/** Puts the player at `from`, looking at `to`; both `[x, y, z]`. */
const stand = (g, from, to) => g.eval(async ([a, b]) => {
  const qa = window.__qa, yaw = Math.atan2(a[0] - b[0], a[2] - b[2]);
  if (![...a, yaw].every(Number.isFinite)) throw new Error(`nowhere to stand: ${a}`);
  await qa.wait(qa.player.teleport(a, yaw));
  qa.service('camera').lookTo(yaw);
}, [from, to]);
/** The prompt is the button. Returns what it says, or null when a thumb cannot press it. */
async function usePrompt(g, seconds = 0.2) {
  const at = await find(g, '.ix-prompt'), says = await g.eval(() => document.querySelector('.ix-prompt')?.textContent.trim() ?? '');
  if (!at) return null;
  await g.fingers.down(7, at.x, at.y);
  await g.run(seconds);
  await g.fingers.up(7);
  return says;
}
const mode = (g) => g.eval(() => window.__qa.player.mode);

export const street = {
  async 'touch-theft'(g) {
    await go(g, SQUARE, 0);
    // Parked, or waiting in the traffic with its driver at the wheel. When the light turns green before the hand is at the door: the next one.
    let at = null;
    for (let i = 0; i < 6 && !(at && await find(g, 'board')); i++) {
      const stands = await g.run(40, () => {
        const qa = window.__qa, p = qa.player.position;
        return !!(qa.v = qa.service('vehicles').nearest(p.x, p.z, 400, (o) => o.def.kind === 'car' && Math.abs(o.speed) < 0.3));
      });
      if (!stands) return [false, 'no standing car within 400 m in 40 s'];
      at = await g.eval(() => {
        const { v } = window.__qa, door = window.__qa.service('vehicles').doorOf(v, 'driver');
        return { id: `${v.def.id}${v.driver ? ' with its driver' : ''}`, from: [...door.position], to: [v.position.x, v.position.y, v.position.z] };
      });
      await stand(g, at.from, at.to);
      await g.run(0.4);
    }
    await tap(g, 'board');
    const on = await g.run(12, () => window.__qa.player.vehicle === window.__qa.v);
    await g.run(1.5);
    const a = await g.eval(() => ({ x: window.__qa.v.position.x, z: window.__qa.v.position.z }));
    await hold(g, on ? 'gas' : 'board', () => g.run(2.5));
    const way = await g.eval((p) => Math.hypot(window.__qa.v.position.x - p.x, window.__qa.v.position.z - p.z), a);
    await g.picture('touch-theft');
    if (on) await tap(g, 'exit');
    const out = await g.run(6, () => window.__qa.player.vehicle === null);
    return [!!on && way > 1 && !!out, `${at.id}: ${on ? 'inside' : 'NOT inside'}, ${way.toFixed(1)} m in 2.5 s, ${out ? 'out again' : 'does not get out'}`];
  },
  async 'touch-door'(g) {
    // In front of the house, as after every morning.
    await g.eval(() => window.__qa.wait(window.__qa.service('interiors').enter('home-cihangir')));
    await g.run(1);
    await g.eval(() => window.__qa.wait(window.__qa.service('interiors').leave()));
    await g.fingers.tap(560, 60);
    await g.run(2);
    await g.eval(() => void (window.__entered = new Promise((done) => window.owi.events.once('interior:entered', done))));
    const says = await usePrompt(g), inside = await g.run(12, () => window.__qa.service('interiors').current === 'home-cihangir');
    // The guest stands still until the shaders of the room are written, and that happens while pictures are drawn.
    if (inside) await g.eval(() => window.__qa.wait(window.__entered));
    await g.run(1.5);
    const a = await g.eval(() => ({ x: window.__qa.player.position.x, z: window.__qa.player.position.z }));
    await stick(g, 0, -50, () => g.run(1.5));
    const way = await g.eval((p) => Math.hypot(window.__qa.player.position.x - p.x, window.__qa.player.position.z - p.z), a);
    await g.picture('touch-door');
    await g.eval(() => window.__qa.wait(window.__qa.service('interiors').leave()));
    return [!!says && !!inside && way > 0.5, `"${says}" ${inside ? 'opens' : 'does NOT open'}, walks ${way.toFixed(1)} m inside`];
  },
  async 'touch-cat'(g) {
    await go(g, SQUARE, 0);
    const at = await g.eval(async () => {
      const qa = window.__qa, { x, y, z } = qa.player.position, cat = qa.service('animals').spawn('cat', { x: x + 1.2, y, z: z - 0.8 }, { persistent: true });
      window.__cat = await cat;
      return window.__cat && { x: window.__cat.position.x, y: window.__cat.position.y, z: window.__cat.position.z };
    });
    if (!at) return [false, 'no cat'];
    await g.run(1);
    const says = await usePrompt(g), kneels = await g.run(6, () => window.__qa.player.mode === 'activity');
    await g.run(4);
    await g.picture('touch-cat');
    await stick(g, 0, 50, () => g.run(2.5));
    await g.run(1.5);
    const end = await mode(g);
    await g.eval(() => window.__cat && window.__qa.service('animals').despawn(window.__cat));
    return [!!says && !!kneels && end === 'foot', `"${says}" ${kneels ? 'strokes it' : 'does nothing'}, the stick ends it: ${end}`];
  },
  async 'touch-bench'(g) {
    await go(g, SQUARE, 0);
    const at = await g.eval(() => {
      const qa = window.__qa, p = qa.player.position, s = qa.service('spots').nearestFree(p.x, p.z, 200, (o) => o.kind === 'seat' && !o.on && !!o.tags?.includes('bench'));
      if (!s) return null;
      const [x, y, z] = s.position;
      return { from: [x - Math.sin(s.yaw) * 0.9, y + 0.1, z - Math.cos(s.yaw) * 0.9], to: [x, y, z] };
    });
    if (!at) return [false, 'no free bench within 200 m'];
    await stand(g, at.from, at.to);
    await g.run(0.8);
    const says = await usePrompt(g), sits = await g.run(8, () => window.__qa.player.mode === 'activity' || window.__qa.player.mode === 'sit');
    await g.run(2.5);
    await g.picture('touch-bench');
    await stick(g, 0, -50, () => g.run(3));
    await g.run(1);
    const end = await mode(g);
    return [!!says && !!sits && end === 'foot', `"${says}" ${sits ? 'sits' : 'does nothing'}, the stick ends it: ${end}`];
  },
  async 'touch-shop'(g) {
    await go(g, [41.0342, 28.979], 40);
    await g.run(3);
    const at = await g.eval(() => {
      const s = window.__qa.service('shops'), p = window.__qa.player.position, site = s.nearest(p, 600, (x) => s.isOpen(x.type));
      if (!site) return null;
      const [x, y, z] = site.position;
      return { name: site.name?.tr ?? site.name ?? site.id, from: [x - Math.sin(site.yaw) * 1.1, y, z - Math.cos(site.yaw) * 1.1], to: [x, y, z] };
    });
    if (!at) return [false, 'no open shop within 600 m'];
    await stand(g, at.from, at.to);
    await g.run(1.2);
    const says = await usePrompt(g), open = await g.run(4, () => window.__qa.service('input').context !== 'foot');
    await g.run(0.6);
    await g.picture('touch-shop');
    const close = await find(g, '.shop-close');
    if (close) await g.fingers.tap(close.x, close.y);
    await g.run(0.8);
    const shut = await g.eval(() => window.__qa.service('input').context === 'foot');
    return [!!says && !!open && shut, `${at.name}: "${says}" ${open ? 'opens' : 'does NOT open'}, ${shut ? 'closed with its cross' : 'cannot be closed'}`];
  },
};
