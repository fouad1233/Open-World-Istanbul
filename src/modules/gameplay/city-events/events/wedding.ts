/** Wedding convoy: flags, horns, the bride's car in front. */
import '@contracts/ext/drivers.ts';
import { placeMusic } from '@kit/music/index.ts';
import { flag } from '../props.ts';
import { fair, hours, type CityEvent } from '../types.ts';

const CARS = ['egeli-sedan', 'atmaca-sedan', 'haci-124', 'atmaca-wagon'] as const;

export default {
  id: 'wedding',
  title: { tr: 'Düğün konvoyu', en: 'Wedding convoy' },
  weight: 1.2, cooldown: 900, seconds: 70, site: 'road', distance: [50, 130],
  chance: (s) => (fair(s) && hours(s, 11, 22) ? (s.day % 7 >= 5 ? 2 : 0.5) : 0),
  play(stage) {
    const drivers = stage.ctx.services.tryGet('drivers');
    void (async () => {
      let ahead = null;
      for (const [i, id] of CARS.entries()) {
        const car = await stage.car(id, 0, -i * 7.5, { color: i ? undefined : '#f4f4f2', mode: 'kinematic' });
        if (!car) continue;
        for (const x of [-0.65, 0.65]) {
          const f = stage.thing('car-flag', flag, x, -i * 7.5);
          if (f) {
            f.root.position.set(x, 0.9, 0.9);
            f.root.rotation.y = -Math.PI / 2;
            car.model.root.add(f.root);
          }
        }
        const driver = drivers?.drive(car, ahead ? { follow: ahead, style: 'calm' } : { style: 'calm', topSpeed: 8 });
        if (driver) stage.undo(() => driver.release());
        ahead = car;
        stage.every(2.4, () => {
          if (stage.rng.chance(0.55)) stage.ctx.services.tryGet('audio')?.play(`horn.${car.def.sound.horn === 'none' ? 'car' : car.def.sound.horn}`, { position: car.position, loop: true }).stop(stage.rng.range(0.15, 0.6));
        }, 0.5 + i * 0.4);
      }
    })();
    // The band stands on the pavement with those who did not fit into the cars.
    const audio = stage.ctx.services.tryGet('audio');
    if (audio) stage.sound(placeMusic(audio, 'wedding'), { loop: true, volume: 0.5, ref: 18 });
  },
} satisfies CityEvent;
