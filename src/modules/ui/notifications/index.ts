import type { GameModule, LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import './notifications.css';
import { cheatBanner, DEATH, foundLine, missionBanner, type Banner } from './messages.ts';
import { TimedQueue, type Timed } from './queue.ts';
import { drawBanner, drawHelp, drawToast } from './draw.ts';

interface Line extends Timed { text: LocalText; icon?: string }
interface Wide extends Timed { banner: Banner }

const readingTime = (text: string): number => Math.min(10, Math.max(3.2, 1.6 + text.length * 0.06));

let off: Unsubscribe[] = [];
let queues: Array<TimedQueue<Line> | TimedQueue<Wide>> = [];

function build(ui: UiService): { toasts: TimedQueue<Line>; helps: TimedQueue<Line>; banners: TimedQueue<Wide> } {
  const lines = (draw: typeof drawToast, slots: number, limit: number): TimedQueue<Line> => {
    const boxes = new Map<Line, ReturnType<typeof draw>>();
    return new TimedQueue<Line>(slots, limit,
      ({ item, times }) => {
        const box = boxes.get(item);
        if (box) box.repeat(times);
        else boxes.set(item, draw(ui, item.text, item.icon));
      },
      ({ item }) => {
        boxes.get(item)?.remove();
        boxes.delete(item);
      });
  };
  let banner: ReturnType<typeof drawBanner> | null = null;
  return {
    toasts: lines(drawToast, 3, 6),
    helps: lines(drawHelp, 1, 3),
    banners: new TimedQueue<Wide>(1, 2, ({ item }) => {
      banner?.remove();
      banner = drawBanner(ui, item.banner);
    }, () => {
      banner?.remove();
      banner = null;
    }),
  };
}

export default {
  start(ctx) {
    const { events, services } = ctx;
    const ui = services.get('ui');
    const { toasts, helps, banners } = build(ui);
    queues = [toasts, helps, banners];
    const toast = (text: LocalText, icon?: string, seconds?: number): void => toasts.add({ text, icon, key: text.tr, seconds: seconds ?? readingTime(ui.t(text)) });
    const banner = (b: Banner | null): void => {
      if (b) banners.add({ banner: b, key: `${b.text.tr}/${b.subtitle?.tr ?? ''}`, seconds: b.seconds });
    };
    const sound = (id: string): void => void services.tryGet('audio')?.play(id, { bus: 'ui' });

    off = [
      events.on('ui:toast', ({ text, icon, seconds }) => toast(text, icon, seconds)),
      events.on('ui:help', ({ text, seconds }) => {
        // Instructions replace each other: the newest is what the player needs.
        helps.clear();
        helps.add({ text, key: text.tr, seconds: seconds ?? readingTime(ui.t(text)) + 2 });
      }),
      events.on('ui:title', ({ text, subtitle, style, seconds }) => {
        if (style === 'district' || style === 'vehicle') return; // name cards of the hud module
        banner({ text, subtitle, style: style ?? 'plain', seconds: seconds ?? 4 });
      }),
      events.on('mission:ended', ({ id, result }) => {
        const mission = services.tryGet('missions')?.all.get(id);
        const money = mission?.reward?.money;
        banner(missionBanner(mission, result, money ? { tr: ui.money(money), en: ui.money(money) } : undefined));
        if (result !== 'skipped') sound(result === 'done' ? 'ui.success' : 'ui.failure');
      }),
      events.on('cheat:used', ({ code, active }) => {
        banner(cheatBanner(services.tryGet('cheats')?.all.find((c) => c.code === code), code, active));
        sound('ui.cheat');
      }),
      events.on('collectible:found', ({ kind, found, total }) => {
        toast(foundLine(kind, found, total), kind === 'photo' ? 'camera' : 'bead');
        sound('ui.found');
      }),
      events.on('player:died', () => {
        banners.clear();
        banner(DEATH);
      }),
      events.on('player:respawned', () => banners.clear()),
    ];
  },
  update(dt) {
    for (const q of queues) q.update(dt);
  },
  dispose() {
    for (const q of queues) q.clear();
    for (const undo of off) undo();
    off = [];
    queues = [];
  },
} satisfies GameModule;
