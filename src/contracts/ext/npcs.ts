/** Additions of the `npcs` module: where people can walk, favours, calls to the police. */
import type { EntityRef } from '../entities.ts';
import type { LocalText, Vec3 } from '../common.ts';
import type { Npc } from '../characters.ts';
import type { TileSource } from '../tile.ts';

/** A street on a bridge: people use its pavements, never its lanes. World metres. */
export interface FootWay {
  /** x, z pairs of the middle. */
  xz: Float32Array;
  width: number;
  /** `foot` = the whole width is for walking, `road` = pavements on both sides, `none` = no people at all. */
  use: 'foot' | 'road' | 'none';
}

/** One tile as people see it. */
export interface FootGrid {
  /** 512 x 512 cells of 1 m; bits: see `npcs/nav/cells.ts`. */
  cells: Uint8Array;
  /** 8 x 8 squares of 64 m; six counts each: square metres of pavement, plaza, green, lane edge, waterside, road. */
  squares: Uint16Array;
  /** Places at a railing or a quay with water below: x, z (tile-local), yaw towards the water, 1 = on a bridge. */
  waterside: Float32Array;
}

/** `deliver` = bring something to a door, `fetch` = bring an item. */
export interface Favour {
  kind: 'deliver' | 'fetch';
  title: LocalText;
  /** Inventory id for `fetch`. */
  item?: string;
  /** Where to go for `deliver`. */
  to?: Vec3;
  reward: number;
}

declare module '../jobs.ts' {
  interface JobMap {
    'npcs/grid': { in: { source: TileSource; ways: FootWay[] }; out: FootGrid };
  }
}

declare module '../characters.ts' {
  interface NpcService {
    /** People who can see this place right now and are free to react. */
    witnesses?(at: { x: number; z: number }, radius: number): readonly Npc[];
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** The player accepted or finished a small favour of somebody in the street. */
    'npc:favour': { npc: Npc; favour: Favour; state: 'accepted' | 'done' | 'dropped' };
    /** A witness has finished the call to the police. */
    'npc:called-police': { npc: Npc; about: 'weapon' | 'assault' | 'reckless' | 'panic'; at: Vec3; suspect: EntityRef | null };
    'npc:talked': { npc: Npc; topic: string };
  }
}
