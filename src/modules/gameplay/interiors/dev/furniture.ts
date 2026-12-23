import type { ModelBuilderApi } from '@contracts';
import * as garageSet from '../furniture/garage.ts';
import { FURNITURE } from '../furniture/index.ts';
import * as kitchenSet from '../furniture/kitchen.ts';
import * as livingSet from '../furniture/living.ts';
import * as modernSet from '../furniture/modern.ts';
import * as seatSet from '../furniture/seats.ts';
import * as smallSet from '../furniture/small.ts';

const LIFT: Record<string, number> = { picture: 1, mirror: 0.9, coatHooks: 1.5, wallCupboard: 0.6, boiler: 0.9, clock: 1, towelRail: 1, tubeLight: 1.2, canvas: 0.6, toolWall: 0.8 };
const sheet = (set: object, step: number) => (b: ModelBuilderApi): void => {
  const names = Object.keys(set);
  names.forEach((name, i) => b.at({ x: ((i % 5) - 2) * -step, y: LIFT[name] ?? 0, z: Math.floor(i / 5) * step }, (c) => FURNITURE.get(name.replace(/[A-Z]/g, (k) => `-${k.toLowerCase()}`))!(c, {})));
};

/** `npm run -s shot -- model src/modules/gameplay/interiors/dev/furniture.ts --export seats --views front-right` */
export const seats = sheet(seatSet, 2.4);
export const living = sheet(livingSet, 1.9);
export const kitchen = sheet(kitchenSet, 1.3);
export const small = sheet(smallSet, 1.2);
export const modern = sheet(modernSet, 3);
export const garage = sheet(garageSet, 3);
