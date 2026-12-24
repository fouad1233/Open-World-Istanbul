import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import { drawProp } from '@kit/props/index.ts';
import { hash2 } from '@core';
import { CHAPTERS, lineOf, tell } from './lines.ts';

const PRICE = 90, MEMORY = 40;

/** Looking into the cup: porcelain, gilt rim, dried grounds that never look the same twice. */
function paintCup(f: ActivityFrame, seed: number, chapter: number, line: number | null, k: number): void {
  const { g } = f, wide = f.free.w > f.free.h * 1.25, r = Math.min(f.free.h * (wide ? 0.42 : 0.27), f.free.w * (wide ? 0.24 : 0.42));
  const cx = wide ? f.free.x + f.free.w * 0.27 : f.w / 2, cy = wide ? f.free.y + f.free.h / 2 : f.free.y + r * 1.12;
  g.save();
  g.translate(cx, cy);
  // Saucer with a blue border.
  g.shadowColor = 'rgb(0 0 0 / .55)';
  g.shadowBlur = 36;
  g.shadowOffsetY = 14;
  g.fillStyle = '#f6f2e8';
  g.beginPath();
  g.arc(0, 0, r * 1.18, 0, 7);
  g.fill();
  g.shadowBlur = g.shadowOffsetY = 0;
  g.shadowColor = 'transparent';
  g.strokeStyle = '#17468c';
  g.lineWidth = r * 0.05;
  g.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.fillStyle = i % 2 ? '#c8202c' : '#17468c';
    g.beginPath();
    g.ellipse(Math.cos(a) * r * 1.07, Math.sin(a) * r * 1.07, r * 0.055, r * 0.03, a, 0, 7);
    g.fill();
  }
  const bowl = g.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 0.95);
  bowl.addColorStop(0, '#fffdf8');
  bowl.addColorStop(0.75, '#e9e1cf');
  bowl.addColorStop(1, '#c4b89d');
  g.fillStyle = bowl;
  g.beginPath();
  g.arc(0, 0, r * 0.95, 0, 7);
  g.fill();
  g.strokeStyle = '#c9a14c';
  g.lineWidth = r * 0.035;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, r * 0.92, 0, 7);
  g.clip();
  // The grounds ran down when the cup was turned over: a pool, and rivulets to the rim.
  const rnd = (i: number, s: number): number => hash2(i + seed * 57, s);
  const mud = (a: number): string => `rgb(${46 + a * 20} ${26 + a * 14} ${14 + a * 9} / .93)`;
  g.fillStyle = mud(0.4);
  g.beginPath();
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * Math.PI * 2, d = r * (0.42 + 0.12 * Math.sin(a * 3 + rnd(1, 1) * 6) + 0.07 * Math.sin(a * 7 + rnd(2, 1) * 6) + 0.035 * Math.sin(a * 17 + rnd(3, 1) * 6));
    g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  g.fill();
  for (let i = 0; i < 26; i++) {
    let a = rnd(i, 2) * Math.PI * 2, d = r * 0.4;
    const w = r * (0.02 + rnd(i, 3) ** 2 * 0.1), long = 0.5 + rnd(i, 4) * 0.5;
    for (let n = 0; n < 26 && d < r * 0.92 * long; n++) {
      d += r * 0.024;
      a += (rnd(i * 31 + n, 5) - 0.5) * 0.11;
      g.fillStyle = mud(rnd(i + n, 6) * 0.5);
      g.beginPath();
      g.arc(Math.cos(a) * d, Math.sin(a) * d, w * (1 - (n / 26) * 0.62), 0, 7);
      g.fill();
    }
  }
  for (let i = 0; i < 260; i++) {
    const a = rnd(i, 7) * 6.283, d = r * Math.sqrt(rnd(i, 8)) * 0.92;
    g.fillStyle = `rgb(58 34 20 / ${0.25 + rnd(i, 9) * 0.6})`;
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.012 * (0.4 + rnd(i, 10)), 0, 7);
    g.fill();
  }
  // Where the teller points.
  if (line !== null) {
    const a = rnd(chapter, 11) * 6.283, d = r * 0.5;
    g.strokeStyle = '#ec6aa8';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.2 * (1 + 0.06 * Math.sin(f.t * 5)), 0, 7);
    g.stroke();
  }
  g.restore();
  if (line === null) return;
  const x = wide ? f.free.x + f.free.w * 0.73 : f.w / 2, y = wide ? cy : cy + r * 1.3 + (f.free.y + f.free.h - cy - r * 1.3) / 2, w = wide ? f.free.w * 0.46 : f.free.w;
  g.globalAlpha = Math.min(1, k);
  f.plate(x - w / 2, y - 92, w, 184, 'rgb(12 18 25 / .84)', 14);
  f.text(CHAPTERS[chapter]!.title, x, y - 62, { size: 16, color: '#ec6aa8', weight: 700 });
  f.text(lineOf(line), x, y + 6, { size: Math.max(16, Math.min(25, w / 17)), weight: 620, max: w - 44 });
  for (let i = 0; i < 5; i++) f.plate(x - 42 + i * 18, y + 74, 10, 4, i <= chapter ? '#f3d06b' : 'rgb(247 241 230 / .2)', 2);
  g.globalAlpha = 1;
}

