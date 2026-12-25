import type { LocalText, ModelBuilderApi } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';

const HOOP = -4.4, RIM = 3.05, THROWS = 10;

function drawHoop(b: ModelBuilderApi): void {
  b.mat('metal-painted', '#39424c').tube([[0, 0, -1.3], [0, 2.7, -1.3], [0, 3.3, -0.55]], 0.07, { elbow: 0.3 });
  b.mat('metal-painted', '#39424c').cylinder(0.3, 0.03, { z: -1.3 });
  b.collideBox(0.2, 3, 0.2, { z: -1.3 });
  b.mat('plastic', '#f3f1ea').box(1.8, 1.05, 0.04, { y: 2.9, z: -0.42 });
  b.mat('plastic', '#d8452e');
  for (const [w, h, x, y] of [[1.8, 0.05, 0, 2.9], [1.8, 0.05, 0, 3.9], [0.05, 1.05, -0.875, 2.9], [0.05, 1.05, 0.875, 2.9], [0.6, 0.04, 0, 3.12], [0.6, 0.04, 0, 3.54], [0.04, 0.46, -0.3, 3.12], [0.04, 0.46, 0.3, 3.12]] as const) b.box(w, h, 0.012, { x, y, z: -0.392 });
  b.mat('metal-painted', '#e2582c').at({ y: RIM }, (c) => c.torus(0.23, 0.011, { segments: 24 }));
  b.box(0.14, 0.05, 0.18, { y: RIM - 0.04, z: -0.31 });
  b.mat('fabric', '#f0eee6');
  for (let i = 0; i < 12; i++) for (const side of [1, -1]) {
    const a = (i / 12) * Math.PI * 2, e = a + side * 0.5, m = a + side * 1.05;
    b.tube([[Math.cos(a) * 0.23, RIM, Math.sin(a) * 0.23], [Math.cos(e) * 0.17, RIM - 0.2, Math.sin(e) * 0.17], [Math.cos(m) * 0.12, RIM - 0.42, Math.sin(m) * 0.12]], 0.005, { segments: 3 });
  }
}

export function drawBasketball(b: ModelBuilderApi): void {
  b.mat('rubber', '#cf6a2b').sphere(0.12, { segments: 20 });
  b.mat('rubber', '#2a1a12').at({ y: 0.12 }, (c) => {
    c.torus(0.12, 0.0035, { segments: 24 });
    for (const ry of [0, Math.PI / 2]) c.at({ rz: Math.PI / 2, ry }, (d) => d.torus(0.12, 0.0035, { segments: 24 }));
  });
}

const WORDS: readonly LocalText[] = [{ tr: 'Şak! Sadece file!', en: 'Swish! Nothing but net!' }, { tr: 'Bilekten!', en: 'All in the wrist!' }, { tr: 'Tabela yardım etti', en: 'With a little help from the board' }];

