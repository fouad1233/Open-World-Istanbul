/** Rooms for everybody, the radio, and a game that goes on after the page was closed. */
const spoken = (g) => g.said().then((s) => s.join(' | '));

/** Every device and offer of the open room is tried once from where a visitor would stand; returns what the prompts say. */
const offersOf = (g) => g.eval(async () => {
  const { room } = window.__life, items = room.def.interactables(window.owi.context ?? room.ctx, room), seen = [];
  for (const i of items) {
    const p = i.position, read = (t) => (typeof t === 'function' ? t() : t);
    seen.push({ id: i.id, tr: read(i.prompt).tr, at: [p.x, p.y, p.z], on: i.enabled?.() ?? true });
  }
  return seen;
});

export const rooms = {
  async shop(g) {
    await g.outside();
    await g.go([41.0331, 28.9778]);
    await g.run(2);
    const at = await g.eval(async () => {
      const shops = window.owi.services.get('shops'), env = window.owi.services.get('environment');
      env.setTime(14);
      const site = shops.nearest(window.__qa.player.position, 500, (s) => shops.types.get(s.type)?.interior && shops.isOpen(s.type, 14) && s.type !== 'hotel' && !/^[sa]/.test(s.id));
      if (!site) return null;
      const [x, y, z] = site.position;
      await window.__life.stand([x - Math.sin(site.yaw) * 1.1, y, z - Math.cos(site.yaw) * 1.1], [x, y, z]);
      return { type: site.type, name: site.name };
    });
    if (!at) return [false, 'no shop with a room within 500 m of Istiklal Street'];
    const offer = await g.offer();
    await g.picture('shop-door');
    await g.use();
    await g.live(3, () => !!document.querySelector('.shop.ui-panel'));
    await g.live(0.5);
    const words = await g.eval(() => document.querySelector('.shop.ui-panel')?.innerText.replace(/\s+/g, ' ').slice(0, 260));
    await g.picture('shop-panel');
    await g.press('KeyF');
    const inside = await g.live(25, () => window.owi.services.get('interiors').current);
    await g.live(1.5);
    await g.picture('shop-inside');
    const all = inside ? await offersOf(g) : [];
    await g.outside();
    return [!!inside, `${at.type} ${at.name}: "${offer?.text}" (${offer?.detail}); ${words}; inside ${inside}: ${all.map((i) => i.tr).join(' / ')}; ${await spoken(g)}`];
  },
  /** Every public room: is there a way in from the street, does it open, what is on offer, can one leave? */
  async tour(g) {
    const ids = ['hamam', 'police-station', 'hospital', 'tea-house', 'eatery', 'meyhane', 'barber', 'bookshop'], out = [];
    let good = true;
    for (const id of ids) {
      await g.home(id);
      await g.live(0.5);
      const inside = await g.eval(() => ({ id: window.owi.services.get('interiors').current, door: !!window.owi.services.get('interiors').doorstep(window.owi.services.get('interiors').current), y: window.__qa.player.position.y }));
      await g.picture(`room-${id}`);
      const all = await offersOf(g);
      const ok = inside.id === id;
      good &&= ok;
      out.push(`${id}${ok ? '' : ' does NOT open'}${inside.door ? '' : ' (no door of its own)'}: ${all.map((i) => i.tr).join(' / ')}`);
    }
    await g.outside();
    return [good, `\n     ${out.join('\n     ')}\n     ${await spoken(g)}`];
  },
  async radio(g) {
    await g.outside();
    await g.go([41.03715, 28.98545], 0);
    await g.eval(() => window.__qa.car('sedan', { right: 1.6, ahead: 0.5 }).then(() => 1)).catch(async () => {
      await g.eval(() => window.__qa.car([...window.owi.services.get('vehicles').catalogue.keys()].find((k) => /taxi|car|sedan/.test(k)), { right: 1.6, ahead: 0.5 }).then(() => 1));
    });
    await g.tap('enter-exit');
    const seated = await g.run(8, () => window.__qa.player.mode === 'vehicle');
    await g.live(1);
    const a = await g.eval(() => window.owi.services.get('radio').current);
    await g.tap('radio-next');
    await g.live(0.8);
    const b = await g.eval(() => window.owi.services.get('radio').current);
    await g.picture('car-radio');
    await g.tap('radio-prev');
    await g.live(0.5);
    const c = await g.eval(() => window.owi.services.get('radio').current);
    await g.tap('enter-exit');
    await g.run(5, () => window.__qa.player.mode === 'foot');
    await g.live(0.5);
    const d = await g.eval(() => window.owi.services.get('radio').current);
    return [!!seated && b !== a && c === a && !d, `in the car ${a}, next ${b}, back ${c}, on foot ${d}; ${await spoken(g)}`];
  },
  /** Writes a save through the pause menu, loads the page again and presses "Devam et". */
  async resume(g) {
    await g.outside();
    await g.go([41.0259, 28.9744], 40);
    const read = () => {
      const p = window.__qa.player, env = window.owi.services.get('environment'), e = window.owi.services.get('economy');
      return { x: p.position.x, y: p.position.y, z: p.position.z, money: e.money, time: env.timeOfDay, day: env.day, hunger: p.hunger, bag: Object.fromEntries(window.owi.services.get('inventory').list().map(({ item, count }) => [item.id, count])) };
    };
    await g.eval(() => {
      window.owi.services.get('economy').earn(1234, 'cheat:money');
      window.owi.services.get('inventory').add('simit', 3);
      window.owi.services.get('environment').setTime(16.25);
      window.__qa.player.hunger = 0.37;
      window.__saves = 0;
      window.owi.events.on('save:written', () => window.__saves++);
    });
    await g.live(0.5);
    await g.tap('pause');
    await g.live(0.6);
    await g.picture('pause');
    const before = await g.eval(read);
    await g.tab.getByText('Kaydet', { exact: true }).first().click({ timeout: 8000, force: true });
    const saved = await g.live(10, () => window.__saves > 0);
    if (!saved) return [false, 'the pause menu does not save'];
    await g.tab.reload({ waitUntil: 'commit' });
    if (!await g.until(() => window.owi?.services.tryGet('menus')?.current === 'start', null, 240)) return [false, 'no start screen after the reload'];
    await g.tab.waitForTimeout(800);
    await g.tab.screenshot({ path: `${g.out}-continue.png`, timeout: 100000 }).catch(() => {});
    await g.eval(() => window.owi.events.on('game:started', () => (window.__started = true)));
    await g.tab.getByText('Devam et').first().click({ timeout: 60000 });
    if (!await g.until(() => window.__started === true, null, 90)) return [false, '"Devam et" does nothing'];
    await g.eval(() => (window.__qa.freeze(), window.__life.listen()));
    await g.live(0.5);
    const after = await g.eval(read);
    await g.picture('resumed');
    const gap = Math.hypot(after.x - before.x, after.z - before.z);
    const same = gap < 2 && Math.abs(after.y - before.y) < 1 && after.money === before.money && Math.abs(after.time - before.time) < 0.15 && after.day === before.day && JSON.stringify(after.bag) === JSON.stringify(before.bag) && Math.abs(after.hunger - before.hunger) < 0.03;
    return [same, `${JSON.stringify(before)} -> ${JSON.stringify(after)}`];
  },
};
