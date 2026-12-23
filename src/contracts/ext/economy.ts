/** Additions of the `economy` module: the price level of the city and the last movements of the wallet. */
import type { LocalText } from '../common.ts';

/** Things with a price that are not items. Items carry their own price; `economy.price` knows both. */
export type FareId =
  | 'fare.city-card' | 'fare.ferry' | 'fare.dolmus' | 'fare.dolmus-long' | 'fare.taxi-start' | 'fare.taxi-km' | 'fare.taxi-min' | 'fare.taxi-minute'
  | 'fare.bridge-toll' | 'fare.boat-tour' | 'service.fuel-litre' | 'service.car-wash' | 'service.repair' | 'service.respray' | 'service.barber'
  | 'service.shoeshine' | 'service.parking-hour' | 'service.hospital' | 'service.hotel-night' | 'service.hammam' | 'service.museum' | 'service.tip'
  | 'fine.litter' | 'fine.traffic' | 'wage.hour' | 'wage.courier-drop' | 'wage.day';

export interface MoneyMovement {
  amount: number;
  /**
   * `buy:simit`, `sell:lokum`, `fare:taxi`, `job:courier`, `fine:litter`, `cheat:money`... Item ids after `buy:` and `sell:` are
   * shown with the name of the item, everything else through `economy.reasonText`.
   */
  reason: string;
  /** Money after the movement. */
  balance: number;
  /** `Date.now()`. */
  at: number;
}

declare module '../life.ts' {
  interface EconomyService {
    /** Lira for a fare, a service or an item id; undefined when nobody knows a price. */
    price?(id: FareId | (string & {})): number | undefined;
    /** Last 50 movements, newest first. */
    readonly history?: readonly MoneyMovement[];
    /** A movement in the words of the player: `Simit`, `Taksi`. */
    reasonText?(reason: string): LocalText;
  }
}
