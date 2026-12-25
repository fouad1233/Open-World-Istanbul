/** Two drivers, one parking space. */
import { hours, type CityEvent } from '../types.ts';

const LINES = [
  { tr: 'Abi ben yarım saattir bekliyorum!', en: 'I have been waiting for half an hour, mate!' },
  { tr: 'Sinyal verdim kardeşim, görmedin mi?', en: 'I had my indicator on, did you not see?' },
  { tr: 'Burası benim dükkânın önü!', en: 'This is the front of my shop!' },
  { tr: 'Çek arabanı, uzatma.', en: 'Move your car and drop it.' },
  { tr: 'Yahu ayıp oluyor ama.', en: 'Now this really is not nice.' },
];

export default {
  id: 'parking-quarrel',
  title: { tr: 'Park kavgası', en: 'Parking quarrel' },
  weight: 1, cooldown: 600, seconds: 60, site: 'walk', distance: [35, 80],
  chance: (s) => (hours(s, 8, 23) ? 1 : 0),
  play(stage) {
    void stage.car('haci-124', -3.2, 1.6, { turn: -Math.PI / 2 + 0.35 });
    void stage.car('egeli-sedan', 3.2, 1.6, { turn: Math.PI / 2 - 0.3 });
    const a = stage.person('local-man', -0.55, 0, { turn: 1.4, anim: 'talk' }), b = stage.person('shopkeeper', 0.55, 0, { turn: -1.4, anim: 'talk' });
    stage.person('elder-man', 0.4, -1.8, { anim: 'listen' });
    stage.crowd(3, 3.2, ['local-woman', 'waiter', 'child'], ['listen'], Math.PI * 0.7);
    let line = 0;
    stage.every(4, () => {
      (line % 2 ? b : a)?.say(LINES[line % LINES.length]!, 3.5);
      if (++line % 3 === 0) stage.sound('horn.car', { right: -3, forward: 1.6, loop: true })?.stop(0.5);
    }, 1);
  },
} satisfies CityEvent;
