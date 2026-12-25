/** The classic car club takes its darlings out on a Sunday. */
import '@contracts/ext/drivers.ts';
import { fair, hours, type CityEvent } from '../types.ts';

const PARADE = [['haci-124', '#c8382c'], ['merkur-s', '#e9e0c8'], ['haci-124', '#2e6e8e'], ['muscle-69', '#e0a020'], ['haci-124', '#3f7d46']] as const;

export default {
  id: 'old-cars',
  title: { tr: 'Klasik araba geçidi', en: 'Parade of old cars' },
  weight: 0.7, cooldown: 1200, seconds: 90, site: 'road', distance: [50, 130],
  chance: (s) => (fair(s) && s.day % 7 === 6 && hours(s, 11, 18) ? 2 : 0),
  play(stage) {
    const drivers = stage.ctx.services.tryGet('drivers');
    void (async () => {
      let ahead = null;
      for (const [i, [id, color]] of PARADE.entries()) {
        const car = await stage.car(id, 0, -i * 8, { color, mode: 'kinematic' });
        if (!car) continue;
        const driver = drivers?.drive(car, ahead ? { follow: ahead, style: 'calm' } : { style: 'calm', topSpeed: 6 });
        if (driver) stage.undo(() => driver.release());
        ahead = car;
      }
    })();
    stage.every(9, () => stage.sound('ambience.cheer', { volume: 0.4, right: 5 }), 3);
  },
} satisfies CityEvent;
