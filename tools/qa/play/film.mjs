/**
 * Rides and walks that are filmed: what jumps, flickers, floats or is missing shows only in motion. Not part of an ordinary run.
 *   npm run -s play -- --quality medium --steps start,film-drive -o /tmp/f/a        then: python tools/qa/film/analyse.py /tmp/f/a-drive
 */
const SQUARE = [41.03715, 28.98545];

/** The player at the wheel, and the driver of the traffic module does the work. `task` as in contracts/ext/drivers.ts. */
export async function ride(g, at, heading, id, task, { water = false } = {}) {
  await g.go(at, heading);
  await g.eval(async ([name, t, wet]) => {
    const qa = window.__qa, p = qa.player, roads = qa.service('roads');
    if (wet) await qa.car(name, { at: [p.position.x, 0.2, p.position.z], mode: 'dynamic' });
    else {
      const near = roads.nearest(p.position.x, p.position.z, { mode: 'car' }), lane = roads.sample({ edge: near.edge.id, direction: near.edge.lanesForward ? 1 : -1, lane: 0, s: near.s ?? near.edge.length / 2 });
      await qa.car(name, { at: [lane.x, lane.y ?? qa.service('world').surfaceHeight(lane.x, lane.z), lane.z], turn: lane.yaw - p.yaw, mode: 'dynamic' });
    }
    p.enterVehicle(qa.v);
    await qa.run(5, () => p.vehicle === qa.v);
    p.invincible = true;
    window.__driver?.release();
    window.__driver = qa.service('drivers').drive(qa.v, { style: 'hurried', ...t });
    await qa.run(3);
  }, [id, task, water]);
}
/** Kinematic flight of a helicopter along a straight line: metres above the sea, metres per second. */
export async function fly(g, at, heading, height, speed) {
  await g.go(at, heading);
  await g.eval(async ([h, v]) => {
    const qa = window.__qa, p = qa.player;
    await qa.car('helicopter-news', { ahead: 0, right: 0, mode: 'kinematic' });
    p.enterVehicle(qa.v);
    await qa.run(4, () => p.vehicle === qa.v);
    const yaw = p.yaw, { x, z } = p.position;
    window.__flight = { x, z, y: h, yaw, v };
    qa.v.mode = 'kinematic';
    qa.v.place([x, h, z], yaw, [0, 0, 0]);
    qa.service('camera').lookTo(yaw, -0.18);
    await qa.run(4, () => { const f = window.__flight; qa.v.place([f.x, f.y, f.z], f.yaw, [0, 0, 0]); });
  }, [height, speed]);
}
export const flying = () => {
  const f = window.__flight;
  f.x -= (Math.sin(f.yaw) * f.v) / 60;
  f.z -= (Math.cos(f.yaw) * f.v) / 60;
  window.__qa.v.place([f.x, f.y, f.z], f.yaw, [-Math.sin(f.yaw) * f.v, 0, -Math.cos(f.yaw) * f.v]);
};
const said = (folder) => [true, folder];

export const film = {
  async 'film-stand'(g) {
    // Nothing moves but the city: whatever blinks here is a fault.
    await g.go(SQUARE, 200);
    return said(await g.film('stand', 6, { fps: 15 }));
  },
  async 'film-turn'(g) {
    await g.go(SQUARE, 0);
    return said(await g.film('turn', 12, { each: (_, t) => window.__qa.service('camera').lookTo((-t / 12) * 2 * Math.PI, 0.05) }));
  },
  async 'film-walk'(g) {
    await g.go([41.0349, 28.9794], 215);
    return said(await g.hold('move-y', () => g.film('walk', 14)));
  },
  async 'film-drive'(g) {
    await ride(g, [41.0437, 29.0072], 0, 'egeli-sedan', { topSpeed: 19 });
    return said(await g.film('drive', 20));
  },
  async 'film-boat'(g) {
    await ride(g, [41.0265, 28.9895], 60, 'speedboat', { topSpeed: 16 }, { water: true });
    return said(await g.film('boat', 20));
  },
  async 'film-air'(g) {
    await fly(g, [41.0225, 28.9745], 20, 170, 45);
    return said(await g.film('air', 16, { each: flying }));
  },
  async 'film-patrol'(g) {
    // No picture: who floats, jumps, appears or vanishes during a drive of a minute.
    await ride(g, [41.0437, 29.0072], 0, 'egeli-sedan', { topSpeed: 19 });
    return [true, await g.patrol(60)];
  },
  async 'film-night'(g) {
    await ride(g, [41.0437, 29.0072], 0, 'taxi', { topSpeed: 15 });
    await g.eval(async () => (window.owi.services.get('environment').setTime(22), window.__qa.run(4)));
    return said(await g.film('night', 14));
  },
};
