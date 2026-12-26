/**
 * Every screen one reads and taps, opened with a finger on a phone (`--phone`), at full height and with the bars of the browser.
 * Measured: nothing outside the glass, no two texts on top of each other, letters of 13 px, targets of 44 px.
 */
const HEIGHTS = [360, 300];

/** Runs in the page. `root` = only inside this element; without it everything on the glass. */
function measure() {
  const W = innerWidth, H = innerHeight, ui = document.querySelector('#ui'), bad = [], texts = [];
  const clipped = (e, r) => {
    let [l, t, x, b] = [r.left, r.top, r.right, r.bottom];
    for (let p = e; p && p !== ui; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.15) return null;
      if (s.overflow !== 'visible' && s.display !== 'inline') {
        const q = p.getBoundingClientRect();
        [l, t, x, b] = [Math.max(l, q.left), Math.max(t, q.top), Math.min(x, q.right), Math.min(b, q.bottom)];
      }
    }
    return x - l > 2 && b - t > 2 ? { left: l, top: t, right: x, bottom: b, cut: b - t < r.height - 3 || x - l < r.width - 3 } : null;
  };
  const layer = (e) => e.closest('.ui-layer')?.dataset.layer, top = ['modal', 'menu'].find((l) => ui.querySelector(`[data-layer="${l}"] > *`));
  // The tags of the photo mode hang on the landmarks and go behind its instruments.
  const walk = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement, words = n.textContent.trim();
    // What people in the street say floats above their heads and may meet.
    if (!words || layer(e) === 'debug' || e.closest('[class*=bubble]') || e.closest('option, style, svg, [aria-hidden=true], .ph-tags')) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = clipped(e, range.getBoundingClientRect());
    if (!r) continue;
    const name = words.slice(0, 24), size = parseFloat(getComputedStyle(e).fontSize);
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`"${name}" leaves the glass (${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)})`);
    if (size < 12.9 && !e.closest('[class^=tc-]')) bad.push(`"${name}" ${size.toFixed(1)} px`);
    const lines = [...range.getClientRects()].map((q) => ({ left: Math.max(q.left, r.left), top: Math.max(q.top, r.top), right: Math.min(q.right, r.right), bottom: Math.min(q.bottom, r.bottom) })).filter((q) => q.right > q.left && q.bottom > q.top);
    texts.push({ e, name, lines, layer: layer(e) });
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j];
      // Two halves of one line, or a panel that covers the display on purpose.
      if (a.e.contains(b.e) || b.e.contains(a.e) || (top && a.layer !== b.layer)) continue;
      const hit = a.lines.some((p) => b.lines.some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 5));
      if (hit) bad.push(`"${a.name}" on "${b.name}"`);
    }
  }
  for (const e of ui.querySelectorAll('button, input, select, summary, [role=button]')) {
    const whole = e.getBoundingClientRect(), r = clipped(e, whole);
    if (!r || layer(e) === 'debug' || e.disabled || (top && layer(e) !== top)) continue;
    const name = (e.ariaLabel || e.textContent || e.className).trim().slice(0, 24);
    if (whole.width < 43 || whole.height < 43) bad.push(`target "${name}" ${Math.round(whole.width)}x${Math.round(whole.height)}`);
    if (r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) bad.push(`target "${name}" leaves the glass`);
  }
  return [...new Set(bad)];
}

/** Taps the first visible match in its middle; `words` = part of its text. Menus fade in by the clock on the wall, not by the time of the game: wait for them. */
async function touch(g, selector, words) {
  await wake(g);
  const search = () => g.eval(([s, w]) => {
    for (const e of document.querySelectorAll(s)) {
      if (w && !e.textContent.includes(w)) continue;
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }
    return null;
  }, [selector, words ?? null]);
  let at = await search();
  for (let i = 0; !at && i < 20; i++) {
    await g.tab.waitForTimeout(100);
    at = await search();
  }
  if (!at) {
    const there = await g.eval((s) => {
      const { services: o, time } = window.owi, seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      return `menu ${o.tryGet('menus')?.current}, ${o.tryGet('ui')?.menuOpen ? 'something is open' : 'nothing is open'}, ${o.tryGet('input')?.device} in "${o.tryGet('input')?.context}", paused ${time.paused}, loading ${o.tryGet('loading')?.visible}; ${[...document.querySelectorAll(s)].map((e) => `${e.textContent.trim().slice(0, 16)}${seen(e) ? '' : ' (hidden)'}`).join(', ') || 'none of these'}`;
    }, selector);
    throw new Error(`nothing to tap: ${selector} ${words ?? ''}: ${there}`);
  }
  await g.fingers.tap(...at);
  await g.run(0.5);
}

