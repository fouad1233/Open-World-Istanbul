import type { GameModule, Unsubscribe } from '@contracts';
import './touch.css';
import { Pads } from './pads.ts';
import { portraitHint } from './portrait.ts';

let pads: Pads | null = null;
let hint: (() => void) | null = null;
let off: Unsubscribe[] = [];

export default {
  // A finger that lies on the glass when a menu pauses the game must not stay pressed.
  runsWhilePaused: true,

  init(ctx) {
    pads = new Pads(ctx);
    off.push(ctx.debug.value('Touch', 'buttons for', () => pads?.situation ?? 'nobody'));
  },
  start(ctx) {
    const input = ctx.services.get('input');
    let told = false;
    const look = (): void => {
      if (told || input.device !== 'touch' || !pads?.situation || innerWidth > innerHeight) return;
      told = true;
      hint = portraitHint(ctx);
    };
    const timer = setInterval(look, 1000);
    off.push(() => clearInterval(timer));
  },
  update: (dt) => pads?.update(dt),
  dispose() {
    hint?.();
    pads?.dispose();
    for (const undo of off) undo();
    pads = hint = null;
    off = [];
  },
} satisfies GameModule;
