import type { LocalText } from '@contracts';
import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import { clamp, hash2 } from '@core';

const GUESTS: ReadonlyArray<{ name: LocalText; line: LocalText; color: string; pay: number }> = [
  { name: { tr: 'Avukat Selçuk Bey', en: 'Selçuk the lawyer' }, line: { tr: 'Duruşmaya on dakika var, parlat ustam.', en: 'Court in ten minutes. Make them shine.' }, color: '#1b1412', pay: 90 },
  { name: { tr: 'Damat Onur', en: 'Onur the groom' }, line: { tr: 'Bugün düğünüm var, ayna gibi olsun!', en: 'It’s my wedding day, I want mirrors!' }, color: '#3a1d12', pay: 130 },
  { name: { tr: 'Emekli Kemal Amca', en: 'Uncle Kemal, retired' }, line: { tr: 'Kırk yıllık ayakkabı bu, hatırı var.', en: 'These shoes are forty years old. Treat them with respect.' }, color: '#5a3018', pay: 70 },
  { name: { tr: 'Turist Klaus', en: 'Klaus the tourist' }, line: { tr: 'Bu sandalet ama olur mu?', en: 'They are sandals, is that all right?' }, color: '#7a4a26', pay: 160 },
];

function paint(f: ActivityFrame, color: string, dirt: readonly number[], shine: number, brush: { x: number; dir: number }, beat: number, side: number): void {
  const { g } = f, u = Math.min(f.free.w / 9.6, f.free.h / 5.6), cx = f.w / 2, base = f.free.y + f.free.h * 0.7;
  // Brass box of the shoeshine man: studs, little domes, a foot rest.
  const brass = g.createLinearGradient(0, base, 0, base + u * 1.7);
  brass.addColorStop(0, '#f1d27c');
  brass.addColorStop(0.4, '#c9973a');
  brass.addColorStop(1, '#7c5517');
  g.fillStyle = brass;
  g.beginPath();
  g.roundRect(cx - u * 4.2, base + u * 0.3, u * 8.4, u * 1.6, u * 0.14);
  g.fill();
  for (let i = 0; i < 9; i++) {
    const x = cx - u * 3.7 + i * u * 0.925;
    g.fillStyle = '#8d641f';
    g.beginPath();
    g.arc(x, base + u * 1.1, u * 0.32, 0, 7);
    g.fill();
    g.fillStyle = i % 2 ? '#17468c' : '#b3202a';
    g.beginPath();
    g.arc(x, base + u * 1.1, u * 0.19, 0, 7);
    g.fill();
    g.fillStyle = '#fbe9b0';
    g.beginPath();
    g.arc(x - u * 0.06, base + u * 1.03, u * 0.05, 0, 7);
    g.fill();
  }
  f.plate(cx - u * 1.9, base + u * 0.06, u * 3.8, u * 0.3, '#5b3a1c', u * 0.1);
  // The shoe from the side, toe to the left.
  const shoe = (): void => {
    g.beginPath();
    g.moveTo(cx + u * 2.15, base - u * 1.95);
    g.bezierCurveTo(cx + u * 2.35, base - u * 1.2, cx + u * 2.5, base - u * 0.7, cx + u * 2.35, base - u * 0.16);
    g.lineTo(cx - u * 2.7, base - u * 0.12);
    g.bezierCurveTo(cx - u * 3.35, base - u * 0.22, cx - u * 3.3, base - u * 0.86, cx - u * 2.5, base - u * 1.02);
    g.bezierCurveTo(cx - u * 1.4, base - u * 1.18, cx - u * 0.6, base - u * 1.42, cx + u * 0.1, base - u * 2.1);
    g.bezierCurveTo(cx + u * 0.7, base - u * 2.22, cx + u * 1.6, base - u * 2.2, cx + u * 2.15, base - u * 1.95);
    g.closePath();
  };
  g.fillStyle = '#26303a';
  g.beginPath();
  g.moveTo(cx + u * 0.05, base - u * 4);
  g.lineTo(cx + u * 2.5, base - u * 4);
  g.lineTo(cx + u * 2.3, base - u * 1.8);
  g.lineTo(cx + u * 0.05, base - u * 1.95);
  g.fill();
  f.plate(cx - u * 2.95, base - u * 0.2, u * 5.35, u * 0.24, '#15100d', u * 0.08);
  f.plate(cx + u * 1.35, base - u * 0.2, u * 1.05, u * 0.5, '#15100d', u * 0.04);
  shoe();
  g.fillStyle = color;
  g.fill();
  g.save();
  shoe();
  g.clip();
  const light = g.createLinearGradient(cx, base - u * 2.2, cx, base);
  light.addColorStop(0, `rgb(255 255 255 / ${0.1 + shine * 0.2})`);
  light.addColorStop(0.6, 'rgb(0 0 0 / 0)');
  light.addColorStop(1, 'rgb(0 0 0 / .5)');
  g.fillStyle = light;
  g.fillRect(cx - u * 4, base - u * 3, u * 8, u * 3);
  // The shine: window light on the toe and along the quarter.
  for (const [x, y, w, h, a] of [[-2.35, -0.72, 0.62, 0.16, -0.18], [-1.3, -0.98, 0.7, 0.09, -0.2], [1.5, -1.5, 0.16, 0.42, 0.1]] as const) {
    g.fillStyle = `rgb(255 252 240 / ${shine * 0.85})`;
    g.beginPath();
    g.ellipse(cx + x * u, base + y * u, w * u, h * u, a, 0, 7);
    g.fill();
  }
  dirt.forEach((d, i) => {
    if (d <= 0) return;
    g.fillStyle = `rgb(150 124 92 / ${0.75 * d})`;
    g.beginPath();
    g.ellipse(cx - u * 2.9 + (i / dirt.length) * u * 5.2, base - u * (0.35 + hash2(i, 3) * 1.1), u * (0.18 + hash2(i, 4) * 0.2), u * (0.1 + hash2(i, 5) * 0.14), hash2(i, 6) * 3, 0, 7);
    g.fill();
  });
  g.restore();
  g.strokeStyle = 'rgb(240 225 200 / .5)';
  g.lineWidth = 1.5;
  g.setLineDash([4, 4]);
  g.beginPath();
  g.moveTo(cx - u * 1.2, base - u * 0.3);
  g.quadraticCurveTo(cx - u * 1.35, base - u * 0.9, cx - u * 0.75, base - u * 1.35);
  g.moveTo(cx - u * 2.7, base - u * 0.32);
  g.lineTo(cx + u * 2.2, base - u * 0.34);
  g.stroke();
  g.setLineDash([]);
  g.strokeStyle = '#0d0a08';
  g.lineWidth = u * 0.09;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(cx - u * (0.62 - i * 0.22), base - u * (1.33 + i * 0.2));
    g.lineTo(cx - u * (0.12 - i * 0.2), base - u * (1.2 + i * 0.2));
    g.stroke();
  }
  // Brush.
  g.save();
  g.translate(cx + brush.x * u * 1.9 - u * 0.4, base - u * (1.3 + 0.18 * Math.cos(brush.x * 2)));
  g.rotate(-0.16 + brush.x * 0.16);
  f.plate(-u * 0.85, -u * 0.5, u * 1.7, u * 0.34, '#8a552b', u * 0.14);
  for (let i = 0; i < 22; i++) {
    g.strokeStyle = i % 3 ? '#2a1c12' : '#5b4028';
    g.lineWidth = u * 0.06;
    g.beginPath();
    g.moveTo(-u * 0.78 + i * u * 0.074, -u * 0.18);
    g.lineTo(-u * 0.78 + i * u * 0.074 - brush.dir * u * 0.12, u * 0.16);
    g.stroke();
  }
  g.restore();
  const y = f.free.y + 20, near = 1 - clamp(Math.abs(beat) / 0.5, 0, 1);
  for (const k of [-1, 1]) {
    f.plate(cx + k * 70 - 30, y - 22, 60, 46, k === side ? `rgb(236 106 168 / ${0.35 + near * 0.65})` : 'rgb(12 18 25 / .6)', 12);
    f.text(k < 0 ? '←' : '→', cx + k * 70, y, { size: 26, weight: 800 });
  }
}

