import type { EnvironmentService, GameContext, LocalText, PlayerService } from '@contracts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/save.ts';
import '@contracts/ext/seating.ts';

const FADE_MS = 900, DARK_MS = 1500;
/** Simit eaten away per hour of sleep. */
const HUNGER = 0.03;

export interface Nap {
  text: LocalText;
  hours: number;
}

/** What makes sense at this hour: a nap always, then the next morning and the next evening. */
export function naps(now: number): Nap[] {
  const until = (hour: number): number => ((hour - now + 24) % 24) || 24;
  const list: Nap[] = [{ text: { tr: 'Bir saat kestir', en: 'Take an hour’s nap' }, hours: 1 }];
  const morning = until(8), evening = until(19);
  if (morning > 1.5 && morning < 16) list.push({ text: { tr: 'Sabaha kadar uyu', en: 'Sleep until morning' }, hours: morning });
  if (evening > 1.5 && evening < 12) list.push({ text: { tr: 'Akşama kadar uyu', en: 'Sleep until evening' }, hours: evening });
  if (list.length < 3) list.push({ text: { tr: 'Altı saat uyu', en: 'Sleep for six hours' }, hours: 6 });
  return list.sort((a, b) => a.hours - b.hours);
}

const clock = (hours: number): string => {
  const m = Math.round(hours * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Asks how long, darkens the screen while the clock runs on, and wakes the player rested. */
export async function sleep(ctx: GameContext, player: PlayerService): Promise<void> {
  const { services, events } = ctx, environment = services.tryGet('environment'), dialog = services.tryGet('dialog');
  if ((services.tryGet('wanted')?.level ?? 0) > 0) {
    events.emit('ui:toast', { text: { tr: 'Sirenler çalarken uyku tutmaz.', en: 'Nobody sleeps while the sirens howl.' } });
    return;
  }
  const now = environment?.timeOfDay ?? 23, list = naps(now);
  const answer = await dialog?.ask({
    text: { tr: `Saat ${clock(now)}. Ne kadar uyuyalım?`, en: `It is ${clock(now)}. How long shall we sleep?` },
    options: [...list.map(({ text, hours }) => ({ text: { tr: `${text.tr} (${clock(now + hours)})`, en: `${text.en} (${clock(now + hours)})` } })), { text: { tr: 'Uykum yok', en: 'Not sleepy' } }],
  });
  const nap = answer === undefined ? list.at(-1) : list[answer];
  if (!nap || !player.alive) return;

  const night = document.createElement('div'), time = document.createElement('div');
  night.className = 'st-night';
  time.className = 'st-night-clock ui-number';
  time.textContent = clock(now);
  night.append(time);
  const unmount = services.tryGet('ui')?.mount('loading', night), unlock = player.lock('sleep');
  try {
    await pause(30);
    night.dataset.on = '';
    services.tryGet('audio')?.duck('ambience', 0.9, (FADE_MS * 2 + DARK_MS) / 1000);
    await pause(FADE_MS);
    if (environment) await turnClock(environment, now, nap.hours);
    for (let i = 1; i <= 24; i++) {
      time.textContent = clock(now + (nap.hours * i) / 24);
      await pause(DARK_MS / 24);
    }
    player.heal(player.maxHealth * Math.min(1, nap.hours / 6));
    player.stamina = 1;
    player.hunger = Math.min(1, player.hunger + nap.hours * HUNGER);
    delete night.dataset.on;
    await pause(FADE_MS);
  } finally {
    unmount?.();
    unlock();
  }
  events.emit('player:slept', { hours: nap.hours, until: (now + nap.hours) % 24 });
  services.tryGet('save')?.requestAutosave?.('sleep');
}

/** The calendar turns only when the clock itself runs over midnight: put it just before and let it. */
async function turnClock(environment: EnvironmentService, now: number, hours: number): Promise<void> {
  if (now + hours >= 24) {
    const { day } = environment;
    environment.setTime(23.9999);
    for (let i = 0; i < 40 && environment.day === day; i++) await pause(25);
  }
  environment.setTime((now + hours) % 24);
}
