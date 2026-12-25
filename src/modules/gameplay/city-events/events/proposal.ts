/** A proposal on the Salacak shore, with the Maiden's Tower behind. */
import { proposal } from '../props.ts';
import { fair, hours, type CityEvent } from '../types.ts';

export default {
  id: 'proposal',
  title: { tr: "Kız Kulesi'ne karşı evlilik teklifi", en: "Proposal before the Maiden's Tower" },
  weight: 2, cooldown: 1800, seconds: 90, site: [41.0214, 29.0083], facing: [41.0211, 29.0041], distance: [30, 180],
  chance: (s) => (fair(s) && hours(s, 17, 22) ? 2 : 0),
  play(stage) {
    stage.thing('proposal', proposal, 0, 0);
    const groom = stage.person('local-man', -0.45, 0, { turn: 1.57, anim: 'crouch', hold: 'gift-box' });
    const bride = stage.person('local-woman', 0.45, 0, { turn: -1.57, anim: 'listen', hold: 'bouquet' });
    stage.light(0, 0, 1, '#ffb060', 5, 5);
    stage.after(5, () => groom?.say({ tr: 'Benimle evlenir misin?', en: 'Will you marry me?' }, 4));
    stage.after(11, () => {
      bride?.say({ tr: 'Evet! Evet tabii ki!', en: 'Yes! Of course, yes!' }, 4);
      bride?.command({ type: 'animate', animation: 'clap', seconds: 600 });
      groom?.command({ type: 'animate', animation: 'dance', seconds: 600 });
      stage.crowd(8, 3.6, ['local-man', 'local-woman', 'tourist', 'student', 'simit-seller'], ['clap', 'selfie', 'clap'], Math.PI);
      stage.sound('ambience.cheer');
      stage.every(1.5, () => stage.burst('confetti', stage.rng.range(-1, 1), 0, 2.6), 0.1);
    });
  },
} satisfies CityEvent;
