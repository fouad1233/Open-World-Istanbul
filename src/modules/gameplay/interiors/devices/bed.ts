import '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import type { EnvironmentService, LocalText } from '@contracts';
import { fade } from '../panels/fade.ts';
import type { Site } from '../room/site.ts';
import { wait } from './motion.ts';

/** Hours of sleep until the next `goal` o'clock. */
export const hoursUntil = (now: number, goal: number): number => (((goal - now) % 24) + 24) % 24 || 24;

const WAKE: ReadonlyArray<{ text: LocalText; goal?: number }> = [
  { text: { tr: 'Sabaha kadar uyu (07.30)', en: 'Sleep until morning (7:30)' }, goal: 7.5 },
  { text: { tr: 'Öğlene kadar yat (12.00)', en: 'Stay in bed until noon' }, goal: 12 },
  { text: { tr: 'Akşama kadar kestir (20.00)', en: 'Nap until evening (20:00)' }, goal: 20 },
  { text: { tr: 'Sadece kaydet', en: 'Just save the game' } },
];

/** The calendar turns only when the clock itself runs over midnight: put it just before and let it. */
export async function turnClock(environment: Pick<EnvironmentService, 'timeOfDay' | 'day' | 'setTime'>, hours: number): Promise<void> {
  const now = environment.timeOfDay;
  if (now + hours >= 24) {
    const { day } = environment;
    environment.setTime(23.9999);
    for (let i = 0; i < 160 && environment.day === day; i++) await wait(0.025);
  }
  environment.setTime((now + hours) % 24);
}

export function attachBed(site: Site): void {
  const { room } = site, { services, events } = room.ctx;
  let busy = false;
  const save = async (): Promise<void> => {
    await services.tryGet('save')?.save();
    room.toast('Oyun kaydedildi', 'Game saved', 'save');
  };
  site.offer('sleep', [0, 0.5, -1], { tr: 'Yat, uyu', en: 'Go to bed' }, async () => {
    const dialog = services.tryGet('dialog'), environment = services.tryGet('environment'), player = services.tryGet('player');
    const pick = dialog ? await dialog.ask({ text: { tr: 'Yatak hazır, çarşaflar mis gibi.', en: 'The bed is made and smells of soap.' }, options: WAKE }) : 0;
    const choice = WAKE[pick];
    if (!choice || busy) return;
    if (choice.goal === undefined) return save();
    busy = true;
    const unlock = player?.lock('sleep'), [x, y, z] = room.toWorld(site.at), pose = player?.beginActivity('sleep', { position: [x, y, z], yaw: site.yaw + room.frame.yaw, animation: 'die' });
    try {
      await wait(1.2);
      await fade(room.ctx, true, 1.2);
      const hours = hoursUntil(environment?.timeOfDay ?? 0, choice.goal);
      if (environment) await turnClock(environment, hours);
      if (player) {
        player.health = player.maxHealth;
        player.stamina = 1;
        player.hunger = Math.max(player.hunger, Math.min(0.85, player.hunger + hours * 0.035));
      }
      events.emit('home:slept', { interior: room.id, hours });
      await wait(0.9);
    } finally {
      pose?.end();
      unlock?.();
      busy = false;
      await fade(room.ctx, false, 1.4);
    }
    await save();
  }, { enabled: () => !busy, radius: 1.7, facing: false });
}
