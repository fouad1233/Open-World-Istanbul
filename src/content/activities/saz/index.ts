import type { LocalText } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { drawProp } from '@kit/props/index.ts';
import { score, TUNES } from './tunes.ts';

const CHEERS: readonly LocalText[] = [{ tr: 'Eline sağlık!', en: 'Bless your hands!' }, { tr: 'Ah be, nereye götürdün beni!', en: 'Oh, where have you taken me!' }, { tr: 'Tele değil, yüreğe vuruyor bu!', en: 'He plays the heart, not the strings!' }];

export default {
  id: 'saz',
  title: { tr: 'Sokak müzisyeni', en: 'Street musician' },
  prompt: { tr: 'Sazı eline al', en: 'Pick up the saz' },
  hint: { tr: 'Oklar halkaya gelince aynı yöne bas. Temiz çalarsan millet durur, kutu dolar.', en: 'Press the direction when its arrow reaches the ring. Play well and people stop, and the case fills.' },
  mode: 'stage',
  places: [
    { at: [41.02852, 28.97407], headingDeg: 120, name: { tr: 'Saz köşesi, Tünel', en: 'Saz corner, Tünel' } },
    { at: [41.04735, 29.02640], headingDeg: 280, name: { tr: 'Saz köşesi, Ortaköy', en: 'Saz corner, Ortaköy' } },
    { at: [40.98737, 29.02554], headingDeg: 300, name: { tr: 'Saz köşesi, Kadıköy', en: 'Saz corner, Kadıköy' } },
  ],
  setup(b) {
    drawProp(b, 'tea-stool', {});
    // Open instrument case for the coins.
    b.at({ x: 0.1, z: -1, ry: 0.2 }, (c) => {
      c.mat('leather', '#241a16').box(1.05, 0.08, 0.34, { bevel: 0.02 });
      c.mat('fabric', '#8a1f2a').box(0.97, 0.01, 0.27, { y: 0.081 });
      c.at({ y: 0.08, z: 0.17, rx: 1.9 }, (d) => d.mat('leather', '#241a16').box(1.05, 0.04, 0.34, { z: -0.17 }));
      for (let i = 0; i < 16; i++) c.mat(i % 3 ? 'brass' : 'steel').cylinder(0.013, 0.003, { x: b.random(-0.42, 0.42), y: 0.091, z: b.random(-0.1, 0.1), segments: 10 });
      c.mat('paper', '#7fae8b').at({ x: 0.2, y: 0.092, ry: 0.6 }, (d) => d.box(0.14, 0.002, 0.07));
    });
  },
  async play(s) {
    const { rng } = s;
    s.pose('play-saz', { at: [0, -0.07, 0], hold: 'saz' });
    s.look({ from: [1.5, 1.35, -3.3], to: [-0.45, 0.95, 0], fov: 44, cut: true });
    for (;;) {
      const n = await s.ask({ text: { tr: 'Ne çalalım?', en: 'What shall we play?' }, options: TUNES.map(({ name }) => ({ text: name })) }), tune = TUNES[n];
      if (!tune) return;
      const crowd = ['tourist', 'student', 'local-woman', 'elder-man'];
      let hits = 0, streak = 0, listeners = 0;
      s.pose('play-saz', { at: [0, -0.07, 0], hold: 'saz' });
      const result = await s.rhythm(score(tune), {
        onHit(_, quality) {
          streak = quality ? streak + 1 : 0;
          hits += Number(quality > 0);
          // Every fifteen good notes somebody stops.
          if (hits >= (listeners + 1) * 15 && listeners < crowd.length) {
            s.person(crowd[listeners]!, [-1.9 + listeners * 0.95, 0, -2.5 - (listeners % 2) * 0.4], Math.PI + (1.4 - listeners) * 0.3, listeners % 2 ? 'clap' : 'listen');
            listeners++;
          }
          if (streak > 0 && streak % 20 === 0) s.say(rng.pick(CHEERS), 2.5);
        },
      });
      const share = result.hits / Math.max(1, result.total), money = Math.round(share * share * (60 + n * 70) + listeners * 12), key = `best-${tune.id}`, isNew = result.score > Number(s.memory[key] ?? 0);
      if (isNew) s.memory[key] = result.score;
      s.earn(money, 'activity:saz');
      s.game.events.emit('activity:feat', { id: 'saz', feat: 'played', value: share });
      if (!(await s.again({ tr: `%${Math.round(share * 100)} isabet, en uzun ${result.best}. Kutuda ${money} ₺.${isNew ? ' Rekor!' : ''}`, en: `${Math.round(share * 100)}% hit, longest run ${result.best}. ₺${money} in the case.${isNew ? ' A record!' : ''}` }, share > 0.8))) return;
    }
  },
} satisfies ActivityDef;
