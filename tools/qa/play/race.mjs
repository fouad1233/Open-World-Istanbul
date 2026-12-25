/** A street race as a player meets it: he comes in his own car, the question, the grid, the countdown, full throttle, the finish. */

const state = () => {
  const s = window.owi.services, m = s.get('missions'), p = window.__qa.player, v = p.vehicle, wait = m.waiting.find((w) => w.kind === 'race');
  const rivals = [...s.get('vehicles').all].filter((x) => x !== v && x.driver?.tags?.has('mission'));
  return {
    id: m.active?.id ?? null, waits: m.waiting.map((w) => w.kind), asks: !!s.get('dialog').open, car: v?.def.id ?? null, speed: Math.round(window.__qa.fast(p.velocity) * 3.6),
    gate: wait?.at?.() ?? null, rivals: rivals.map((r) => [r.position.x, r.position.z, Math.round(r.speed * 3.6)]), pending: s.get('jobs').pending, end: window.__race ?? null,
  };
};

/** Steps the game and gives the workers real time, until `test(state)` holds. */
async function when(g, test, seconds, real = 90) {
  const end = performance.now() + real * 1000;
  let now = await g.eval(state);
  for (let t = 0; !test(now); t += 0.25) {
    if (t > seconds || performance.now() > end) throw new Error(`waited ${t} s of game time; ${JSON.stringify(now)}`);
    await g.run(0.25);
    if (now.pending.worker + now.pending.main > 0) await g.tab.waitForTimeout(100);
    now = await g.eval(state);
  }
  return now;
}

export const race = {
  async race(g) {
    await g.go([40.95334, 29.09537]);
    await g.eval(async () => {
      const qa = window.__qa, own = await qa.car('taxi', { ahead: 4 });
      qa.player.enterVehicle(own, 'driver');
      await qa.run(5);
      window.__race = null;
      window.owi.events.on('mission:ended', (e) => (window.__race = e));
      void window.owi.services.get('missions').start('race-bagdat');
    });
    let now = await when(g, (s) => s.asks || s.end, 60);
    if (!now.asks) return [false, `no question about the kind of race: ${JSON.stringify(now)}`];
    await g.tab.waitForTimeout(600);
    await g.tap('Digit1');
    // The countdown begins when the others stand in their places.
    now = await when(g, (s) => s.rivals.length > 3 && s.waits.includes('time'), 60, 200);
    const grid = await when(g, (s) => s.car !== 'taxi' || s.gate, 6), seated = grid.car !== 'taxi' && !grid.gate;
    const own = await g.eval(() => window.__qa.round(Math.hypot(window.__qa.v.position.x - window.__qa.player.position.x, window.__qa.v.position.z - window.__qa.player.position.z), 1));
    await g.picture('race-grid', { frames: 12 });
    now = await when(g, (s) => s.gate, 8);
    const from = now.rivals;
    await g.hold('throttle', () => g.run(4));
    const go = await g.eval(state), moved = go.rivals.map(([x, z], i) => Math.round(Math.hypot(x - from[i][0], z - from[i][1])));
    await g.picture('race-go', { frames: 8 });
    // Nobody steers here: the car is put through the remaining gates while the others drive.
    let gates = 0;
    for (; gates < 200; gates++) {
      now = await g.eval(state);
      if (!now.gate) break;
      await g.eval(([x, , z]) => {
        const { vehicle } = window.__qa.player, world = window.owi.services.get('world');
        vehicle.place([x, world.surfaceHeight(x, z) + 0.4, z], vehicle.yaw);
      }, now.gate);
      await g.run(0.2);
    }
    now = await when(g, (s) => s.end || !s.id, 40);
    const ok = seated && grid.rivals.length > 2 && go.speed > 40 && moved.every((m) => m > 15) && gates > 3 && !!now.end;
    return [ok, `${grid.car} on the grid with ${grid.rivals.length} rivals${seated ? '' : ', the player was NOT in the car when the race began'}, the taxi he came in ${own} m beside him; after 4 s ${go.speed} km/h, rivals ${moved.join(', ')} m; ${gates} gates; end ${JSON.stringify(now.end)}`];
  },
};
