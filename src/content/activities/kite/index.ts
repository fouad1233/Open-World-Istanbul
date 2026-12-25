import type { ModelBuilderApi } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { clamp } from '@core';
import { Kite, LINE } from './flight.ts';

/** The six-cornered kite of Istanbul's hills: laths, paper in two colours, fringe and a long tail. */
export function draw(b: ModelBuilderApi): void {
  const six = Array.from({ length: 6 }, (_, i): [number, number] => [Math.sin((i / 6) * Math.PI * 2) * 0.62, Math.cos((i / 6) * Math.PI * 2) * 0.62]);
  for (const [i, [x, y]] of six.entries()) {
    const [nx, ny] = six[(i + 1) % 6]!;
    b.mat('fabric', ['#e2382f', '#f2b632', '#f7f1e6'][i % 3]!).tri([0, 0, 0.02], [nx, ny, 0], [x, y, 0]).tri([0, 0, 0.02], [x, y, 0], [nx, ny, 0]);
    b.mat('wood-painted', '#a97a48').tube([[0, 0, 0.025], [x, y, 0.01]], 0.007);
    // Paper fringe that hums in the wind.
    for (let k = 0; k < 4; k++) {
      const t = (k + 0.5) / 4, fx = x + (nx - x) * t, fy = y + (ny - y) * t;
      b.mat('fabric', '#2f7fd0').tri([fx - 0.03, fy, 0], [fx * 1.15, fy * 1.15, 0.01], [fx + 0.03, fy, 0]).tri([fx + 0.03, fy, 0], [fx * 1.15, fy * 1.15, 0.01], [fx - 0.03, fy, 0]);
    }
  }
  b.mat('fabric', '#e9e2cf').tube([[0, -0.62, 0], [0.12, -1.2, 0.05], [-0.1, -1.9, 0], [0.14, -2.6, 0.06], [-0.05, -3.4, 0]], 0.008);
  for (let i = 0; i < 9; i++) b.mat('fabric', i % 2 ? '#e2382f' : '#2f7fd0').at({ x: Math.sin(i * 1.4) * 0.09, y: -0.85 - i * 0.3, rz: i }, (c) => c.box(0.2, 0.05, 0.006));
}

export default {
  id: 'kite',
  title: { tr: 'Uçurtma', en: 'Kite flying' },
  prompt: { tr: 'Uçurtma uçur', en: 'Fly a kite' },
  hint: { tr: 'Sağa sola yönlendir, basılı tutunca ip çeker ve yükselir. Rüzgâr sertleşince ipi sal, halkalardan geç.', en: 'Steer left and right; holding pulls the line and climbs. Give line in a gust, fly through the rings.' },
  mode: 'stage',
  places: [
    { at: [41.02776, 29.06880], headingDeg: 260, name: { tr: 'Uçurtma tepesi, Çamlıca', en: 'Kite hill, Çamlıca' } },
    { at: [41.03964, 28.98730], headingDeg: 45, name: { tr: 'Uçurtma çimi, Gezi', en: 'Kite lawn, Gezi Park' } },
    { at: [40.97981, 29.02493], headingDeg: 230, name: { tr: 'Uçurtma burnu, Moda', en: 'Kite point, Moda' } },
  ],
  async play(s) {
    const { keys, rng } = s, model = s.model('kite', draw);
    // Larger than life, or nobody sees it at the end of its line.
    model.scale(1.9);
    for (;;) {
      const kite = new Kite(() => rng.next(), s.game.services.tryGet('environment')?.weather === 'lodos' ? 1.3 : 1);
      s.pose('hands-up', { hold: null });
      s.look({ from: [1.3, 1.5, 3.6], to: [0, 6, -9], fov: 62, cut: true });
      s.button({ tr: 'Çek', en: 'Pull' });
      let rings = 0, time = 0;
      s.draw((f) => {
        const { g } = f, hand = s.project([0.25, 2.0, -0.3]), at = s.project(kite.place), ring = s.project(kite.ring);
        if (ring) {
          const near = s.project([kite.ring[0] + 1.6, kite.ring[1], kite.ring[2]]), r = near ? Math.max(16, Math.abs(near.x - ring.x)) : 30;
          for (const [w, c] of [[9, 'rgb(12 18 25 / .35)'], [5, '#f3d06b']] as const) {
            g.lineWidth = w;
            g.strokeStyle = c;
            g.beginPath();
            g.arc(ring.x, ring.y, r * (1 + 0.05 * Math.sin(f.t * 5)), 0, 7);
            g.stroke();
          }
        }
        if (hand && at) {
          g.strokeStyle = kite.tension > 0.8 ? '#ff6a5c' : 'rgb(250 250 250 / .8)';
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(hand.x, hand.y);
          g.quadraticCurveTo((hand.x + at.x) / 2, (hand.y + at.y) / 2 + (1 - kite.tension) * 70, at.x, at.y);
          g.stroke();
        }
        const w = Math.min(320, f.free.w - 20);
        if (kite.gust > 0.5) f.text({ tr: 'Rüzgâr sertleşti, sal!', en: 'A gust, let go!' }, f.w / 2, f.free.y + f.free.h - 52, { size: 18, color: '#ff6a5c', weight: 750 });
        f.gauge(f.w / 2 - w / 2, f.free.y + f.free.h - 24, w, 13, kite.tension, { color: '#74b8ea', good: [0.25, 0.8], needle: true });
      });
      while (kite.state === 'up') {
        const dt = await s.frame();
        time += dt;
        if (kite.update(dt, keys.x, keys.down('main'))) {
          rings++;
          s.sound('activity.ding', { rate: 1 + Math.min(0.8, rings * 0.05) });
        }
        const [x, y, z] = kite.place;
        model.move(x, y, z);
        model.turn(-0.5, kite.angle * -0.5, clamp(-kite.turn * 0.7, -1, 1) + Math.sin(time * 5) * 0.05);
        // Kite and ring both stay in the picture.
        const [rx, ry, rz] = kite.ring;
        s.look({ from: [1.3, 1.5, 3.6], to: [(x + rx) * 0.4, 1.5 + (y + ry) * 0.42, (z + rz) / 2], fov: 66 });
        s.line({ tr: `${rings} halka   ${Math.round(y)} m`, en: `${rings} rings   ${Math.round(y)} m` });
      }
      s.button(null);
      s.toast(kite.state === 'torn' ? { tr: 'İp koptu, martılara karıştı!', en: 'The line broke; it joined the gulls!' } : { tr: 'Yere çakıldı', en: 'Down it came' });
      await s.wait(1.6);
      s.draw(null);
      const isNew = s.record(rings);
      s.game.events.emit('activity:feat', { id: 'kite', feat: 'rings', value: rings });
      if (!(await s.again({ tr: `${rings} halka, ${Math.round(time)} saniye havada, ${LINE} metre ip.${isNew ? ' Rekor!' : ''}`, en: `${rings} rings, ${Math.round(time)} seconds in the air on ${LINE} metres of line.${isNew ? ' A record!' : ''}` }, isNew))) return;
    }
  },
} satisfies ActivityDef;
