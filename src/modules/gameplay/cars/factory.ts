import type { Vehicle } from '@contracts';
import { BikeController } from './bike-controller.ts';
import { CarController } from './car-controller.ts';
import type { Conditions, WheeledController } from './controller.ts';
import { TrackedController } from './tracked-controller.ts';

export function controllerFor(vehicle: Vehicle, conditions: Conditions): WheeledController {
  const { type } = vehicle.def.physics;
  const Kind = type === 'bike' || type === 'bicycle' ? BikeController : type === 'tracked' ? TrackedController : CarController;
  const controller = new Kind(vehicle, conditions);
  controller.reset();
  return controller;
}
