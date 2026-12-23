import type { Vec3 } from '@contracts';
import { globals } from '@kit/render/globals.ts';
import type { LampLook } from '../room/room-lights.ts';
import type { Site } from '../room/site.ts';
import type { Device } from './index.ts';

/** Lamps without a saved wish follow the evening: people switch them on when it gets dark. */
export const isLit = (lamps: Readonly<Record<string, boolean>>, group: string): boolean => lamps[group] ?? globals.night.value > 0.35;

export function attachLamp(site: Site, look: LampLook, bulb: Vec3): Device {
  const lamp = site.room.lights.add(site.point(...bulb), look), shade = site.part('lit'), { lamps } = site.room.home;
  let strength = -1;
  return {
    update(dt) {
      const goal = isLit(lamps, site.name.group) ? 1 : 0;
      if (strength === goal) return;
      // A filament glows up; the first frame does not.
      strength = strength < 0 || Math.abs(goal - strength) < 0.02 ? goal : strength + (goal - strength) * Math.min(1, dt * 14);
      lamp.set(strength);
      if (shade) shade.visible = strength > 0.3;
    },
  };
}

export function attachSwitch(site: Site): void {
  const { room, name } = site, { lamps } = room.home, on = (): boolean => isLit(lamps, name.group);
  site.offer('switch', [0, 0, -0.1], () => (on() ? { tr: 'Işığı kapat', en: 'Switch the light off' } : { tr: 'Işığı aç', en: 'Switch the light on' }), () => {
    lamps[name.group] = !on();
    site.play('home.switch');
  }, { radius: 1.2 });
}