export default {
  id: 'shoeshine',
  title: { tr: 'Boyacılık', en: 'Shoe shining' },
  prompt: { tr: 'Boya sandığına otur', en: 'Sit down at the shoeshine box' },
  hint: { tr: 'Fırçayı sağa sola tempoyla sür. Tempo tutarsa ayakkabı parlar, müşteri bahşiş bırakır.', en: 'Move the brush left and right in time. Keep the beat and the shoe shines, and so does the tip.' },
  mode: 'board',
  hours: [7, 22],
  places: [
    { at: [41.01737, 28.97187], headingDeg: 180, name: { tr: 'Boya sandığı, Eminönü', en: 'Shoeshine box, Eminönü' } },
    { at: [41.03638, 28.98497], headingDeg: 160, name: { tr: 'Boya sandığı, Taksim', en: 'Shoeshine box, Taksim' } },
  ],
  setup(b) {
    b.at(0, 0, -0.55, (c) => {
      c.mat('wood-painted', '#4a2a15').box(0.66, 0.34, 0.3, { bevel: 0.01 });
      c.mat('brass', '#d9ab4a').box(0.7, 0.05, 0.34, { y: 0.33 }).box(0.7, 0.04, 0.34);
      for (let i = 0; i < 5; i++) c.mat('brass', '#e9c469').at({ x: -0.26 + i * 0.13, y: 0.18, z: 0.152, rx: Math.PI / 2 }, (d) => d.dome(0.045, { rise: 0.02, segments: 14 }));
      c.mat('brass', '#d9ab4a').box(0.1, 0.12, 0.26, { y: 0.38 });
      for (let i = 0; i < 4; i++) c.mat('glass', ['#5a3018', '#1b1412', '#b3202a', '#e9dfc6'][i]!).cylinder(0.025, 0.09, { x: -0.24 + (i > 1 ? i * 0.1 + 0.14 : i * 0.1), y: 0.38, segments: 10 }).mat('brass', '#d9ab4a').cylinder(0.018, 0.03, { x: -0.24 + (i > 1 ? i * 0.1 + 0.14 : i * 0.1), y: 0.47, segments: 10 });
    });
    b.mat('wood-painted', '#7a4a26').box(0.34, 0.26, 0.3, { z: 0.05 });
  },
  async play(s) {
    const { keys, rng } = s;
    s.pose('sit', { at: [0, -0.19, 0.05] });
    s.look({ from: [1.5, 1.2, 0.8], to: [0, 0.5, -0.5], fov: 44, cut: true });
    for (let n = 0; ; n++) {
      const guest = GUESTS[(n + rng.int(0, 1) + Number(s.memory.visits ?? 0)) % GUESTS.length]!, dirt = Array.from({ length: 14 }, () => 1), brush = { x: -1, dir: 1 };
      const pace = Math.max(0.36, 0.52 - n * 0.03), strokes = 34;
      let side = 1, beat = pace, good = 0, streak = 0, shine = 0;
      s.say(guest.line, 4, guest.name);
      s.draw((f) => paint(f, guest.color, dirt, shine, brush, beat, side));
      await s.wait(1.4);
      for (let i = 0; i < strokes;) {
        const dt = await s.frame();
        beat -= dt;
        brush.x += (side * clamp(-beat / pace + 0.2, -1, 1) - brush.x) * Math.min(1, dt * 14);
        const p = keys.pointer, press = p?.hit ? (p.x < window.innerWidth / 2 ? -1 : 1) : keys.hit('left') ? -1 : keys.hit('right') ? 1 : 0;
        if (!press && beat > -0.24) continue;
        const hit = press === side && Math.abs(beat) < 0.19;
        if (hit) {
          good++;
          streak++;
          const at = rng.int(0, dirt.length - 1);
          for (const k of [at - 1, at, at + 1, dirt.findIndex((d) => d > 0)]) if (dirt[k] !== undefined) dirt[k] = Math.max(0, dirt[k]! - 0.55);
          shine = clamp(good / strokes + streak * 0.004, 0, 1);
          s.sound('activity.brush', { rate: rng.range(0.9, 1.15) });
          if (streak % 12 === 0) s.toast({ tr: 'Fırça şarkı söylüyor!', en: 'The brush is singing!' });
        } else streak = 0;
        i++;
        side = -side;
        brush.dir = side;
        beat += pace;
        s.line({ tr: `Parlaklık %${Math.round(shine * 100)}`, en: `Shine ${Math.round(shine * 100)}%` });
      }
      const tip = Math.round(guest.pay * (0.4 + shine * 1.1));
      s.sound('activity.ding');
      s.earn(tip, 'activity:shoeshine');
      const isNew = s.record(Math.round(shine * 100));
      s.game.events.emit('activity:feat', { id: 'shoeshine', feat: 'shine', value: shine });
      if (!(await s.again(shine > 0.75 ? { tr: `Yüzümü gördüm! Üstü kalsın: ${tip} ₺.${isNew ? ' Şimdiye kadarki en parlağı.' : ''}`, en: `I can see my face! Keep the change: ₺${tip}.${isNew ? ' Your brightest so far.' : ''}` } : { tr: `Eh işte, idare eder: ${tip} ₺. Sıradaki?`, en: `Well, it will do: ₺${tip}. Next one?` }, shine > 0.75))) return;
    }
  },
} satisfies ActivityDef;
