import './collectibles.css';
import type { AudioService, GameModule, Unsubscribe } from '@contracts';
import '@contracts/ext/menus.ts';
import '@contracts/ext/phone.ts';
import '@contracts/ext/seating.ts';
import type { GameContext } from '@contracts';
import { TOTAL } from './catalogue.ts';
import { Collection } from './collection.ts';
import { collectionPage, ICON, TITLE } from './page.ts';
import { Scene } from './scene.ts';

let ctx: GameContext;
let collection: Collection;
let scene: Scene;
let offs: Unsubscribe[] = [];

/** Four glass bells, one after the other, that hardly touch the ear. */
function registerChime(audio: AudioService): void {
  audio.register('collectible.chime', (c, output, { rate = 1 }) => {
    for (const [i, hz] of [1568, 2093, 2637, 3136].entries()) for (const [k, gain, seconds] of [[1, 0.12, 1.4], [2.76, 0.03, 0.4]] as const) {
      const osc = c.createOscillator(), g = c.createGain(), at = c.currentTime + i * 0.12;
      osc.frequency.value = hz * k * rate;
      g.gain.setValueAtTime(0.0005, at);
      g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, at + seconds);
      osc.connect(g).connect(output);
      osc.start(at);
      osc.stop(at + seconds + 0.05);
    }
    return { duration: 1.9, stop: () => {} };
  });
}

export default {
  init(context) {
    ctx = context;
    collection = new Collection(ctx);
    scene = new Scene(ctx, collection);
    collection.onChange = () => scene.refresh();
    ctx.services.provide('collectibles', collection);
    offs = [
      ctx.events.on('photo:taken', () => scene.picture()),
      ctx.debug.value('collectibles', 'found', () => (['bead', 'photo', 'cassette'] as const).map((k) => `${collection.found(k)}/${TOTAL[k]}`).join('  ')),
      ctx.debug.value('collectibles', 'shown', () => scene.count),
      ctx.debug.action('collectibles', 'take the nearest bead', () => {
        const p = ctx.services.get('player').position, [t] = collection.all.filter((x) => x.kind === 'bead' && !collection.has(x.id)).sort((a, b) => Math.hypot(a.position.x - p.x, a.position.z - p.z) - Math.hypot(b.position.x - p.x, b.position.z - p.z));
        if (t) collection.take(t);
      }),
    ];
  },

  start() {
    const { services } = ctx, audio = services.tryGet('audio');
    if (audio) registerChime(audio);
    collection.rebuild();
    const section = services.tryGet('save')?.section('collectibles', { save: () => collection.save(), load: (d) => collection.load(d) });
    const page = services.tryGet('menus')?.addPage({ id: 'collection', title: TITLE, order: 160, open: (host) => collectionPage(ctx, collection, host) });
    const app = services.tryGet('phone')?.addApp({ id: 'collection', title: TITLE, icon: ICON, color: '#17468c', order: 60, open: (host) => collectionPage(ctx, collection, host) });
    for (const off of [section, page, app]) if (off) offs.push(off);
  },

  update: (dt) => scene.update(dt),

  dispose() {
    scene.dispose();
    for (const off of offs) off();
    offs = [];
  },
} satisfies GameModule;
