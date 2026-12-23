import type { ItemDef } from '@contracts';
import type { IconSet } from '@contracts/ext/inventory.ts';

/** Every folder under `src/content/items` is one pack. */
export const ITEMS: readonly ItemDef[] = Object.values(import.meta.glob<ItemDef[]>('/src/content/items/*/index.ts', { eager: true, import: 'default' })).flat();
export const ICONS: readonly IconSet[] = Object.values(import.meta.glob<IconSet>('/src/content/items/*/icons.ts', { eager: true, import: 'default' }));
