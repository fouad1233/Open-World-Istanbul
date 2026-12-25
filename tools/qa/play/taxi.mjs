/** A taxi by telephone: it comes by road, the player gets in at the back, names an address and arrives there. */

/** The taxi that has got orders: a new one, or one that was driving by. */
const cab = () => {
  const qa = window.__qa, p = qa.player, drivers = qa.service('drivers'), all = qa.service('vehicles').all;
  const v = window.__cab ??= [...all].find((x) => x.def.class === 'taxi' && x.def.kind === 'car' && drivers.driverOf(x)) ?? null;
  const text = document.querySelector('.pn-host')?.innerText.replace(/\s+/g, ' ').slice(0, 60) ?? '', toasts = window.__toasts.splice(0);
  if (!v) return { text, toasts };
  return {
    text, toasts, gone: !all.has(v), away: Math.round(Math.hypot(v.position.x - p.position.x, v.position.z - p.position.z)), up: qa.round(v.position.y - p.position.y, 1), speed: Math.round(v.speed * 3.6), mode: v.mode,
    lights: v.indicators, health: Math.round(v.health), at: [v.position.x, v.position.y, v.position.z], yaw: v.yaw, orders: drivers.driverOf(v)?.state ?? 'none', left: Math.round(drivers.driverOf(v)?.remaining ?? -1),
  };
};

export const taxi = {
  async taxi(g) {
    await g.go([41.0369, 28.985], 200);
    await g.eval(async () => {
      window.__cab = null;
      window.__toasts = [];
      window.__hearsToasts ??= window.owi.events.on('ui:toast', ({ text }) => window.__toasts.push(text.tr));
      window.owi.services.get('phone').open('taxi');
      await window.__qa.run(0.5);
      [...document.querySelectorAll('.pn-host button')].find((b) => b.textContent.includes('Taksi çağır')).click();
    });
    const way = [];
    let now = null, t = 0;
    for (; t < 150; t += 5) {
      await g.run(5);
      await g.tab.waitForTimeout(60);
      now = await g.eval(cab);
      way.push(`${now.away === undefined ? now.text : `${now.away} m ${now.speed} km/h ${now.orders} ${now.left}${now.gone ? ' GONE' : ''}`}${now.toasts.length ? ` "${now.toasts.join('", "')}"` : ''}`);
      if (now.lights === 'hazard' || now.gone) break;
    }
    if (now.lights !== 'hazard') return [false, `after ${t} s: ${JSON.stringify(now)}; every 5 s: ${way.join(' | ')}`];
    await g.picture('taxi-here', { frames: 8 });
    // Tab puts the phone away from any page; Escape only goes one page back.
    await g.tab.keyboard.press('Tab');
    await g.run(0.6);
    // Beside the rear door on the kerb side.
    await g.eval(async ({ at: [x, y, z], yaw }) => {
      const qa = window.__qa, c = Math.cos(yaw), s = Math.sin(yaw);
      await qa.wait(qa.player.teleport([x + c * 1.8 + s * 0.8, y + 0.2, z - s * 1.8 + c * 0.8], yaw + Math.PI / 2));
      await qa.run(0.6);
    }, now);
    const prompt = await g.eval(() => window.owi.services.get('interaction').current?.id ?? null);
    await g.tap('interact');
    const inside = await g.run(8, () => window.__qa.player.vehicle === window.__cab);
    await g.run(1);
    const clear = await g.eval(() => window.__qa.cameraClear());
    await g.picture('taxi-inside', { frames: 8 });
    return [!!inside && clear, `at the kerb after ${t + 5} s, ${now.away} m away (every 5 s: ${way.join(' | ')}); prompt ${prompt}, ${inside ? 'inside' : 'NOT inside'}${clear ? '' : ', the camera is in a wall'}`];
  },
};
