import type { LocalText } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { score } from './tune.ts';

const LINE = ['local-woman', 'waiter', 'student', 'elder-man', 'local-man', 'elder-woman'], SHOUTS: readonly LocalText[] = [
  { tr: 'Hop hop hop!', en: 'Hop hop hop!' }, { tr: 'Omuzlar omuzlar!', en: 'Shoulders, shoulders!' }, { tr: 'Halay başı coştu!', en: 'The leader is on fire!' }, { tr: 'Damadı da çekin!', en: 'Get the groom in here!' },
];

/** Lights on wires, a table with cake, red ribbon: a wedding in the street. */
export default {
  id: 'halay',
  title: { tr: 'Düğünde halay', en: 'Halay at a wedding' },
  prompt: { tr: 'Halaya gir', en: 'Join the dance' },
  hint: { tr: 'Serçe parmağını ver, okların yönüne tam vuruşta bas. Zurna gittikçe hızlanır.', en: 'Offer your little finger and step on the beat in the direction of the arrows. The pipe gets faster and faster.' },
  mode: 'stage',
  hours: [16, 2],
  places: [
    { at: [41.02898, 28.95052], headingDeg: 300, name: { tr: 'Sokak düğünü, Balat', en: 'Street wedding, Balat' } },
    { at: [41.03479, 29.03058], headingDeg: 200, name: { tr: 'Sokak düğünü, Kuzguncuk', en: 'Street wedding, Kuzguncuk' } },
    { at: [41.01773, 28.97291], headingDeg: 20, name: { tr: 'Meydan düğünü, Eminönü', en: 'Wedding on the square, Eminönü' } },
  ],
  setup(b) {
    b.mat('wood-dark');
    for (const x of [-3.6, 3.6]) for (const z of [-0.9, 3.4]) b.cylinder(0.045, 3.1, { x, z });
    const bulbs = ['#ffd27a', '#ff6a5c', '#7bd389', '#74b8ea'];
    for (const [a, c] of [[[-3.6, 3.05, -0.9], [3.6, 3.05, -0.9]], [[-3.6, 3.05, 3.4], [3.6, 3.05, 3.4]], [[-3.6, 3.05, -0.9], [3.6, 3.05, 3.4]], [[3.6, 3.05, -0.9], [-3.6, 3.05, 3.4]]] as const) {
      b.mat('rubber', '#1b1d20').cable(a, c, 0.35, 0.008, 12);
      for (let i = 1; i < 14; i++) {
        const t = i / 14;
        b.mat('lamp', bulbs[i % 4]!).sphere(0.045, { x: a[0] + (c[0] - a[0]) * t, y: 2.93 - 0.35 * 4 * t * (1 - t), z: a[2] + (c[2] - a[2]) * t, segments: 8 });
      }
    }
    b.light([0, 2.7, 1], { color: '#ffce8a', intensity: 14, range: 11 });
    b.at(2.6, 0, 2.6, (c) => {
      c.collideCylinder(0.55, 0.9);
      c.mat('fabric', '#f7f3ea').cylinder(0.55, 0.76, { segments: 24 });
      for (const [r, y] of [[0.3, 0.76], [0.21, 0.9], [0.13, 1.02]] as const) c.mat('plastic', '#fffaf2').cylinder(r, 0.13, { y, segments: 24 }).mat('plastic', '#ec6aa8').at({ y: y + 0.12 }, (d) => d.torus(r, 0.014, { segments: 24 }));
    });
  },
  host: { archetype: 'musician', at: [-2.9, 0, 0.4], yaw: -1.9, animation: 'play-saz' },
  async play(s) {
    // Shoulder to shoulder in a slight bow; the player leads at the right end.
    for (const [i, who] of LINE.entries()) s.person(who, [-0.62 * (i + 1), 0, 0.05 * (i + 1) ** 1.5], 0.09 * i, 'halay');
    for (;;) {
      s.pose('halay', { hold: null });
      s.look({ from: [1.2, 1.75, -4.6], to: [-0.5, 1.1, 0], fov: 52, cut: true });
      let streak = 0;
      const { hits, total, best, score: points } = await s.rhythm(score(), {
        onHit(_, quality) {
          streak = quality ? streak + 1 : 0;
          if (streak > 0 && streak % 16 === 0) s.say(s.rng.pick(SHOUTS), 2);
        },
      }), share = hits / Math.max(1, total);
      s.pose('clap');
      const isNew = s.record(points), pinned = share > 0.85 ? 500 : share > 0.6 ? 150 : 0, player = s.game.services.get('player');
      player.stamina = Math.max(0.1, player.stamina - 0.3);
      s.earn(pinned, 'activity:halay');
      s.game.events.emit('activity:feat', { id: 'halay', feat: 'danced', value: share });
      if (!(await s.again(share > 0.6 ? { tr: `Halay başı sensin! %${Math.round(share * 100)}, en uzun ${best}.${pinned ? ` Alnına ${pinned} ₺ yapıştırdılar.` : ''}${isNew ? ' Rekor!' : ''}`, en: `You lead the line! ${Math.round(share * 100)}%, longest run ${best}.${pinned ? ` They stuck ₺${pinned} on your forehead.` : ''}${isNew ? ' A record!' : ''}` } : { tr: `Üç kişinin ayağına bastın (%${Math.round(share * 100)}). Olsun, düğün bu.`, en: `You stepped on three people’s feet (${Math.round(share * 100)}%). Never mind, it’s a wedding.` }, isNew))) return;
    }
  },
} satisfies ActivityDef;