export default {
  id: 'basketball',
  title: { tr: 'Serbest atış', en: 'Free throws' },
  prompt: { tr: 'Potaya at', en: 'Shoot some hoops' },
  hint: { tr: 'Önce yön, sonra kuvvet: iğne yeşildeyken bas. On atış.', en: 'First direction, then strength: press while the needle is in the green. Ten throws.' },
  mode: 'stage',
  places: [
    { at: [41.04293, 28.99311], headingDeg: 150, name: { tr: 'Basket potası, Maçka', en: 'Basketball hoop, Maçka' } },
    { at: [40.98285, 29.02318], headingDeg: 315, name: { tr: 'Basket potası, Moda', en: 'Basketball hoop, Moda' } },
    { at: [41.02759, 29.01487], headingDeg: 180, name: { tr: 'Basket potası, Üsküdar', en: 'Basketball hoop, Üsküdar' } },
  ],
  setup(b) {
    b.at({ z: HOOP }, drawHoop);
  },
  async play(s) {
    const { keys, rng } = s, ball = s.model('ball', drawBasketball, [0.2, 1.1, -0.35]);
    s.look({ from: [0.75, 2.1, 2.1], to: [0, 2.35, HOOP], fov: 56, cut: true });
    for (;;) {
      let made = 0, streak = 0, best = 0;
      for (let shot = 0; shot < THROWS; shot++) {
        s.pose('idle');
        ball.move(0.2, 1.1, -0.35);
        s.line({ tr: `Atış ${shot + 1} / ${THROWS}   İsabet ${made}`, en: `Throw ${shot + 1} of ${THROWS}   In ${made}` });
        const speed = 0.85 + shot * 0.07, miss = [0, 0];
        for (const [step, label] of ([[0, { tr: 'Yön', en: 'Direction' }], [1, { tr: 'Kuvvet', en: 'Strength' }]] as const)) {
          // The green moves about, so that counting does not help.
          const middle = rng.range(0.35, 0.65), half = Math.max(0.055, 0.1 - shot * 0.004);
          let t = rng.next() * 2, at = 0;
          s.button({ tr: 'Şimdi', en: 'Now' });
          s.draw((f) => {
            const w = Math.min(380, f.free.w - 20), y = f.free.y + f.free.h - 26;
            f.text(label, f.w / 2, y - 26, { size: 18, weight: 700 });
            f.gauge(f.w / 2 - w / 2, y, w, 16, at, { good: [middle - half, middle + half], needle: true });
          });
          do {
            t += (await s.frame()) * speed;
            at = 0.5 - 0.5 * Math.cos(t * Math.PI);
          } while (!keys.hit('main'));
          miss[step] = Math.abs(at - middle) <= half ? 0 : at - middle;
          s.sound('ui.click', { bus: 'ui' });
        }
        s.button(null);
        s.draw(null);
        s.pose('throw');
        const [side, strength] = miss as [number, number], inside = side === 0 && strength === 0, lucky = !inside && Math.abs(side) < 0.16 && Math.abs(strength) < 0.16 && rng.chance(0.35);
        const end = { x: side * 1.6, z: HOOP - strength * 1.9 }, goes = inside || lucky;
        const aim = goes ? { x: 0, z: HOOP } : end;
        for (let t = 0; t < 1; t += (await s.frame()) / 0.95) {
          ball.move(0.2 + (aim.x - 0.2) * t, 1.7 + (RIM - 1.7) * t + Math.sin(Math.PI * t) * 1.35, -0.35 + (aim.z + 0.35) * t);
          ball.turn(t * 9, 0, 0);
        }
        if (goes) {
          made++;
          best = Math.max(best, ++streak);
          s.sound(lucky ? 'activity.rim' : 'activity.swish');
          s.toast(lucky ? WORDS[2]! : streak > 2 ? { tr: `${streak} oldu, durma!`, en: `${streak} in a row, don’t stop!` } : WORDS[rng.int(0, 1)]!);
        } else {
          streak = 0;
          s.sound('activity.rim');
          s.toast(strength < 0 ? { tr: 'Kısa kaldı', en: 'Too short' } : strength > 0 ? { tr: 'Fazla asıldın', en: 'Too long' } : { tr: 'Çemberden döndü', en: 'Off the rim' });
        }
        const out = goes ? { x: 0, z: 0 } : { x: Math.sign(side || 0.5) * 1.6, z: 1.7 };
        let bounced = false;
        for (let t = 0; t < 1.25; t += await s.frame()) {
          const y = RIM - 0.2 - 4.9 * t * t, floor = Math.sqrt((RIM - 0.2) / 4.9);
          if (y < 0 && !bounced) (bounced = true), s.sound('activity.ball');
          ball.move(aim.x + out.x * t, y > 0 ? y : Math.max(0, 1.3 * Math.sin(((t - floor) / 0.75) * Math.PI)), aim.z + out.z * t);
        }
      }
      const isNew = s.record(made);
      s.game.events.emit('activity:feat', { id: 'basketball', feat: 'made', value: made });
      if (!(await s.again({ tr: `Onda ${made}, en uzun seri ${best}.${isNew ? ' Yeni rekor!' : ''}`, en: `${made} out of ten, best run ${best}.${isNew ? ' A new record!' : ''}` }, made > 6))) return;
    }
  },
} satisfies ActivityDef;
