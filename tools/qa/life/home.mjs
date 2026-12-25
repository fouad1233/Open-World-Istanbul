/** A day at home, from the door to the bed. */
const HOME = 'home-cihangir';
const state = (g) => g.eval(() => {
  const h = window.__life.room.home;
  return { fridge: { ...h.fridge }, oven: { ...h.oven }, pan: { ...h.pan }, served: h.served && { ...h.served }, glass: h.glass, plates: h.dirtyPlates, rubbish: h.rubbish, tv: h.tv, lamps: { ...h.lamps } };
});
const panel = (g) => g.eval(() => document.querySelector('.home-panel')?.innerText.replace(/\s+/g, ' ') ?? '');
/** The slider and the buttons of the kitchen are clicked with the mouse, as players do. */
const click = async (g, selector) => {
  await g.tab.locator(selector).first().click({ timeout: 8000, force: true });
  await g.live(0.3);
};
const spoon = (g) => g.said().then((s) => s.join(' | '));

export const home = {
  async probe(g) {
    await g.home();
    const angle = () => g.eval(() => ['door'].map((n) => window.__life.room.model.node(`fridge/${n}`)?.rotation.y.toFixed(2)).join() + ` menu ${window.owi.services.get('ui').menuOpen} panel ${window.__life.room.kitchen.panel.isOpen}`);
    await g.face('fridge', 0.95);
    const a = await angle();
    await g.use('uzdolab');
    await g.live(1);
    const b = await angle();
    await g.press('Escape');
    await g.live(1.5);
    return [true, `${a} | ${b} | ${await angle()}`];
  },
  async door(g) {
    await g.outside();
    await g.go([41.03205, 28.98395]);
    await g.run(3);
    // Walks the last metres to the door with the keys.
    const found = await g.eval(async () => {
      const door = window.owi.services.get('interiors').doorstep?.('home-cihangir');
      if (!door) return false;
      const [x, , z] = door.position, w = window.owi.services.get('world'), a = door.yaw, sx = x - Math.sin(a) * 3, sz = z - Math.cos(a) * 3;
      await window.__life.stand([sx, w.surfaceHeight(sx, sz) + 0.05, sz], [x, 0, z]);
      return true;
    });
    if (!found) return [false, 'no doorstep'];
    await g.picture('door');
    await g.hold('move-y', () => g.live(3, () => /door/.test(window.__life.offer()?.id ?? '')));
    await g.live(0.4);
    const offer = await g.offer();
    await g.picture('door-near');
    await g.use('door');
    const inside = await g.live(25, () => window.owi.services.get('interiors').current);
    await g.live(1.5);
    await g.picture('home');
    return [inside === HOME, `"${offer?.text}", inside: ${inside}; ${await spoon(g)}`];
  },
  async lights(g) {
    await g.home();
    await g.eval(() => window.owi.services.get('environment').setTime(22));
    const id = 'switch.salon';
    await g.face(id, 0.8);
    const lit = () => g.eval(() => window.__life.offer()?.text);
    const a = await lit();
    await g.picture('light-1');
    await g.use('switch');
    await g.live(0.8);
    const b = await lit();
    await g.picture('light-2');
    await g.use('switch');
    await g.live(0.6);
    return [a !== b && /şığı/.test(`${a}${b}`), `${id}: "${a}" -> "${b}"`];
  },
  async oven(g) {
    await g.home();
    await g.eval(() => {
      window.owi.services.get('environment').setTime(18.5);
      const h = window.__life.room.home;
      Object.assign(h.oven, { dish: null, on: false, done: 0, crust: 0, temp: 22 });
      Object.assign(h, { served: null, glass: false });
      Object.assign(h.fridge, { 'borek-tray': 2 });
    });
    await g.face('fridge', 0.95);
    const fridge = await g.use('uzdolab');
    await g.live(0.8);
    const cold = await panel(g);
    await g.picture('fridge');
    await g.press('Escape');
    await g.live(0.4);
    const open = await panel(g);
    const bake = async () => {
      await g.face('cooker', 0.9);
      await g.use('cooker/cook');
      await g.answer('ırın');
      await g.live(0.8);
      const words = await panel(g);
      await click(g, '.home-tile[data-key="borek"], .home-tile[data-key="borek-tray"]');
      return words;
    };
    const choose = await bake();
    await g.live(0.5);
    const raw = await panel(g);
    await g.picture('oven-raw');
    await g.press('Escape');
    await g.live(0.5);
    const between = await g.offer();
    await g.run(400, () => window.__life.room.home.oven.done >= 1);
    await g.live(0.5);
    const ready = await g.offer();
    await g.picture('oven-ready');
    await g.use('hazır');
    await g.live(0.8);
    const done = await panel(g);
    await g.picture('oven-done');
    await click(g, '.home-main');
    await g.live(0.6);
    await g.picture('carry', { from: [1.2, 1.7, -1.6], at: [0, 1.1, 0] });
    const carried = await g.eval(() => window.__life.room.kitchen.carried);
    // The second tray stays in until it is charcoal.
    await g.eval(() => (window.__life.room.kitchen.carried && window.__life.room.kitchen.serve()));
    await bake();
    await g.press('Escape');
    await g.run(600, () => Math.max(window.__life.room.home.oven.done, window.__life.room.home.oven.crust) >= 1.65);
    await g.live(0.6);
    const burnt = await g.offer();
    await g.picture('oven-burnt');
    await g.use('yandı');
    await g.live(0.6);
    await click(g, '.home-main');
    const end = await state(g);
    const ok = /Dolapta/.test(cold) && !open && /iğ/.test(raw) && /hazır/.test(ready?.text ?? '') && carried?.quality > 0.7 && /yandı/.test(burnt?.text ?? '') && !end.oven.dish;
    return [ok, `"${fridge.text}": ${cold.slice(0, 260)} // ${choose.slice(0, 160)} // ${raw.slice(0, 120)} // "${between?.text}" // "${ready?.text}" ${done.slice(0, 90)} quality ${carried?.quality?.toFixed(2)} // "${burnt?.text}" // ${await spoon(g)}`];
  },
  async table(g) {
    await g.home();
    await g.eval(() => {
      const { home, kitchen } = window.__life.room;
      Object.assign(home, { served: null, glass: false });
      kitchen.carried = { dish: 'borek-tray', quality: 0.95, servings: 4 };
      window.__qa.player.hunger = 0.8;
    });
    await g.face('seat.1', -0.7);
    const serve = await g.use('table/serve');
    const eat = await g.offer();
    await g.tap('interact');
    await g.live(2.2);
    await g.picture('eat', { from: [1.5, 1.7, -1.3], at: [0, 0.8, -0.3] });
    await g.live(8, () => window.__qa.player.mode === 'foot');
    const after = await g.eval(() => ({ hunger: window.__qa.player.hunger, mode: window.__qa.player.mode, servings: window.__life.room.home.served?.servings }));
    await g.eval(() => (window.__life.room.home.glass = true));
    await g.live(0.4);
    const tea = await g.offer();
    await g.tap('interact');
    await g.live(1.8);
    await g.picture('home-tea', { from: [1.5, 1.7, -1.3], at: [0, 0.8, -0.3] });
    await g.live(8, () => window.__qa.player.mode === 'foot');
    return [after.hunger < 0.75 && after.servings === 3 && after.mode === 'foot', `"${serve.text}", "${eat?.text}", hunger 0.80 -> ${after.hunger.toFixed(2)}, ${after.servings} left, "${tea?.text}"; ${await spoon(g)}`];
  },
  async water(g) {
    await g.home();
    await g.face('sink', 0.8);
    const first = await g.offer();
    await g.tap('interact');
    await g.live(0.7);
    await g.picture('sink', { turn: 60 });
    await g.live(8, () => window.__life.offer()?.id.includes('sink'));
    const second = await g.offer();
    await g.eval(() => (window.__qa.player.stamina = 0.2));
    await g.use('sink');
    await g.live(2.5);
    const stamina = await g.eval(() => window.__qa.player.stamina);
    await g.face('shower', 0.9);
    const shower = await g.offer();
    await g.picture('shower');
    await g.use('wash');
    await g.live(1.5);
    const clean = await g.live(12, () => window.__said.some((s) => /Sıhhat/.test(s)));
    await g.live(0.5);
    const free = await g.eval(() => window.__qa.player.mode);
    return [stamina > 0.4 && !!clean && free === 'foot', `"${first?.text}" -> "${second?.text}", stamina 0.20 -> ${stamina.toFixed(2)}, "${shower?.text}"; ${await spoon(g)}`];
  },
  async evening(g) {
    await g.home();
    await g.eval(() => {
      window.owi.services.get('environment').setTime(21);
      window.__life.room.home.tv = null;
    });
    await g.face('television', 1.7);
    const tv = [(await g.use('elevizyon')).text];
    await g.live(0.7);
    await g.picture('television');
    for (let i = 0; i < 4; i++) tv.push((await g.use('elevizyon')).text);
    await g.live(0.3);
    const off = await g.eval(() => window.__life.room.home.tv);
    await g.face('radio', 0.8);
    const radio = [(await g.use('radio')).text];
    await g.live(0.8);
    const on = await g.eval(() => window.owi.services.get('radio').current);
    radio.push((await g.offer())?.text);
    await g.eval(() => window.owi.services.get('radio').tune(null));
    await g.face('cat', 0.7);
    const cat = await g.use('edi');
    await g.live(1.2);
    await g.picture('home-cat', { from: [1.3, 1.5, 1.1], at: [0, 0.7, -0.4] });
    await g.live(5, () => window.__qa.player.mode === 'foot');
    return [off === null && !!on, `${tv.join(' > ')}; ${radio.join(' > ')} (${on}); "${cat.text}"; ${await spoon(g)}`];
  },
  async bed(g) {
    await g.home();
    await g.eval(() => window.owi.services.get('environment').setTime(23));
    const before = await g.eval(() => ({ day: window.owi.services.get('environment').day, hunger: (window.__qa.player.hunger = 0.2) }));
    await g.eval(() => {
      window.__saves = 0;
      window.owi.events.on('save:written', () => window.__saves++);
      window.__qa.player.health = 40;
    });
    await g.face('bed', 1.3);
    let offer = await g.offer();
    if (!/bed/.test(offer?.id ?? '')) {
      await g.eval(async () => {
        const { room } = window.__life, a = room.model.anchor('fixture.bed'), s = Math.sin(a.yaw), c = Math.cos(a.yaw);
        await window.__life.stand(room.toWorld([a.position[0] - s * 1 + c * 1.25, 0.05, a.position[2] - c * 1 - s * 1.25]), room.toWorld([a.position[0] - s, 0.5, a.position[2] - c]));
      });
      offer = await g.offer();
    }
    await g.use('sleep');
    const asked = await g.answer('abaha');
    await g.live(0.9);
    await g.picture('bed', { from: [1.8, 1.9, -1.2], at: [0, 0.2, 0.6] });
    const saved = await g.live(25, () => window.__saves > 0);
    await g.live(1);
    const after = await g.eval(() => ({ day: window.owi.services.get('environment').day, time: window.owi.services.get('environment').timeOfDay, hunger: window.__qa.player.hunger, health: window.__qa.player.health, mode: window.__qa.player.mode }));
    await g.picture('morning');
    return [!!saved && Math.abs(after.time - 7.5) < 0.1 && after.health >= 100 && after.hunger > before.hunger && after.day === before.day + 1 && after.mode === 'foot',
      `"${offer?.text}" ${asked.text} ${asked.options.join(' / ')}; day ${before.day} -> ${after.day}, ${after.time.toFixed(2)} h, hunger ${before.hunger.toFixed(2)} -> ${after.hunger.toFixed(2)}, health 40 -> ${after.health}; ${await spoon(g)}`];
  },
  async rubbish(g) {
    await g.home();
    await g.eval(() => (window.__life.room.home.rubbish = 1));
    await g.live(0.3);
    await g.face('bin', 0.8);
    const bag = await g.use('bin');
    await g.live(0.5);
    const words = await spoon(g);
    await g.face('door', 0.9);
    const door = await g.use('door');
    await g.live(20, () => !window.owi.services.get('interiors').current);
    await g.live(1.5);
    const got = await g.eval(() => window.owi.services.get('inventory').count('garbage-bag'));
    const bin = await g.eval(() => window.__life.spots('bin', 80).find((s) => s.tags.some((t) => t === 'container' || t === 'dumpster')) ?? null);
    if (!bin) return [false, `"${bag.text}", ${got} bag, but no container within 80 m of the door`];
    const way = await g.eval(async (b) => {
      const w = window.owi.services.get('world'), x = b.at[0] + Math.sin(b.yaw) * 2, z = b.at[2] + Math.cos(b.yaw) * 2;
      const from = { ...window.__qa.player.position };
      await window.__life.stand([x, w.surfaceHeight(x, z) + 0.05, z], b.at);
      return Math.hypot(from.x - b.at[0], from.z - b.at[2]);
    }, bin);
    await g.hold('move-y', () => g.live(4, () => /onteyner/.test(window.__life.offer()?.text ?? '')));
    await g.live(0.4);
    const offer = await g.offer();
    await g.picture('container');
    await g.use('onteyner');
    await g.live(0.6);
    const left = await g.eval(() => window.owi.services.get('inventory').count('garbage-bag'));
    return [got === 1 && left === 0, `"${bag.text}" (${words}); "${door.text}"; container ${way.toFixed(0)} m from the door: "${offer?.text}"; ${left} bags left; ${await spoon(g)}`];
  },
};