/** The window of the test browser only changes its size outside of the full screen. */
async function glass(g, width, height) {
  // Whoever is thrown out of the full screen while playing finds the game paused.
  const played = await g.eval(() => !!document.fullscreenElement && document.exitFullscreen().then(() => !window.owi.services.get('ui').menuOpen)).catch(() => false);
  await g.tab.waitForTimeout(250);
  await g.tab.setViewportSize({ width, height });
  await g.tab.waitForTimeout(350);
  if (played) await g.eval(() => window.owi.services.tryGet('menus')?.close());
}

/** A key of an earlier step has switched the controls for fingers off; the first touch brings them back. */
async function wake(g) {
  if (await g.eval(() => document.querySelector('#ui').dataset.device === 'touch')) return;
  await g.fingers.tap(420, 170);
  await g.run(0.3);
}

/** Looks at both heights and says what is wrong. */
async function look(g, name, heights = HEIGHTS) {
  const wrong = [];
  for (const height of heights) {
    await glass(g, 780, height);
    await g.run(0.1);
    wrong.push(...(await g.eval(measure)).map((t) => `${height}: ${t}`));
    await g.tab.screenshot({ path: `${g.out}-${name}-${height}.png`, timeout: 100000 }).catch(() => console.log(`     no picture of ${name}`));
  }
  await glass(g, 780, HEIGHTS[0]);
  return wrong;
}

const verdict = (wrong) => [!wrong.length, wrong.length ? `${wrong.length}: ${wrong.slice(0, 14).join('; ')}` : 'clean'];
const done = (g) => g.eval(() => {
  const s = window.owi.services;
  s.tryGet('menus')?.close?.();
  for (let i = 0; i < 4; i++) document.querySelector('#ui [data-layer=modal] > *, #ui [data-layer=menu] > *')?.dispatchEvent(new CustomEvent('ui:cancel', { bubbles: true, cancelable: true }));
}).then(() => g.run(0.4));

const page = (id) => async (g) => {
  await touch(g, '.tc-small[data-id=pause]');
  await touch(g, '.menu-item', id);
  const wrong = await look(g, `page-${id.replace(/\W+/g, '').toLowerCase()}`);
  await done(g);
  return verdict(wrong);
};

