import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import '@contracts/ext/environment.ts';
import { clamp, hash2 } from '@core';
import { SKY, type Target } from './sky.ts';

const VIEW = 34;

/** Stars of the background: place in degrees, brightness, colour. */
const STARS = Array.from({ length: 900 }, (_, i) => ({ x: hash2(i, 1) * 360 - 180, y: hash2(i, 2) * 74 + 4, m: hash2(i, 3) ** 5, warm: hash2(i, 4) }));

function paintSky(f: ActivityFrame, look: { x: number; y: number }, near: Target | null, sharp: number, known: readonly string[], phase: number): void {
  const { g } = f, r = Math.min(f.free.w * 0.48, f.free.h * 0.49), cx = f.w / 2, cy = f.free.y + f.free.h / 2, k = r / (VIEW / 2);
  g.fillStyle = '#04060a';
  g.fillRect(0, 0, f.w, f.h);
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, 7);
  g.clip();
  const night = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  night.addColorStop(0, '#0d1a33');
  night.addColorStop(1, '#050a16');
  g.fillStyle = night;
  g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  const at = (x: number, y: number): [number, number] => [cx + (((x - look.x + 540) % 360) - 180) * k, cy - (y - look.y) * k];
  // The Milky Way, a pale band across the sky.
  for (let i = 0; i < 46; i++) {
    const [x, y] = at(-180 + i * 8, 40 + Math.sin(i * 0.36) * 24);
    if (Math.hypot(x - cx, y - cy) > r * 1.7) continue;
    const mist = g.createRadialGradient(x, y, 0, x, y, k * 9);
    mist.addColorStop(0, 'rgb(150 170 220 / .10)');
    mist.addColorStop(1, 'rgb(150 170 220 / 0)');
    g.fillStyle = mist;
    g.fillRect(x - k * 9, y - k * 9, k * 18, k * 18);
  }
  const blur = 1 - (near ? sharp : 0.8);
  for (const s of STARS) {
    const [x, y] = at(s.x, s.y);
    if (Math.hypot(x - cx, y - cy) > r) continue;
    g.globalAlpha = (0.35 + 0.65 * s.m) * (0.8 + 0.2 * Math.sin(f.t * 3 + s.x));
    g.fillStyle = s.warm > 0.8 ? '#ffd9b0' : s.warm < 0.25 ? '#bcd3ff' : '#ffffff';
    g.beginPath();
    g.arc(x, y, (0.7 + s.m * 2.4) * (1 + blur * 1.6), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  for (const t of SKY) {
    const [x, y] = at(t.x, t.y);
    if (Math.hypot(x - cx, y - cy) > r * 1.4) continue;
    const size = k * t.size;
    g.save();
    g.translate(x, y);
    g.filter = blur > 0.08 ? `blur(${(blur * 9).toFixed(1)}px)` : 'none';
    t.paint(g, size, f.t, phase);
    g.filter = 'none';
    g.restore();
    if (known.includes(t.id)) f.text(t.name, x, y + size + 16, { size: 13, color: '#b9bcbd' });
  }
  g.restore();
  g.lineWidth = r * 0.05;
  g.strokeStyle = '#12161c';
  g.beginPath();
  g.arc(cx, cy, r, 0, 7);
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = 'rgb(247 241 230 / .22)';
  g.beginPath();
  g.moveTo(cx - r * 0.95, cy);
  g.lineTo(cx + r * 0.95, cy);
  g.moveTo(cx, cy - r * 0.95);
  g.lineTo(cx, cy + r * 0.95);
  g.stroke();
}

export default {
  id: 'telescope',
  title: { tr: 'Yıldız teleskobu', en: 'Star telescope' },
  prompt: { tr: 'Gökyüzüne bak (40 ₺)', en: 'Look at the sky (₺40)' },
  hint: { tr: 'Oklarla ya da sürükleyerek gökyüzünde gez. Bir şey bulunca basılı tutup netle, en net anda bırak.', en: 'Move over the sky with the arrows or a drag. When you find something, hold to focus and let go when it is sharp.' },
  mode: 'board',
  hours: [20, 5],
  places: [
    { at: [41.02799, 29.06818], headingDeg: 200, name: { tr: 'Teleskop, Çamlıca', en: 'Telescope, Çamlıca' } },
    { at: [41.01677, 28.96421], headingDeg: 40, name: { tr: 'Teleskop, Süleymaniye', en: 'Telescope, Süleymaniye' } },
    { at: [40.97911, 29.02514], headingDeg: 200, name: { tr: 'Teleskop, Moda', en: 'Telescope, Moda' } },
  ],
  setup(b) {
    b.mat('wood-painted', '#6b4428').ring(3, 0.02, (c) => c.tube([[0, 1.15, 0], [0, 0, -0.55]], 0.022));
    b.at({ y: 1.2, rx: 0.75 }, (c) => {
      c.mat('metal-painted', '#e9e6dd').at({ rx: -Math.PI / 2, z: 0.45 }, (d) => d.cylinder(0.07, 1.05, { segments: 20 }).cylinder(0.085, 0.16, { y: 0.98, segments: 20 }));
      c.mat('metal-painted', '#23282e').at({ rx: -Math.PI / 2, z: 0.62 }, (d) => d.cylinder(0.026, 0.18, { segments: 14 }));
      c.mat('brass', '#c9a14c').box(0.05, 0.09, 0.09, { y: -0.12 });
    });
  },
  host: { archetype: 'student', at: [1.2, 0, -0.5], yaw: 1.4 },
  async play(s) {
    if (!s.pay(40, 'activity:telescope')) return;
    const { keys } = s, known = (s.memory.found ??= []) as string[], phase = s.game.services.tryGet('environment')?.moonPhase ?? 0.6;
    s.pose('lean', { at: [0, 0, 0.75], hold: null });
    const look = { x: SKY[0]!.x + 9, y: SKY[0]!.y - 6 };
    let focus = 0, near: Target | null = null, holding = false;
    const sharp = (): number => Math.max(0, 1 - Math.abs(Math.sin(focus)) * 1.25);
    s.button({ tr: 'Netle', en: 'Focus' });
    s.draw((f) => paintSky(f, look, near, near && known.includes(near.id) && !holding ? 1 : sharp(), known, phase));
    let from: { x: number; y: number } | null = null;
    focus = 1.2;
    for (;;) {
      const dt = await s.frame(), p = keys.pointer;
      if (p?.down) {
        if (from) {
          look.x -= (p.x - from.x) * 0.06;
          look.y += (p.y - from.y) * 0.06;
        }
        from = { x: p.x, y: p.y };
      } else {
        from = null;
        look.x += keys.x * dt * 15;
        look.y += keys.y * dt * 15;
      }
      look.x = ((look.x + 540) % 360) - 180;
      look.y = clamp(look.y, 4, 80);
      near = null;
      let best = 5;
      for (const t of SKY) {
        const d = Math.hypot((((t.x - look.x + 540) % 360) - 180) * Math.cos((look.y * Math.PI) / 180), t.y - look.y);
        if (d < best) [near, best] = [t, d];
      }
      if (keys.down('main') && near) {
        holding = true;
        focus += dt * 1.25;
      } else if (holding) {
        holding = false;
        if (near && sharp() > 0.72) {
          s.sound('activity.ding');
          s.say(near.about, 6);
          if (!known.includes(near.id)) {
            known.push(near.id);
            s.toast(near.name);
            s.game.events.emit('activity:feat', { id: 'telescope', feat: 'found', value: known.length });
            if (known.length === SKY.length) s.earn(1500, 'activity:telescope');
          }
        } else s.toast({ tr: 'Bulanık kaldı', en: 'Still blurred' });
      }
      // The nearest unknown thing gives a direction, so nobody searches an empty sky.
      const goal = SKY.filter((t) => !known.includes(t.id)).sort((a, b) => Math.abs(a.x - look.x) - Math.abs(b.x - look.x))[0];
      const dx = goal ? ((goal.x - look.x + 540) % 360) - 180 : 0, dy = goal ? goal.y - look.y : 0, arrow = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '→' : '←') : dy > 0 ? '↑' : '↓';
      s.line(near ? { tr: known.includes(near.id) ? near.name.tr : 'Burada bir şey var, netle!', en: known.includes(near.id) ? near.name.en : 'Something is here, focus!' } : goal ? { tr: `${known.length} / ${SKY.length} bulundu   sıradaki ${arrow}`, en: `${known.length} of ${SKY.length} found   next one ${arrow}` } : { tr: 'Bütün gökyüzü tamam', en: 'You have seen it all' });
    }
  },
} satisfies ActivityDef;
