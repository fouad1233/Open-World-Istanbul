import type { LocalText, Vec3 } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { clamp } from '@core';
import { drawProp } from '@kit/props/index.ts';

const FLAVOURS: readonly LocalText[] = [{ tr: 'Elma', en: 'Apple' }, { tr: 'Nane limon', en: 'Mint and lemon' }, { tr: 'Kapuçino, gençler seviyor', en: 'Cappuccino, the young love it' }, { tr: 'Tömbeki, ustası bilir', en: 'Plain tobacco, for those who know' }];
const TALK: readonly LocalText[] = [
  { tr: 'Nargile acele kaldırmaz, zaten adı üstünde: keyif.', en: 'A water pipe cannot be hurried. It is about pleasure.' },
  { tr: 'Marpucu ters tutma, ayıp olur.', en: 'Don’t point the hose at anybody, it is rude.' },
  { tr: 'Dört unsur derler: su, ateş, duman, muhabbet.', en: 'Four elements, they say: water, fire, smoke and talk.' },
  { tr: 'Çok çekme, başın döner; yokuş aşağı da eve yakınsın.', en: 'Not too much, or your head spins, and it is a steep way home.' },
];

export default {
  id: 'nargile',
  title: { tr: 'Nargile', en: 'Water pipe' },
  prompt: { tr: 'Nargile söyle (300 ₺)', en: 'Order a water pipe (₺300)' },
  hint: { tr: 'Basılı tut: çek. Göstergede yeşile gelince bırak, halka çıkar. Fazlası öksürtür.', en: 'Hold to draw. Let go in the green and you blow a ring; too much makes you cough.' },
  mode: 'stage',
  places: [
    { at: [41.02720, 28.98260], headingDeg: 120, name: { tr: 'Nargileci, Tophane', en: 'Water pipe garden, Tophane' } },
    { at: [41.00845, 28.97042], headingDeg: 190, name: { tr: 'Medrese avlusu nargilecisi, Çemberlitaş', en: 'Water pipes in the old school, Çemberlitaş' } },
  ],
  setup(b) {
    drawProp(b, 'tea-stool-kilim', { z: 0 });
    drawProp(b, 'tea-stool-kilim', { x: -0.9, z: -0.9 });
    drawProp(b, 'copper-table', { x: -0.55, z: -0.35 });
    // The pipe: glass bowl, brass stem, clay head, hose.
    b.at(0.42, 0, -0.62, (c) => {
      c.mat('glass', '#2f6f8f').lathe([[0.001, 0], [0.1, 0], [0.125, 0.06], [0.1, 0.16], [0.045, 0.24], [0.04, 0.3]], { segments: 22 });
      c.mat('brass', '#c9a14c').lathe([[0.045, 0.29], [0.055, 0.31], [0.018, 0.34], [0.016, 0.42], [0.034, 0.47], [0.016, 0.52], [0.016, 0.62], [0.07, 0.65], [0.075, 0.665], [0.02, 0.67]], { segments: 18 });
      c.mat('plastic', '#a4532c').lathe([[0.018, 0.67], [0.03, 0.7], [0.045, 0.75], [0.04, 0.755]], { segments: 14 });
      c.mat('metal-painted', '#cfd2d4').cylinder(0.044, 0.004, { y: 0.755, segments: 14 });
      for (const [x, z] of [[-0.014, 0], [0.014, 0.01], [0, -0.016]] as const) c.mat('lamp', '#ff6a2a').box(0.022, 0.016, 0.022, { x, z, y: 0.76, bevel: 0.003 });
      c.mat('fabric', '#8a1f2a').tube([[0.02, 0.34, 0], [0.16, 0.36, 0.04], [0.22, 0.2, 0.16], [0.12, 0.08, 0.3], [-0.06, 0.2, 0.42], [-0.2, 0.62, 0.42]], 0.012, { elbow: 0.08 });
    });
  },
  host: { archetype: 'waiter', at: [1.3, 0, -1.4], yaw: 2.4 },
  async play(s) {
    const { keys, rng } = s;
    s.pose('sit', { at: [0, 0.42, 0], hold: null });
    s.look({ from: [1.35, 1.35, -2.1], to: [0.1, 0.95, -0.15], fov: 42, cut: true });
    const flavour = await s.ask({ speaker: { tr: 'Garson', en: 'Waiter' }, text: { tr: 'Hoş geldiniz. Aroması ne olsun?', en: 'Welcome. Which flavour?' }, options: FLAVOURS.map((text) => ({ text })) });
    if (flavour < 0 || !s.pay(300, 'activity:nargile')) return;
    const smoke = s.game.services.tryGet('vfx'), rings: Array<{ t: number; good: number }> = [];
    let lungs = 0, coal = 1, made = 0, chain = 0, best = 0, talk = 6;
    s.button({ tr: 'Çek', en: 'Draw' });
    const from: Vec3 = [0.05, 1.32, -0.24];
    s.draw((f) => {
      const { g } = f;
      for (const r of rings) {
        const age = f.t - r.t, at = s.project([from[0] + age * 0.12, from[1] + age * 0.22, from[2] - age * 0.42]);
        if (!at || age > 4) continue;
        const size = (0.018 + age * 0.03) * f.h, fade = (1 - age / 4) * 0.7;
        for (const [w, a] of [[0.7, 0.25], [0.34, 0.6]] as const) {
          g.strokeStyle = `rgb(240 240 236 / ${fade * a})`;
          g.lineWidth = size * w;
          g.beginPath();
          g.ellipse(at.x, at.y, size * 1.5, size * (0.62 + 0.05 * Math.sin(f.t * 4)), 0.12, 0, 7);
          g.stroke();
        }
      }
      f.gauge(f.w / 2 - 140, f.free.y + f.free.h - 24, 280, 15, lungs, { good: [0.6, 0.76], needle: true });
      f.gauge(f.w / 2 - 140, f.free.y + f.free.h - 48, 280, 6, coal, { color: '#ff8a4a' });
    });
    let now = 0, bubble = 0;
    while (coal > 0) {
      const dt = await s.frame();
      now += dt;
      coal -= dt / 100;
      if ((talk -= dt) < 0) {
        talk = 16;
        s.say(rng.pick(TALK), 5, { tr: 'Garson', en: 'Waiter' });
      }
      s.line({ tr: `${made} halka   üst üste ${chain}`, en: `${made} rings   ${chain} in a row` });
      if (keys.down('main') && lungs < 1) {
        lungs = Math.min(1, lungs + dt * (0.34 + lungs * 0.3));
        coal -= dt / 60;
        if ((bubble -= dt) < 0) {
          bubble = 0.32;
          s.sound('activity.bubble', { rate: rng.range(0.7, 0.95), volume: 0.7 });
        }
        if (lungs < 1) continue;
      }
      if (lungs <= 0) continue;
      const [x, y, z] = s.world(from);
      if (lungs >= 0.95) {
        chain = 0;
        s.toast({ tr: 'Öhö öhö!', en: 'Cough, cough!' });
        smoke?.burst('steam', { x, y, z }, { scale: 0.5 });
        s.pose('hit', { at: [0, 0.42, 0] });
        await s.wait(1.2);
        s.pose('sit', { at: [0, 0.42, 0] });
      } else if (lungs >= 0.6 && lungs <= 0.76) {
        made++;
        best = Math.max(best, ++chain);
        const extra = clamp(Math.floor(chain / 3), 0, 2);
        for (let i = 0; i <= extra; i++) rings.push({ t: now + i * 0.35, good: 1 });
        if (extra) s.toast({ tr: `${extra + 1} halka birden!`, en: `${extra + 1} rings at once!` });
        s.sound('activity.brush', { rate: 0.4, volume: 0.4 });
        await s.wait(0.5);
        now += 0.5;
      } else if (lungs > 0.12) {
        chain = 0;
        smoke?.burst('steam', { x, y, z }, { scale: 0.3 });
      }
      lungs = 0;
      while (keys.down('main')) now += await s.frame();
    }
    s.record(best);
    // Pleasant, but the lungs pay for it.
    s.game.services.get('player').stamina *= 0.7;
    s.toast({ tr: `Köz bitti. ${made} halka, en çok ${best} üst üste.`, en: `The coal is out. ${made} rings, ${best} in a row.` });
    await s.wait(2.5);
  },
} satisfies ActivityDef;
