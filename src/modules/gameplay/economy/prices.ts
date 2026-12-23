import type { FareId } from '@contracts/ext/economy.ts';

/**
 * Price level of Istanbul in lira, winter 2026, rounded to what people really hand over. The city tariffs (card, ferry,
 * taxi) follow the official steps of the year. Prices of items are written in the item packs and use the same level:
 * simit 20, tea 30, döner 220, coffee 110. Cars carry their price in `vehicle.json`: a used small car 450.000,
 * a new family car 1.400.000, a sports car from 6.000.000.
 */
export const PRICES: Readonly<Record<FareId, number>> = {
  'fare.city-card': 42,
  'fare.ferry': 59,
  'fare.dolmus': 45,
  'fare.dolmus-long': 90,
  'fare.taxi-start': 65,
  'fare.taxi-km': 44,
  'fare.taxi-min': 210,
  /** Standing in traffic: the clock runs on. */
  'fare.taxi-minute': 9,
  'fare.bridge-toll': 59,
  'fare.boat-tour': 350,

  'service.fuel-litre': 58,
  'service.car-wash': 400,
  'service.repair': 3500,
  'service.respray': 9000,
  'service.barber': 500,
  'service.shoeshine': 100,
  'service.parking-hour': 150,
  'service.hospital': 1200,
  'service.hotel-night': 3200,
  'service.hammam': 1500,
  'service.museum': 600,
  'service.tip': 50,

  'fine.litter': 500,
  'fine.traffic': 2000,

  'wage.hour': 250,
  'wage.courier-drop': 180,
  'wage.day': 2000,
};

/** Enough for a few days of tea, simit and dolmuş, not for a taxi across the city every hour. */
export const START_MONEY = 2500;
