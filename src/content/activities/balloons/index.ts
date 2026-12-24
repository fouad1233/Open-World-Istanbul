import type { ModelBuilderApi } from '@contracts';
import type { ActivityDef, ActivityModel } from '@contracts/ext/activities.ts';
import { clamp } from '@core';
import { hitBy, seats, SHOTS } from './board.ts';

const COLORS = ['#e2382f', '#f2b632', '#2f7fd0', '#37a35a', '#e76aa6'], BOARD = -5.2, PRICE = 60;

const balloon = (color: string) => (b: ModelBuilderApi): void => {
  b.mat('rubber', color).at({ y: -0.02 }, (c) => c.lathe([[0.004, 0], [0.018, 0.004], [0.012, 0.018], [0.05, 0.06], [0.098, 0.135], [0.108, 0.195], [0.09, 0.255], [0.05, 0.292], [0.001, 0.305]], { segments: 16 }));
};

/** The board of the balloon man: planks on two posts, bunting, cork gun table in front. */
export function stand(b: ModelBuilderApi): void {
  b.mat('wood-painted', '#8a5b34').mirrorX((c) => c.box(0.09, 2.45, 0.09, { x: 1.32, z: BOARD - 0.12 }));
  for (let i = 0; i < 7; i++) b.mat('wood-painted', i % 2 ? '#2d6b8f' : '#e9e2cf').box(2.6, 0.24, 0.03, { y: 0.62 + i * 0.245, z: BOARD - 0.08 });
  b.mat('fabric', '#c8202c');
  for (let i = 0; i < 9; i++) b.tint(COLORS[i % 5]!).at({ x: -1.2 + i * 0.3, y: 2.42 - Math.sin((i / 8) * Math.PI) * 0.1, z: BOARD - 0.02 }, (c) => c.tri([-0.1, 0, 0], [0, -0.2, 0], [0.1, 0, 0]).tri([0.1, 0, 0], [0, -0.2, 0], [-0.1, 0, 0]));
  b.mat('wood-painted', '#6b4428').box(1.5, 0.05, 0.45, { y: 0.82, z: -0.75 });
  b.collideBox(1.5, 0.87, 0.45, { z: -0.75 }).collideBox(2.8, 2.5, 0.25, { z: BOARD - 0.1 });
  b.mirrorX((c) => c.mat('metal-painted', '#4a5058').box(0.04, 0.82, 0.4, { x: 0.68, z: -0.75 }));
  b.mat('wood-painted', '#7a4a26').at({ x: 0.4, y: 0.88, z: -0.75, ry: 1.3 }, (c) => c.box(0.05, 0.05, 0.36).mat('metal-painted', '#30353b').box(0.025, 0.025, 0.55, { y: 0.03, z: -0.4 }));
  b.mat('plastic', '#d8452e').box(0.24, 0.13, 0.17, { x: -0.45, y: 0.87, z: -0.75, bevel: 0.01 });
}

