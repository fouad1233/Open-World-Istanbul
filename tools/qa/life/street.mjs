/** Life outside: benches, carts, gulls, tea, bins, cats, the wallet. */
const QUAY = [41.0179, 28.9743], TAKSIM = [41.03695, 28.98515], CIHANGIR = [41.03181, 28.98583];
const give = (g, items) => g.eval((list) => list.forEach(([id, n]) => window.owi.services.get('inventory').add(id, n)), items);
const lira = (g, n) => g.eval((want) => {
  const e = window.owi.services.get('economy');
  if (e.money < want) e.earn(want - e.money, 'cheat:money');
  else if (e.money > want) e.spend(e.money - want, 'cheat:money');
}, n);
/** In front of the nearest free spot of a kind. */
const toSpot = (g, kind, radius, tag, away = 0.9) => g.eval(async ([k, r, t, a]) => {
  const s = window.__life.spots(k, r, t)[0];
  if (!s) return null;
  await window.__life.stand([s.at[0] - Math.sin(s.yaw) * a, window.owi.services.get('world').surfaceHeight(s.at[0] - Math.sin(s.yaw) * a, s.at[2] - Math.cos(s.yaw) * a, s.at[1] + 1) + 0.05, s.at[2] - Math.cos(s.yaw) * a], s.at);
  return { ...s, now: { ...window.__qa.player.position } };
}, [kind, radius, tag, away]);
const toShop = (g, type, radius = 400) => g.eval(async ([t, r]) => {
  const site = window.owi.services.get('shops').nearest(window.__qa.player.position, r, (s) => s.type === t);
  if (!site) return null;
  const [x, y, z] = site.position;
  await window.__life.stand([x - Math.sin(site.yaw) * 1.1, y, z - Math.cos(site.yaw) * 1.1], [x, y, z]);
  return { name: site.name, owner: site.owner, id: site.id };
}, [type, radius]);

