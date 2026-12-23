import type { CharacterLook, GameContext, ShopType, Vec3 } from '@contracts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import type { Icons } from '../panel/icons.ts';
import type { ShopCamera } from '../panel/shop-camera.ts';
import { DealerDesk } from './dealer.ts';
import { GoodsDesk } from './goods.ts';
import { BankDesk, HotelDesk, type Savings } from './money.ts';
import { FuelDesk, GarageDesk } from './motor.ts';
import type { Desk } from './types.ts';
import { WearDesk } from './wear.ts';

export interface DeskParts {
  icons: Icons;
  camera: ShopCamera;
  savings: Savings;
  /** Place in front of the door. */
  step: Vec3;
  dressed(look: CharacterLook): void;
}

/** The counter that belongs to the trade of a shop. */
export function openDesk(ctx: GameContext, type: ShopType, site: ShopSite, { icons, camera, savings, step, dressed }: DeskParts): Desk {
  const shelf = new GoodsDesk(ctx, type, icons);
  switch (type.trade) {
    case 'wear': {
      const wear = new WearDesk(ctx, type, icons, camera, dressed);
      return { offers: () => [...wear.offers(), ...shelf.offers()], close: () => wear.close() };
    }
    case 'vehicles': return new DealerDesk(ctx, type, site, icons, camera);
    case 'fuel': return new FuelDesk(ctx, site, icons, shelf);
    case 'garage': return new GarageDesk(ctx, site, icons, shelf);
    case 'hotel': return new HotelDesk(ctx, type, site, step, icons);
    case 'bank': return new BankDesk(ctx, icons, savings);
    default: return shelf;
  }
}
