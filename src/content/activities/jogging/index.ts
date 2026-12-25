import type { LatLon, LocalText } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { Run } from './run.ts';

/** Turning points along the water, one round each. */
const ROUTES: ReadonlyArray<{ name: LocalText; at: readonly LatLon[] }> = [
  { name: { tr: 'Salacak sahili', en: 'Salacak shore' }, at: [[41.01974, 29.00796], [41.02290, 29.01080], [41.01700, 29.00930]] },
  { name: { tr: 'Moda sahili', en: 'Moda shore' }, at: [[40.97960, 29.02500], [40.97740, 29.02900], [40.98010, 29.02320]] },
  { name: { tr: 'Bebek - Rumelihisarı', en: 'Bebek to Rumeli Fortress' }, at: [[41.07660, 29.04360], [41.08210, 29.05420], [41.07660, 29.04360]] },
  { name: { tr: 'Gezi Parkı turu', en: 'Round Gezi Park' }, at: [[41.03905, 28.98720], [41.03800, 28.98640], [41.03905, 28.98720]] },
];
const KM: readonly LocalText[] = [{ tr: 'Nefes güzel, omuzlar gevşek!', en: 'Good breathing, loosen your shoulders!' }, { tr: 'Bir simidi yaktın, devam!', en: 'That was one simit. Keep going!' }, { tr: 'Martı bile senden yavaş.', en: 'Even the gulls are slower.' }];

export default {
  id: 'jogging',
  title: { tr: 'Sahil koşusu', en: 'Jogging' },
  prompt: { tr: 'Koşuya başla', en: 'Start a run' },
  hint: { tr: 'İstediğin yere koş; saat mesafeyi, tempoyu ve yaktığın simidi sayar.', en: 'Run wherever you like; the watch counts distance, pace and the simits you burn.' },
  mode: 'free',
  places: [
    { at: [41.01990, 29.00800], headingDeg: 20, name: { tr: 'Koşu başlangıcı, Salacak', en: 'Running start, Salacak' } },
    { at: [40.98000, 29.02460], headingDeg: 150, name: { tr: 'Koşu başlangıcı, Moda', en: 'Running start, Moda' } },
    { at: [41.07650, 29.04340], headingDeg: 40, name: { tr: 'Koşu başlangıcı, Bebek', en: 'Running start, Bebek' } },
    { at: [41.03880, 28.98700], headingDeg: 200, name: { tr: 'Koşu başlangıcı, Gezi', en: 'Running start, Gezi Park' } },
  ],
  host: { archetype: 'jogger', at: [1.3, 0, -0.8], yaw: 1.8 },
  async play(s) {
    const { services } = s.game, player = services.get('player'), world = services.tryGet('world'), map = services.tryGet('map'), run = new Run();
    const near = ROUTES.map((r) => ({ r, d: world ? Math.hypot(world.toLocal(r.at[0]!).x - s.place.x, world.toLocal(r.at[0]!).z - s.place.z) : 0 })).sort((a, b) => a.d - b.d)[0]!.r;
    let leg = 1, praised = 0, still = 0;
    const show = (): void => map?.setWaypoint(world && leg < near.at.length ? world.toLocal(near.at[leg]!) : null);
    show();
    s.own(() => map?.setWaypoint(null));
    s.toast({ tr: `${near.name.tr}: haritadaki işarete koş, dön gel.`, en: `${near.name.en}: run to the mark on the map and back.` });
    let last = { x: player.position.x, z: player.position.z };
    for (;;) {
      const dt = await s.frame(), { x, z } = player.position;
      run.step(Math.hypot(x - last.x, z - last.z), dt, player.mode === 'foot');
      last = { x, z };
      s.line({ tr: `${(run.metres / 1000).toFixed(2)} km   ${run.pace} dk/km   ${Math.round(run.calories)} kcal`, en: `${(run.metres / 1000).toFixed(2)} km   ${run.pace} min/km   ${Math.round(run.calories)} kcal` });
      if (Math.floor(run.metres / 500) > praised) {
        praised++;
        s.sound('activity.ding');
        s.say(KM[praised % KM.length]!);
        s.memory.metres = Number(s.memory.metres ?? 0) + 500;
        s.record(Math.round(run.metres));
      }
      still = run.moving ? 0 : still + dt;
      const goal = world && leg < near.at.length ? world.toLocal(near.at[leg]!) : null;
      if (goal && Math.hypot(goal.x - x, goal.z - z) < 14) {
        leg++;
        show();
        s.sound('activity.ding', { rate: 1.3 });
        if (leg === near.at.length) {
          // Fitness pays in health, not in money.
          player.heal(50);
          s.game.events.emit('activity:feat', { id: 'jogging', feat: 'round', value: run.metres });
          s.toast({ tr: `Tur tamam: ${(run.metres / 1000).toFixed(2)} km, ${run.simits} simit yaktın. Ayran hak ettin.`, en: `Round finished: ${(run.metres / 1000).toFixed(2)} km, ${run.simits} simits burnt. You earned an ayran.` }, 'check');
          return;
        }
      }
      if (still > 45 || player.mode === 'vehicle') {
        s.toast(player.mode === 'vehicle' ? { tr: 'Araçla koşu olmaz, saat durdu.', en: 'That is not running. The watch has stopped.' } : { tr: 'Soğudun, saat durdu.', en: 'You have cooled down. The watch has stopped.' });
        return;
      }
    }
  },
} satisfies ActivityDef;
