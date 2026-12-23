import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

/** Every folder under `src/content/shops` is one kind of shop. */
export const SHOP_TYPES: ReadonlyMap<string, ShopType> = new Map(
  Object.values(import.meta.glob<ShopType>('/src/content/shops/*/index.ts', { eager: true, import: 'default' })).map((t) => [t.id, t]),
);
