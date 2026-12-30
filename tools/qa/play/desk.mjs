/**
 * Every screen of the game with mouse and keys, as somebody at a computer opens it. Says whether a click did what it should and saves a picture of each.
 * Also for the program without a browser (`--program`, native/tab.mjs), whose interface is drawn by another view than the one the game runs in:
 * play the same steps in both and lay the pictures side by side.
 */
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SQUARE = [41.03715, 28.98545];
const open = () => window.owi.services.get('ui').menuOpen || !!window.owi.services.get('menus').current || !!window.owi.services.tryGet('photos')?.active;

/** Time for the workers, for things that slide in, and for the view of a program to hear of it. */
async function rest(g, ms = 700) {
  await g.tab.waitForTimeout(ms);
  await g.run(0.2);
}

/** The mouse goes there and clicks, as far as a person could. */
async function click(g, selector, words, wait = 700) {
  const thing = g.tab.locator(selector, words ? { hasText: words } : {}).filter({ visible: true }).first();
  await thing.click({ timeout: 8000 }).catch(async (e) => {
    const there = await g.tab.locator(selector).filter({ visible: true }).allTextContents().catch(() => []);
    throw new Error(`${selector} ${words ?? ''}: ${e.message.split('\n')[0]}; there are ${there.map((t) => t.trim().slice(0, 20)).join(' | ') || 'none'}`);
  });
  await rest(g, wait);
}

async function save(g, name) {
  await rest(g, 300);
  await g.tab.screenshot({ path: `${g.out}-${name}.png`, timeout: 100000 });
}

/** Leaves whatever is open with the key a player would press. */
async function leave(g) {
  for (let i = 0; i < 4 && await g.eval(open); i++) {
    await g.tab.keyboard.press('Escape', { delay: 60 });
    await rest(g, 400);
  }
  return !await g.eval(open);
}

/** From the pause menu to one of its pages, back, and on with the game. */
const page = (words, look) => async (g) => {
  await leave(g);
  await g.tap('pause');
  await rest(g);
  await click(g, '.menu-item', words);
  const said = look ? await look(g) : [true, ''];
  await save(g, `page-${words.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}`);
  const out = await leave(g);
  return [said[0] && out, `${said[1]}${out ? '' : '; Escape does not lead back into the game'}`];
};

