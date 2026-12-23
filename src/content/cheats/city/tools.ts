/** Small helpers for the packs. */
import type { CheatDef, CheatService, GameContext, LocalText, Unsubscribe } from '@contracts';
import type { CheatExcuse, CheatPowers } from '@contracts/ext/cheats.ts';

type Run = CheatDef['run'];

/** `throw sorry('Önce bir arabaya bin.', 'Get into a car first.')` */
export const sorry = (tr: string, en: string): CheatExcuse => ({ excuse: { tr, en } });

export const cheats = (ctx: GameContext): CheatService => ctx.services.get('cheats');

/** Short instruction at the top left. */
export function help(ctx: GameContext, text: LocalText, seconds = 7): void {
  ctx.events.emit('ui:help', { text, seconds });
}

/** A switch: `start` returns what ends it. */
export function whileOn(start: (ctx: GameContext) => Unsubscribe): Run {
  let end: Unsubscribe | null = null;
  return (ctx, active) => {
    end?.();
    end = null;
    if (active) end = start(ctx);
  };
}

/** A switch that only sets powers; `off` puts them back. */
export function power(on: Partial<CheatPowers>, off: Partial<CheatPowers>, text?: LocalText): Run {
  return (ctx, active) => {
    Object.assign(cheats(ctx).powers, active ? on : off);
    if (active && text) help(ctx, text);
  };
}

/** A point in front of the player on the ground. */
export function ahead(ctx: GameContext, metres: number, turn = 0): { x: number; y: number; z: number } {
  const { services } = ctx, { position: p, yaw } = services.get('player'), look = (services.tryGet('camera')?.yaw ?? yaw) + turn;
  const x = p.x - Math.sin(look) * metres, z = p.z - Math.cos(look) * metres;
  return { x, y: services.tryGet('world')?.surfaceHeight(x, z, p.y + 3) ?? p.y, z };
}
