/** Road paint on bridges and overpasses. Files of a generated world do not have it. */
import type { TileMarks } from '../tile.ts';

declare module '../tile.ts' {
  interface TileData {
    /** Like `marks`, but the lines lie on the decks above the terrain, not on the ground. */
    readonly deckMarks?: TileMarks;
  }
}