export const desk = {
  async 'd-hud'(g) {
    await g.go(SQUARE, 0);
    await g.eval(() => {
      const { events } = window.owi, t = (tr) => ({ tr, en: tr });
      events.emit('ui:toast', { text: t('Çantana üç simit ve bir ince belli çay bardağı eklendi.'), icon: 'bag' });
      events.emit('ui:help', { text: t('Bir araca yaklaş ve F ile bin.'), seconds: 20 });
      events.emit('ui:subtitle', { speaker: 'Hatice Teyze', text: t('Evladım, vapur beşi yirmi geçe kalkıyor, acele edersen yetişirsin.'), seconds: 20 });
    });
    await g.run(1.5);
    await rest(g, 2500);
    await save(g, 'hud');
    // The little map: is there anything in its canvas, and does the view show it?
    const dots = await g.eval(() => {
      const c = document.querySelector('.hud-radar canvas');
      if (!c) return -1;
      const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height), seen = new Set();
      for (let i = 0; i < data.length; i += 404) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      return seen.size;
    });
    return [dots > 5, `${dots} colours in the small map`];
  },
  'd-settings': page('Ayarlar', async (g) => {
    const before = await g.eval(() => JSON.stringify(window.owi.settings.all())), changed = [];
    const view = g.tab.locator('.menu-body, .screen-body').first(), kinds = [['input[type=range]', 'slider'], ['input[type=checkbox], [role=switch]', 'switch'], ['select', 'list']];
    for (const [selector, kind] of kinds) {
      const thing = g.tab.locator(selector).filter({ visible: true }).first();
      if (!await thing.count()) continue;
      if (kind === 'list') await thing.selectOption({ index: 1 });
      else {
        const box = await thing.boundingBox();
        await g.tab.mouse.click(box.x + box.width * (kind === 'slider' ? 0.25 : 0.5), box.y + box.height / 2);
      }
      await rest(g, 400);
      const now = await g.eval(() => JSON.stringify(window.owi.settings.all()));
      changed.push(`${kind} ${now === before ? 'does NOTHING' : 'works'}`);
    }
    await view.hover().catch(() => {});
    await g.tab.mouse.wheel(0, 500);
    await rest(g, 400);
    return [changed.length > 0 && !changed.some((c) => c.includes('NOTHING')), changed.join(', ') || 'nothing to change on this page'];
  }),
  'd-controls': page('Tuşlar'),
  'd-cheats': page('Hileler'),
  'd-missions': page('Görevler'),
  'd-statistics': page('İstatistikler'),
  'd-saves': page('Kayıtlı oyunlar', async (g) => {
    await click(g, 'button', 'Kaydet', 1200).catch(() => {});
    const slots = await g.eval(() => window.owi.services.get('save').slots());
    return [slots.length > 0, `${slots.length} saved games`];
  }),
  async 'd-map'(g) {
    await g.go(SQUARE, 0);
    await g.tap('map');
    await rest(g, 4000);
    await save(g, 'map');
    const colours = () => g.eval(() => {
      const c = [...document.querySelectorAll('.map-page canvas, [class*=map] canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (!c) return -1;
      const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height), seen = new Set();
      for (let i = 0; i < data.length; i += 4004) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      return seen.size;
    });
    const first = await colours(), { width, height } = g.tab.viewportSize();
    await g.tab.mouse.move(width * 0.55, height * 0.5);
    await g.tab.mouse.wheel(0, -600);
    await rest(g, 2500);
    await g.tab.mouse.down();
    await g.tab.mouse.move(width * 0.4, height * 0.35, { steps: 6 });
    await g.tab.mouse.up();
    await rest(g, 2500);
    await save(g, 'map-near');
    const search = g.tab.locator('input').filter({ visible: true }).first();
    await search.click();
    await g.tab.keyboard.type('Galata', { delay: 60 });
    await rest(g, 2000);
    const found = await g.eval(() => [...document.querySelectorAll('[class*=map] li, [class*=map] [role=option], .map-result')].map((e) => e.textContent.trim()).slice(0, 4));
    await save(g, 'map-search');
    return [first > 5 && found.length > 0 && await leave(g), `${first} colours, Galata finds ${found.join(' | ') || 'NOTHING'}`];
  },
  async 'd-phone'(g) {
    await g.go(SQUARE, 0);
    await g.tap('phone');
    await rest(g, 900);
    if (!await g.eval(() => !!document.querySelector('.pn-page.home'))) await click(g, '.pn-bar');
    await save(g, 'phone');
    const wrong = [], apps = await g.eval(() => [...document.querySelectorAll('.pn-app .pn-app-name')].map((e) => e.textContent));
    for (const [i, app] of apps.entries()) {
      if (app === 'Kamera') continue;
      try {
        await click(g, '.pn-app', app, 900);
        if (await g.eval(() => !!document.querySelector('.pn-page.home'))) wrong.push(`${app} does not open`);
        await save(g, `phone-${i}`);
        await click(g, '.pn-bar', undefined, 500);
      } catch (e) {
        wrong.push(`${app}: ${e.message.split('\n')[0].slice(0, 90)}`);
      }
      if (!await g.eval(() => document.querySelector('.pn-root')?.isConnected)) await g.tap('phone');
    }
    return [!wrong.length && apps.length > 3 && await leave(g), `${apps.length} apps${wrong.length ? `; ${wrong.join('; ')}` : ''}`];
  },
  async 'd-bag'(g) {
    await g.go(SQUARE, 0);
    await g.tap('inventory');
    await rest(g);
    const there = await g.eval(open);
    await save(g, 'bag');
    return [there && await leave(g), there ? 'open' : 'does not open'];
  },
  async 'd-dialog'(g) {
    await g.go(SQUARE, 0);
    await g.eval(() => {
      const t = (tr) => ({ tr, en: tr });
      window.__said = undefined;
      const options = ['Bir çay lütfen', 'Peynirli börek', 'Hoşça kal'].map((s) => ({ text: t(s) }));
      void window.owi.services.get('dialog').ask({ speaker: t('Hatice Teyze'), text: t('Hoş geldin evladım. Çay taze; sana ne vereyim?'), options }).then((n) => (window.__said = n));
    });
    await rest(g);
    await save(g, 'dialog');
    await click(g, '.ix-option', 'Peynirli');
    const said = await g.eval(() => window.__said ?? null);
    return [said === 1, `the answer that arrives: ${said}`];
  },
  async 'd-shop'(g) {
    await g.go([41.0342, 28.9790], 40);
    await g.run(3);
    const found = await g.eval(() => {
      const s = window.owi.services.get('shops'), at = window.__qa.player.position, site = s.nearest(at, 1500, (x) => s.isOpen(x.type)) ?? s.nearest(at, 1500);
      if (site) s.open(site);
      return !!site;
    });
    if (!found) return [false, 'no shop near'];
    await rest(g, 1000);
    const money = () => g.eval(() => window.owi.services.get('economy').money), before = await money();
    await click(g, '.shop-item');
    await save(g, 'shop');
    await click(g, 'button', 'Al ·');
    const after = await money();
    return [after < before && await leave(g), `${before} -> ${after} lira`];
  },
  async 'd-photo'(g) {
    await g.go(SQUARE, 0);
    await g.tap('photo');
    await rest(g, 1200);
    const there = await g.eval(() => window.owi.services.get('photos').active);
    await save(g, 'photo');
    // The print is a picture of the whole screen, some megabytes; the button under it makes a file of it.
    await click(g, '.ph-shutter');
    // (The camera takes the next picture that is drawn, and the tests only draw when they are asked to.)
    await g.picture('photo-drawn');
    await rest(g, 2500);
    const print = g.tab.locator('.ph-print img'), wide = await print.evaluate(async (i) => (await i.decode().catch(() => {}), i.naturalWidth), undefined, { timeout: 20_000 });
    await save(g, 'photo-print');
    // A browser tells of the file; the program writes it into the Downloads of whoever runs this, from where it goes again.
    const folder = join(homedir(), 'Downloads'), files = () => (existsSync(folder) ? readdirSync(folder).filter((f) => f.startsWith('istanbul-')) : []), before = files();
    const file = g.tab.traffic ? null : g.tab.waitForEvent('download', { timeout: 15_000 }).then((d) => d.suggestedFilename(), () => 'NO file');
    await click(g, '.ph-do', /Cihaza kaydet/, 1500);
    await click(g, '.ph-do', /Devam/);
    await g.tab.keyboard.press('Escape', { delay: 60 });
    await rest(g, 900);
    const still = await g.eval(() => window.owi.services.get('photos').active);
    if (still) await g.eval(() => document.querySelector('.ph-close')?.click());
    const kept = file ? await file : files().find((f) => !before.includes(f)) ?? 'NO file';
    if (!file && kept !== 'NO file') rmSync(join(folder, kept));
    return [there && !still && wide > 600 && !/^NO/.test(kept), `${there ? 'open' : 'does NOT open'}, print ${wide} pixels wide, ${kept}, ${still ? 'Escape does not close it' : 'closed again'}`];
  },
  /** Only for a program: how much the picture of the interface costs while somebody walks and drives, in real time. */
  async 'd-traffic'(g) {
    const { traffic } = g.tab;
    if (!traffic) return [true, 'only for --program'];
    await g.go(SQUARE, 0);
    await g.eval(() => window.__qa.thaw());
    const code = await g.key('move-y'), before = { ...traffic };
    await g.tab.keyboard.down(code);
    await g.tab.waitForTimeout(8000);
    await g.tab.keyboard.up(code);
    const n = traffic.updates - before.updates, kb = (traffic.bytes - before.bytes) / 1024, whole = traffic.whole - before.whole, frames = await g.eval(() => window.owi.time.frame);
    await g.eval(() => window.__qa.freeze());
    return [kb / 8 < 400, `${(n / 8).toFixed(1)} updates and ${(kb / 8).toFixed(0)} KB a second, ${whole} times the whole interface; ${frames} frames so far`];
  },
};