export const street = {
  async bench(g) {
    await g.go(TAKSIM);
    await g.run(2);
    const spot = await toSpot(g, 'seat', 120, 'bench');
    if (!spot) return [false, 'no bench within 120 m of Taksim square'];
    const offer = await g.use('tur');
    const sat = await g.live(6, () => window.__qa.player.mode === 'activity' && window.owi.services.get('interaction').current?.id === 'seat-act');
    await g.live(1);
    const clip = await g.eval(() => window.__qa.player.character.animation), act = await g.offer();
    await g.picture('bench-behind');
    await g.picture('bench', { from: [1.6, 1.4, -2.6], at: [0, 0.6, 0] });
    await g.hold('move-y', () => g.live(1.2));
    await g.live(1);
    const up = await g.eval(() => ({ mode: window.__qa.player.mode, clip: window.__qa.player.character.animation }));
    return [!!sat && /^sit/.test(clip) && up.mode === 'foot', `"${offer.text}", ${clip}, then "${act?.text}"; stands up: ${up.mode} ${up.clip}; ${(await g.said()).join(' | ')}`];
  },
  async simit(g) {
    await g.go(QUAY);
    await g.run(2);
    await lira(g, 2500);
    const cart = await toShop(g, 'simit-cart', 900);
    if (!cart) return [false, 'no simit cart within 900 m of Eminönü'];
    await g.eval(() => (window.__qa.player.hunger = 0.6));
    await g.live(1);
    const offer = await g.offer();
    await g.picture('simit-cart');
    await g.use('imit');
    const open = await g.live(4, () => !!document.querySelector('.shop.ui-panel'));
    const before = await g.purse();
    await g.press('Digit1');
    await g.picture('simit-panel');
    await g.press('Enter');
    const bought = await g.purse();
    await g.press('Escape');
    // Out of the backpack, as a player eats who was not hungry at the cart.
    await g.tap('inventory');
    await g.live(0.6);
    await g.eval(() => document.querySelector('[data-item="simit"]')?.focus());
    await g.live(0.2);
    await g.picture('backpack');
    await g.press('Enter');
    await g.press('Escape');
    const eating = await g.live(3, () => window.owi.services.get('inventory').busy?.item);
    await g.live(0.9);
    await g.picture('simit-eat', { from: [0.9, 1.6, -1.7], at: [0, 1.35, 0] });
    await g.live(5, () => !window.owi.services.get('inventory').busy);
    const after = await g.purse();
    return [!!open && bought.bag.simit > (before.bag.simit ?? 0) && bought.money < before.money && eating === 'simit' && after.hunger < before.hunger - 0.05,
      `"${offer?.text}" (${offer?.detail}); ${before.money} -> ${bought.money} ₺; hunger ${before.hunger.toFixed(2)} -> ${after.hunger.toFixed(2)}; left in the bag ${JSON.stringify(after.bag)}; ${(await g.said()).join(' | ')}`];
  },
  async poor(g) {
    await g.go(QUAY);
    await g.run(1);
    if (!await toShop(g, 'simit-cart', 900)) return [false, 'no simit cart'];
    await lira(g, 5);
    await g.live(0.5);
    await g.use();
    await g.live(4, () => !!document.querySelector('.shop.ui-panel'));
    const before = await g.purse();
    await g.press('Digit1');
    await g.press('Enter');
    const words = await g.eval(() => document.querySelector('.shop.ui-panel')?.innerText.replace(/\s+/g, ' ').slice(0, 60) + ' … ' + (document.querySelector('.shop-blocked')?.textContent ?? ''));
    const after = await g.purse();
    await g.press('Escape');
    await lira(g, 2500);
    return [after.money === 5 && JSON.stringify(before.bag) === JSON.stringify(after.bag) && /yetm/.test(words), `${words}; ${(await g.said()).join(' | ')}`];
  },
  async gulls(g) {
    await g.go(QUAY, 20);
    // The point lies at the edge of the quay: a few steps inland, on dry stone.
    const dry = await g.eval(async () => {
      const world = window.owi.services.get('world'), p = window.__qa.player.position, x = p.x, z = p.z;
      for (let d = 4; d < 60; d += 4) {
        const ring = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].map(([a, b]) => world.surfaceHeight(x + a, z + d + b, 20));
        if (ring.some((y) => !(y > 0.4)) || Math.max(...ring) - Math.min(...ring) > 0.6) continue;
        await window.__life.stand([x, ring[0] + 0.05, z + d], [x, ring[0], z - 50]);
        return d;
      }
      return 0;
    });
    if (!dry) return [false, 'no dry ground at the quay of Eminönü'];
    await give(g, [['simit', 1]]);
    const had = (await g.purse()).bag.simit;
    const near = await g.run(25, () => [...window.owi.services.get('animals').all].filter((a) => a.species === 'gull' && Math.hypot(a.position.x - window.__qa.player.position.x, a.position.z - window.__qa.player.position.z) < 45).length);
    if (!near) return [false, `no gull within 45 m of the quay of Eminönü in 25 s`];
    await g.live(1);
    const button = await g.eval(() => document.querySelector('.litter-throw')?.textContent);
    await g.eval(() => window.owi.services.get('camera').lookTo(window.__qa.player.yaw, 0.35));
    const code = await g.key('reload');
    await g.tab.keyboard.down(code);
    await g.live(0.8);
    await g.picture('gulls-aim', { frames: 4 });
    await g.tab.keyboard.up(code);
    await g.live(0.4);
    for (let i = 0; i < 4; i++) {
      await g.tab.keyboard.down(code);
      await g.live(0.4);
      await g.tab.keyboard.up(code);
      await g.live(0.9);
    }
    await g.picture('gulls', { frames: 4 });
    const state = await g.eval(() => ({ simit: window.owi.services.get('inventory').count('simit'), near: [...window.owi.services.get('animals').all].filter((a) => a.species === 'gull' && Math.hypot(a.position.x - window.__qa.player.position.x, a.position.z - window.__qa.player.position.z) < 25).length }));
    return [state.simit === had - 1 && /Mart/.test(button ?? ''), `"${button}", simit ${had} -> ${state.simit}, ${near} gulls around, ${state.near} close by afterwards; ${(await g.said()).join(' | ')}`];
  },
  async tea(g) {
    let seat = null, where = '';
    for (const at of [[41.03065, 28.98515], [41.0113, 28.9812], [41.0545, 28.9340], [41.02585, 28.97435]]) {
      await g.go(at);
      await g.run(2);
      seat = await toSpot(g, 'seat', 220, 'cafe|tea|nargile');
      where = at.join();
      if (seat) break;
    }
    if (!seat) return [false, 'no table with tea found at four places'];
    await lira(g, 500);
    const offer = await g.use('tur');
    await g.live(8, () => window.owi.services.get('interaction').current?.id === 'seat-act');
    await g.live(0.7);
    const act = await g.offer();
    await g.eval(() => (window.owi.events.on('seat:served', () => (window.__served = true))));
    await g.tap('interact');
    let how = '';
    if (await g.live(3, () => !!document.querySelector('.shop.ui-panel'))) {
      how = await g.eval(() => document.querySelector('.shop.ui-panel').innerText.replace(/\s+/g, ' ').slice(0, 60));
      await g.picture('tea-menu');
      // At a table the number orders at once.
      await g.press('Digit1');
      await g.live(0.5);
      if (await g.eval(() => !!document.querySelector('.shop.ui-panel'))) await g.press('Escape');
    }
    const drinking = await g.run(60, () => window.__qa.player.character.animation === 'sit-tea' && window.owi.services.get('economy').money < 500);
    await g.live(1.5);
    await g.picture('tea', { from: [1.1, 1.3, -1.9], at: [0, 0.75, 0] });
    const money = (await g.purse()).money, said = await g.said();
    await g.hold('move-y', () => g.live(1.5));
    await g.live(1);
    const mode = await g.eval(() => window.__qa.player.mode);
    return [!!drinking && mode === 'foot', `${where} ${seat.tags}: "${offer.text}", "${act?.text}", ${how}; 500 -> ${money} ₺; ${said.join(' | ')}; afterwards ${mode}`];
  },
  async litter(g) {
    await g.go(TAKSIM);
    await give(g, [['paper-wrap', 6]]);
    const crowd = await g.run(20, () => window.owi.services.get('npcs').near?.(window.__qa.player.position, 9)?.length || [...window.owi.services.get('npcs').all].some((n) => Math.hypot(n.position.x - window.__qa.player.position.x, n.position.z - window.__qa.player.position.z) < 9));
    await g.eval(() => {
      window.__litter = [];
      window.owi.events.on('litter:thrown', (e) => window.__litter.push(e.tidy));
    });
    const before = await g.eval(() => window.owi.services.get('inventory').count('paper-wrap'));
    const code = await g.key('reload');
    const throwOne = async () => {
      await g.tab.keyboard.down(code);
      await g.live(0.5);
      await g.tab.keyboard.up(code);
      await g.live(3);
      await g.run(18);
    };
    await g.live(0.5);
    const button = await g.eval(() => document.querySelector('.litter-throw')?.textContent);
    await throwOne();
    await throwOne();
    const words = await g.said();
    await g.picture('litter');
    const street = await g.eval(() => window.__litter.splice(0));
    const bin = await toSpot(g, 'bin', 200, undefined, -0.05);
    if (!bin) return [false, `${button}; no bin within 200 m of Taksim`];
    await g.live(0.4);
    const offer = await g.offer();
    await g.picture('bin');
    await g.use('bin');
    const tidy = await g.eval(() => window.__litter.splice(0)), left = await g.eval(() => window.owi.services.get('inventory').count('paper-wrap'));
    return [!!crowd && street.length === 2 && street.every((t) => !t) && tidy.length > 0 && tidy.every(Boolean) && left === 0, `${before} papers, "${button}", on the street ${street.length}, people: ${words.join(' | ') || 'nobody says a word'}; "${offer?.text}": ${tidy.length} into the bin, ${left} left; ${(await g.said()).join(' | ')}`];
  },
  async cat(g) {
    await g.go(CIHANGIR);
    await g.run(3);
    await g.eval(() => {
      window.__petted = 0;
      window.owi.events.on('animal:petted', () => window.__petted++);
      const p = window.__qa.player, at = [p.position.x - Math.sin(p.yaw) * 1.3, p.position.y, p.position.z - Math.cos(p.yaw) * 1.3];
      // The fourth seed that is a tame cat: shy ones run away, which is right.
      const a = window.owi.services.get('animals');
      for (let seed = 1; seed < 40; seed++) {
        window.__cat = a.spawn('cat', at, { seed, persistent: true });
        if ((window.__cat.trust ?? 1) > 0.6) break;
        a.despawn(window.__cat);
      }
    });
    const seen = await g.live(8, () => (window.__qa.service('camera').lookTo(Math.atan2(window.__qa.player.position.x - window.__cat.position.x, window.__qa.player.position.z - window.__cat.position.z), -0.3), window.owi.services.get('interaction').current?.id === 'animals-pet'));
    if (!seen) return [false, `the cat offers nothing: ${JSON.stringify(await g.eval(() => ({ mode: window.__cat.mode, trust: window.__cat.trust, d: Math.hypot(window.__cat.position.x - window.__qa.player.position.x, window.__cat.position.z - window.__qa.player.position.z) })))}`];
    const offer = await g.use('animals-pet');
    await g.live(1.6);
    await g.picture('cat', { from: [2, 1.1, -0.7], at: [0, 0.5, -0.5] });
    // It goes on as long as the player likes; walking ends it.
    await g.live(4);
    await g.hold('move-y', () => g.live(1.5));
    await g.live(8, () => window.__qa.player.mode === 'foot');
    const end = await g.eval(() => ({ petted: window.__petted, mode: window.__qa.player.mode, gap: Math.hypot(window.__cat.position.x - window.__qa.player.position.x, window.__cat.position.z - window.__qa.player.position.z) }));
    await g.eval(() => window.owi.services.get('animals').despawn(window.__cat));
    return [end.petted === 1 && end.mode === 'foot', `"${offer.text}", ${JSON.stringify(end)}`];
  },
};
