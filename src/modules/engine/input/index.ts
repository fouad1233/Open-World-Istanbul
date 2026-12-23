import type { GameContext, GameModule, Unsubscribe } from '@contracts';
import { connectBrowser } from './browser.ts';
import { InputSystem } from './input-system.ts';

let ctx: GameContext;
let input: InputSystem;
const off: Unsubscribe[] = [];
let frame = -1;
let last = 0;

/** Whichever hook of the frame comes first reads the devices: a key acts in the same frame, also in `fixedUpdate`. */
function poll(): void {
  if (ctx.time.frame === frame) return;
  frame = ctx.time.frame;
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  input.poll(dt, document.hasFocus() ? navigator.getGamepads() : []);
}

export default {
  runsWhilePaused: true,

  init(context) {
    ctx = context;
    input = new InputSystem(ctx);
    off.push(connectBrowser(input));
    ctx.services.provide('input', input);
    off.push(ctx.events.on('settings:changed', ({ key }) => {
      if (key === 'keys') input.loadBindings();
    }));
    ctx.debug.value('Input', 'context', () => input.context);
    ctx.debug.value('Input', 'device', () => input.device);
    ctx.debug.value('Input', 'move', () => `${input.axis('move-x').toFixed(2)} ${input.axis('move-y').toFixed(2)}`);
  },

  fixedUpdate: poll,
  update: poll,

  dispose() {
    for (const f of off.splice(0)) f();
  },
} satisfies GameModule;
