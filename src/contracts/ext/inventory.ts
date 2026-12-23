/** Additions of the `inventory` module: icons, descriptions, what is in the hand. */
import type { LocalText } from '../common.ts';

/** Colours of the item icons; one palette keeps every pack in the same hand. Defined in `inventory/icons.ts`. */
export type IconPaint =
  | 'ink' | 'white' | 'paper' | 'shade' | 'steel' | 'steel-d' | 'glass' | 'bread' | 'bread-d' | 'crust' | 'seed' | 'cream' | 'cream-d' | 'butter' | 'yellow' | 'orange'
  | 'red' | 'red-d' | 'pink' | 'tea' | 'coffee' | 'meat' | 'meat-d' | 'green' | 'green-d' | 'leaf' | 'olive' | 'blue' | 'blue-d' | 'sky' | 'purple' | 'wood' | 'wood-d';

/**
 * One layer: paint, path, optional line width (absent = filled). The path is SVG on a 32 x 32 grid plus two shorthands:
 * `O cx,cy,rx[,ry]` = ellipse, `R x,y,w,h[,r]` = rectangle.
 */
export type IconLayer = readonly [paint: IconPaint, path: string, line?: number];

/** `src/content/items/<pack>/icons.ts`, default export. */
export type IconSet = Readonly<Record<string, readonly IconLayer[]>>;

declare module '../life.ts' {
  interface ItemDef {
    /** One short line in the backpack. */
    about?: LocalText;
  }
  interface InventoryService {
    /** Complete `<svg>` markup for an item id. */
    iconSvg?(item: string): string;
    /** Tool in the hand right now. */
    readonly equipped?: string | null;
    /** Item that is being eaten or drunk right now, 0..1. */
    readonly busy?: { item: string; progress: number } | null;
    /** Puts one on the ground in front of the player; it can be picked up again. */
    drop?(id: string, n?: number): boolean;
    /** Into the nearest bin within reach, otherwise on the street. */
    throwAway?(id: string): 'bin' | 'street' | null;
    /** Opens the backpack. */
    open?(): void;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** A tool was taken into the hand (`fishing-rod`, `flashlight`, `camera`...) or put away (null). */
    'inventory:equipped': { item: string | null };
  }
}