export default {
  id: 'fortune',
  title: { tr: 'Kahve falı', en: 'Coffee fortune' },
  prompt: { tr: `Kahve iç, fal baktır (${PRICE} ₺)`, en: `Drink a coffee, have your fortune told (₺${PRICE})` },
  hint: { tr: 'Kahveni iç, fincanı ters çevir, dileğini tut. Fala inanma, falsız da kalma.', en: 'Drink, turn the cup over, make a wish. Don’t believe in fortunes, but don’t live without them.' },
  mode: 'board',
  places: [
    { at: [41.03490, 28.98075], headingDeg: 150, name: { tr: 'Falcı Nermin Abla, Beyoğlu', en: 'Nermin the fortune teller, Beyoğlu' } },
    { at: [41.04762, 29.02581], headingDeg: 210, name: { tr: 'Falcı Gülten Abla, Ortaköy', en: 'Gülten the fortune teller, Ortaköy' } },
    { at: [41.00854, 28.97567], headingDeg: 30, name: { tr: 'Falcı Şermin Hanım, Sultanahmet', en: 'Şermin the fortune teller, Sultanahmet' } },
  ],
  setup(b) {
    drawProp(b, 'tea-table', { z: -0.7 });
    drawProp(b, 'tea-stool-kilim', { z: 0 });
    drawProp(b, 'tea-stool-kilim', { z: -1.4 });
  },
  host: { archetype: 'elder-woman', at: [0, 0, -1.4], yaw: Math.PI, animation: 'sit' },
  async play(s) {
    if (!s.pay(PRICE, 'activity:fortune')) return;
    s.pose('sit-tea', { at: [0, -0.05, 0] });
    s.look({ from: [1.5, 1.5, 0.9], to: [0, 0.75, -0.7], fov: 44, cut: true });
    s.sound('home.pour');
    s.say({ tr: 'Şekerli içtin, belli. Şimdi çevir fincanı, dileğini tut.', en: 'You took sugar, I can tell. Now turn the cup over and make a wish.' }, 4);
    s.button({ tr: 'Çevir', en: 'Turn it' });
    while (!s.keys.hit('main') && !s.keys.pointer?.hit) await s.frame();
    s.sound('activity.clack', { rate: 1.6 });
    const heard = (s.memory.heard ??= []) as number[], lines = tell(s.rng, heard), seed = s.rng.int(1, 9999);
    heard.push(...lines);
    heard.splice(0, Math.max(0, heard.length - MEMORY));
    s.button({ tr: 'Devam', en: 'Go on' });
    for (const [chapter, line] of lines.entries()) {
      let k = 0;
      s.draw((f) => paintCup(f, seed, chapter, line, (k += f.dt * 3)));
      s.sound('home.tea-spoon', { volume: 0.5 });
      await s.wait(0.7);
      for (let t = 0; t < 14 && !s.keys.hit('main') && !s.keys.pointer?.hit; t += await s.frame());
    }
    // A good reading leaves a good mood.
    s.game.services.get('player').heal(8);
    s.game.events.emit('activity:feat', { id: 'fortune', feat: 'told', value: 1 });
  },
} satisfies ActivityDef;
