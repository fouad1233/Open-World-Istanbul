import type { ModelBuilderApi } from '@contracts';
import { furniture } from './furniture/index.ts';
import { hand } from './hand/index.ts';
import { market } from './market/index.ts';
import { street } from './street/index.ts';
import type { PropDef, PropSet } from './types.ts';

export type { PropDef, PropSet } from './types.ts';

/** Every prop of the game by id. Ids are used in district files, shops, interiors and by `CharacterHandle.hold`. */
export const PROPS: PropSet = { ...street, ...market, ...furniture, ...hand };

export function prop(id: string): PropDef {
  const def = PROPS[id];
  if (!def) throw new Error(`Unknown prop "${id}"; see src/kit/props/README.md or "npm run -s atlas -- kit props"`);
  return def;
}

/** Draws a prop inside another model. */
export function drawProp(b: ModelBuilderApi, id: string, at: { x?: number; y?: number; z?: number; ry?: number; s?: number } = {}, seed = 0): void {
  b.at(at, (c) => prop(id).build(c, { seed }));
}
