import type { PropSet } from '../types.ts';
import { BATH } from './bath.ts';
import { BEDROOM } from './bedroom.ts';
import { CAFE } from './cafe.ts';
import { DECOR } from './decor.ts';
import { FOODSHOP } from './foodshop.ts';
import { KITCHEN } from './kitchen.ts';
import { KITCHENWARE } from './kitchenware.ts';
import { LIVING } from './living.ts';
import { OFFICE } from './office.ts';
import { PUBLIC } from './public.ts';
import { SHOP } from './shop.ts';
import { STORES } from './stores.ts';
import { WORKSHOP } from './workshop.ts';
import { WORSHIP } from './worship.ts';

export * from './bath.ts';
export * from './bedroom.ts';
export * from './cafe.ts';
export * from './decor.ts';
export * from './foodshop.ts';
export * from './goods.ts';
export * from './kitchen.ts';
export * from './kitchenware.ts';
export * from './living.ts';
export * from './office.ts';
export * from './public.ts';
export * from './shop.ts';
export * from './stores.ts';
export * from './workshop.ts';
export * from './worship.ts';

/** Everything for rooms the player enters, by id. */
export const furniture: PropSet = {
  ...KITCHEN, ...KITCHENWARE, ...LIVING, ...DECOR, ...BEDROOM, ...BATH, ...SHOP, ...FOODSHOP,
  ...STORES, ...CAFE, ...OFFICE, ...PUBLIC, ...WORKSHOP, ...WORSHIP,
};