export default {
  id: 'balloons',
  title: { tr: 'Balon vur', en: 'Balloon shooting' },
  prompt: { tr: `Balonlara ateş et (${PRICE} ₺)`, en: `Shoot the balloons (₺${PRICE})` },
  hint: { tr: 'Nişan al, elin titrer; nefesini tutup bas. Sekiz balon ayıcığı götürür.', en: 'Aim; your hand trembles, so wait for the moment and press. Eight balloons win the bear.' },
  mode: 'stage',
  places: [
    { at: [41.02055, 29.00756], headingDeg: 290, name: { tr: 'Balon atışı, Salacak', en: 'Balloon stand, Salacak' } },
    { at: [41.04715, 29.02427], headingDeg: 195, name: { tr: 'Balon atışı, Ortaköy', en: 'Balloon stand, Ortaköy' } },
    { at: [40.96470, 29.06384], headingDeg: 170, name: { tr: 'Balon atışı, Caddebostan', en: 'Balloon stand, Caddebostan' } },
  ],
  setup: stand,
  host: { archetype: 'fisherman', at: [1.75, 0, -1.4], yaw: 1.2 },
  async play(s) {
    const { keys, rng } = s;
    s.pose('aim', { at: [0, 0, 0.1], hold: 'rifle' });
    s.look({ from: [0.8, 1.85, 1.75], to: [0.12, 1.42, BOARD], fov: 36, cut: true });
    for (;;) {
      if (!s.pay(PRICE, 'activity:balloons')) return;
      const targets = seats().map((at, i) => ({ at, up: true, model: s.model(`balloon-${i % 5}`, balloon(COLORS[i % 5]!), [at.x, at.y - 0.15, BOARD]) as ActivityModel }));
      const aim = { x: 0, y: 1.4 }, sight = { x: 0, y: 1.4 }, puffs: Array<{ x: number; y: number; t: number; color: string }> = [];
      let popped = 0, left = SHOTS, kick = 0;
      s.button({ tr: 'Ateş', en: 'Fire' });
      s.draw((f) => {
        const p = s.project([sight.x, sight.y, BOARD]), { g } = f;
        for (const q of puffs) {
          const at = s.project([q.x, q.y, BOARD]), age = f.t - q.t;
          if (!at || age > 0.4) continue;
          g.strokeStyle = q.color;
          g.lineWidth = 4 * (1 - age / 0.4);
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * 7, r = 14 + age * 150;
            g.beginPath();
            g.moveTo(at.x + Math.cos(a) * r * 0.6, at.y + Math.sin(a) * r * 0.6);
            g.lineTo(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r);
            g.stroke();
          }
        }
        for (let i = 0; i < SHOTS; i++) f.plate(f.w / 2 - SHOTS * 8 + i * 16, f.free.y + 6, 7, 20, i < left ? '#f3d06b' : 'rgb(12 18 25 / .5)', 3);
        if (!p) return;
        const y = p.y - kick * 40;
        for (const [color, wide] of [['rgb(12 18 25 / .8)', 6], ['#f7f1e6', 2.5]] as const) {
          g.strokeStyle = color;
          g.lineWidth = wide;
          g.beginPath();
          g.arc(p.x, y, 17, 0, 7);
          g.moveTo(p.x - 27, y);
          g.lineTo(p.x - 8, y);
          g.moveTo(p.x + 8, y);
          g.lineTo(p.x + 27, y);
          g.moveTo(p.x, y + 8);
          g.lineTo(p.x, y + 27);
          g.stroke();
        }
      });
      let time = 0, ready = 0;
      while (left && targets.some((t) => t.up)) {
        const dt = await s.frame();
        time += dt;
        ready -= dt;
        kick = Math.max(0, kick - dt * 4);
        const p = keys.pointer;
        aim.x = clamp(aim.x + keys.x * dt * 1.1 + keys.look.x * 1.6, -1.4, 1.4);
        aim.y = clamp(aim.y + keys.y * dt * 1.1 + keys.look.y * 1.6, 0.5, 2.4);
        sight.x = aim.x + Math.sin(time * 1.7) * 0.075 + Math.sin(time * 4.3) * 0.02;
        sight.y = aim.y + Math.cos(time * 1.25) * 0.06 + Math.sin(time * 5.1) * 0.016;
        s.line({ tr: `Vurulan ${popped}`, en: `Hit ${popped}` });
        // The first touch of a finger takes aim, the button fires.
        if (!keys.hit('main') || p?.hit || ready > 0) continue;
        left--;
        ready = 0.45;
        kick = 1;
        s.sound('weapon.empty', { rate: 0.8 });
        const i = hitBy(targets, sight);
        if (i < 0) {
          s.sound('impact.wood', { volume: 0.6 });
          continue;
        }
        const t = targets[i]!;
        t.up = false;
        t.model.show(false);
        puffs.push({ x: t.at.x, y: t.at.y, t: time, color: COLORS[i % 5]! });
        popped++;
        s.sound('activity.pop', { rate: rng.range(0.9, 1.15) });
      }
      for (const t of targets) t.model.remove();
      s.button(null);
      s.draw(null);
      const isNew = s.record(popped), prize = popped >= 8 ? 250 : popped >= 5 ? 80 : 0;
      s.earn(prize, 'activity:balloons');
      s.game.events.emit('activity:feat', { id: 'balloons', feat: 'popped', value: popped });
      const text = popped >= 8 ? { tr: `${popped} balon! Ayıcığı kaptın, balıkçı onu 250 ₺’ye geri aldı.`, en: `${popped} balloons! You won the bear, and the man bought it back for ₺250.` } : { tr: `${popped} balon.${prize ? ` Teselli: ${prize} ₺.` : ' Tüfeğin gözü kaymış, ondan.'}`, en: `${popped} balloons.${prize ? ` A consolation of ₺${prize}.` : ' The sight must be crooked.'}` };
      if (!(await s.again(text, isNew))) return;
    }
  },
} satisfies ActivityDef;