export const screens = {
  async 's-notch'(g) {
    const cdp = await g.tab.context().newCDPSession(g.tab);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 38, right: 0, top: 0, bottom: 12 } });
    return [true, 'the camera is on the left, 38 px'];
  },
  async 's-start'(g) {
    await wake(g);
    await g.eval(() => window.owi.services.get('menus').startSoon());
    await g.run(0.3);
    await g.tab.waitForTimeout(600);
    const wrong = await look(g, 'start');
    await touch(g, '.menu-item', 'Yeni oyun');
    await g.tab.waitForTimeout(500);
    const full = await g.eval(() => document.fullscreenElement !== null);
    await g.run(0.5);
    if (await g.eval(() => !!window.owi.services.tryGet('dialog')?.open)) await touch(g, '.ix-option:last-child');
    return full ? verdict(wrong) : [false, `no full screen; ${verdict(wrong)[1]}`];
  },
  async 's-upright'(g) {
    await glass(g, 360, 700);
    const stopped = await g.eval(() => window.owi.time.paused);
    await g.tab.screenshot({ path: `${g.out}-upright.png` });
    await glass(g, 780, 360);
    const goesOn = await g.eval(() => !window.owi.time.paused);
    return [stopped && goesOn, `upright: ${stopped ? 'waits' : 'does NOT wait'}, sideways: ${goesOn ? 'goes on' : 'stays paused'}`];
  },
  async 's-hud'(g) {
    await wake(g);
    // Everything speaks at once.
    await g.eval(() => {
      const { events } = window.owi;
      events.emit('ui:toast', { text: { tr: 'Şu dükkân kapanmış, yazık.', en: 'That shop has closed.' }, icon: 'info' });
      events.emit('ui:toast', { text: { tr: 'Çantana üç simit ve bir ince belli çay bardağı eklendi.', en: 'Three simit and a tea glass.' }, icon: 'bag' });
      events.emit('ui:help', { text: { tr: 'Direksiyona geçince soldaki çarkı çevir.', en: 'Turn the wheel on the left.' }, seconds: 20 });
      events.emit('ui:subtitle', { speaker: 'Hatice Teyze', text: { tr: 'Evladım, vapur beşi yirmi geçe kalkıyor, acele edersen yetişirsin. Atkını da unutma!', en: 'The ferry leaves at twenty past five.' }, seconds: 30 });
      window.owi.services.tryGet('economy')?.add?.(250, { tr: 'Deneme', en: 'Test' });
    });
    await g.run(1);
    await glass(g, 780, 360);
    await g.picture('hud-gallery');
    const wrong = await look(g, 'hud');
    await g.eval(() => window.owi.events.emit('ui:title', { text: { tr: 'Görev tamamlandı', en: 'Mission passed' }, subtitle: { tr: 'Kedi eve döndü', en: 'The cat is home' }, style: 'success', seconds: 20 }));
    await g.run(1);
    wrong.push(...await look(g, 'hud-title'));
    return verdict(wrong);
  },
  async 's-drive'(g) {
    await g.go([41.0385, 28.9850], 40);
    await wake(g);
    await g.eval(async () => {
      const s = window.owi.services, def = s.get('vehicles').catalogue.values().find((d) => d.class === 'sedan'), car = await window.__qa.car(def?.id ?? 'taxi-sedan');
      window.__qa.player.enterVehicle(car);
      await window.__qa.run(5, () => window.__qa.player.vehicle === car);
    });
    await g.run(1.5);
    await g.eval(() => window.owi.events.emit('ui:subtitle', { speaker: 'Taksici', text: { tr: 'Abi köprü kilit, sahilden gidelim mi?', en: 'The bridge is jammed, shall we take the shore?' }, seconds: 30 }));
    await g.run(0.5);
    await g.picture('drive-gallery');
    return verdict(await look(g, 'drive'));
  },
  async 's-pause'(g) {
    await touch(g, '.tc-small[data-id=pause]');
    const wrong = await look(g, 'pause');
    await done(g);
    return verdict(wrong);
  },
  's-settings': page('Ayarlar'),
  's-controls': page('Kontroller'),
  's-cheats': page('Hile defteri'),
  's-missions': page('Görevler'),
  's-saves': page('Kayıt'),
  async 's-back'(g) {
    // The back gesture of Android: pauses, closes what is open, and never leaves the page.
    await g.go([41.03715, 28.98545], 0);
    await g.fingers.tap(560, 60);
    await g.run(0.3);
    const now = () => g.eval(() => ({ menu: window.owi.services.get('menus').current, paused: window.owi.time.paused, light: !!navigator.wakeLock })), back = async () => {
      await g.eval(() => history.back());
      await g.tab.waitForTimeout(400);
      await g.run(0.3);
      return now();
    };
    const first = await back();
    // The browser counts a step back only after a touch; the headline does nothing.
    await g.fingers.tap(90, 30);
    await g.run(0.3);
    const second = await back();
    await g.fingers.tap(560, 60);
    await g.run(0.3);
    await done(g);
    return [first.menu === 'pause' && first.paused && second.menu === null && !second.paused, `the first gesture opens "${first.menu}" (stands still: ${first.paused}), the next one closes it: ${second.menu === null}`];
  },
  async 's-map'(g) {
    await touch(g, '.hud-radar canvas');
    await g.run(0.6);
    const wrong = await look(g, 'map');
    await g.fingers.tap(470, 190);
    await g.run(0.6);
    await g.tab.waitForTimeout(500);
    wrong.push(...await look(g, 'map-card'));
    await touch(g, '.map-close');
    return verdict(wrong);
  },
  async 's-phone'(g) {
    await touch(g, '.tc-small[data-id=phone]');
    // With a new message it opens there.
    if (!await g.eval(() => !!document.querySelector('.pn-page.home'))) await touch(g, '.pn-bar');
    const wrong = await look(g, 'phone');
    const apps = await g.eval(() => [...document.querySelectorAll('.pn-app .pn-app-name')].map((e) => e.textContent));
    for (const [i, app] of apps.entries()) {
      // The camera app is the photo mode, which has its own step.
      if (app === 'Kamera') continue;
      await touch(g, '.pn-app', app).catch(() => wrong.push(`no way to ${app}`));
      wrong.push(...(await look(g, `phone-${i}`, [300])).map((t) => `${app} ${t}`));
      await touch(g, '.pn-back, .pn-bar').catch(() => {});
      if (!await g.eval(() => document.querySelector('.pn-page.home') !== null)) await touch(g, '.pn-bar').catch(() => {});
      if (!await g.eval(() => document.querySelector('.pn-root')?.isConnected)) await touch(g, '.tc-small[data-id=phone]').catch(() => wrong.push(`the phone is gone after ${app}`));
    }
    await done(g);
    return verdict(wrong);
  },
  async 's-dialog'(g) {
    const o = (tr) => ({ text: { tr, en: tr } });
    await g.eval((options) => void window.owi.services.get('dialog').ask({
      speaker: { tr: 'Hatice Teyze', en: 'Aunt Hatice' }, text: { tr: 'Hoş geldin evladım, ne iyi ettin de geldin. Çay taze, börek de fırından yeni çıktı; sana ne vereyim?', en: 'Welcome, my child.' }, options,
    }), ['Bir çay lütfen', 'Peynirli börek', 'Hangi vapur Üsküdar’a gidiyor?', 'Bugün hava nasıl olacak teyze?', 'Kolay gelsin', 'Hoşça kal'].map(o));
    await g.run(0.5);
    const wrong = await look(g, 'dialog');
    await touch(g, '.ix-option', 'Hoşça kal');
    return verdict(wrong);
  },
  async 's-bag'(g) {
    await touch(g, '.tc-small[data-id=inventory]');
    const wrong = await look(g, 'bag');
    await done(g);
    return verdict(wrong);
  },
  async 's-photo'(g) {
    await touch(g, '.tc-small[data-id=phone]');
    if (!await g.eval(() => !!document.querySelector('.pn-page.home'))) await touch(g, '.pn-bar');
    await touch(g, '.pn-app', 'Kamera');
    await g.run(0.5);
    const wrong = await look(g, 'photo');
    await touch(g, '.ph-close').catch(() => {});
    if (await g.eval(() => window.owi.services.get('photos').active)) wrong.push('no way out of the photo mode');
    return verdict(wrong);
  },
  async 's-shop'(g) {
    await g.go([41.0342, 28.9790], 40);
    await g.run(3);
    const found = await g.eval(() => {
      const s = window.owi.services.get('shops'), site = s.nearest(window.__qa.player.position, 1500, (x) => s.isOpen(x.type)) ?? s.nearest(window.__qa.player.position, 1500);
      if (site) s.open(site);
      return !!site;
    });
    if (!found) return [false, 'no shop near'];
    await g.run(0.6);
    const wrong = await look(g, 'shop');
    await touch(g, '.shop-item').catch(() => {});
    wrong.push(...await look(g, 'shop-thing'));
    await touch(g, '.shop-close');
    return verdict(wrong);
  },
  async 's-home'(g) {
    await wake(g);
    await g.eval(() => {
      const s = window.owi.services.get('interaction'), add = s.add;
      window.__items = [];
      s.add = (item) => (window.__items.push(item), add.call(s, item));
      return window.__qa.wait(window.owi.services.get('interiors').enter('home-cihangir'));
    });
    await g.run(1);
    const wrong = [];
    for (const [name, like] of [['wardrobe', 'üstünü değiştir'], ['kitchen', 'buzdolab']]) {
      const opened = await g.eval((l) => {
        const item = window.__items.find((i) => new RegExp(l, 'i').test(typeof i.prompt === 'function' ? i.prompt()?.tr : i.prompt?.tr));
        if (!item) return window.__items.map((i) => (typeof i.prompt === 'function' ? i.prompt()?.tr : i.prompt?.tr)).join(', ').slice(0, 300);
        void item.use(window.owi);
        return true;
      }, like);
      if (opened !== true) wrong.push(`no ${name} among: ${opened}`);
      await g.run(1.5);
      if (!await g.eval(() => !!document.querySelector('.home-panel')?.isConnected)) wrong.push(`${name} did not open`);
      wrong.push(...await look(g, name));
      await touch(g, '.home-close').catch(() => {});
    }
    await g.eval(() => window.__qa.wait(window.owi.services.get('interiors').leave()));
    return verdict(wrong);
  },
  async 's-games'(g) {
    const wrong = [];
    for (const id of await g.eval(() => [...(window.owi.services.tryGet('activities')?.all.values() ?? [])].filter((a) => a.mode === 'board').map((a) => a.id).slice(0, 3))) {
      await g.eval((name) => void window.owi.services.get('activities').start(name), id);
      await g.run(1.5);
      if (await g.eval(() => !!window.owi.services.tryGet('dialog')?.open)) await touch(g, '.ix-option');
      await g.run(1.5);
      wrong.push(...(await look(g, `game-${id}`)).map((t) => `${id} ${t}`));
      await touch(g, '.act-button:last-child').catch(() => wrong.push(`no way out of ${id}`));
      await g.run(0.5);
      await done(g);
    }
    return verdict(wrong);
  },
};
