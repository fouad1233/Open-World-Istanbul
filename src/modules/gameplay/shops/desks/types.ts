import type { ItemEffect, LocalText } from '@contracts';

/** One thing on the counter, whatever the trade. */
export interface Offer {
  id: string;
  name: LocalText;
  about?: LocalText;
  /** Complete `<svg>` markup. */
  svg: string;
  /** 0 = free. */
  price: number;
  /** Movement in the wallet: `buy:simit`. */
  reason: string;
  effect?: ItemEffect;
  /** How many the player has. */
  owned?(): number;
  /** More than one at a time makes sense. */
  many?: boolean;
  /** Can be eaten or drunk on the spot. */
  edible?: boolean;
  /** Reason why it cannot be bought now. */
  blocked?(): LocalText | null;
  /** Word on the main button; default "Al". */
  verb?: LocalText;
  /** Small line instead of the effect: litres, horse power. */
  facts?: readonly LocalText[];
  colors?: readonly string[];
  haggle?: boolean;
  /** Try on, look at. */
  show?(color: string | null): void;
  /** After the money has changed hands. False = did not work, the money goes back. */
  give(count: number, color: string | null): boolean | Promise<boolean>;
  /** The panel closes after buying: the hotel room is waiting. */
  leaves?: boolean;
}

export interface Desk {
  offers(): Offer[];
  /** Line under the name of the shop: savings, tank, damage. */
  status?(): LocalText | null;
  /** End of previews. */
  close?(): void;
}
