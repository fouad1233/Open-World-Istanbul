/** Dimensions of the single-seater in metres; −Z is the nose. */
import type { ColliderShape, SeatDef, WheelDef } from '@contracts';
import { hull, WHEEL_NODES } from '@kit/vehicle/index.ts';

export const FRONT = { z: -1.66, x: 0.81, size: { radius: 0.36, width: 0.28 } } as const;
export const REAR = { z: 1.74, x: 0.76, size: { radius: 0.36, width: 0.375 } } as const;
export const AXLES = [FRONT, REAR] as const;

/** Hip point of the driver. */
export const SEAT = { y: 0.17, z: 0.02 } as const;

export const wheels: WheelDef[] = WHEEL_NODES.map((node, i) => {
  const axle = AXLES[i < 2 ? 0 : 1], front = i < 2;
  return { node, position: [(i % 2 ? 1 : -1) * axle.x, axle.size.radius, axle.z], ...axle.size, steer: front, drive: !front, handbrake: !front };
});

export const seats: SeatDef[] = [{ id: 'driver', role: 'driver', position: [0, SEAT.y, SEAT.z], entry: [-1.5, 0, 0], pose: 'sit-drive' }];

/** Wings and floor, and the body with the airbox; both end above the kerb. */
export const colliders: ColliderShape[] = [
  hull([[0.88, 0.28, -2.55], [0.95, 0.28, 2.5], [0.88, 0.34, -2.55], [0.95, 0.6, FRONT.z], [0.95, 0.6, REAR.z], [0.56, 0.9, 2.5]]),
  hull([[0.12, 0.35, -2.1], [0.34, 0.66, -0.7], [0.3, 0.88, 0.2], [0.14, 0.97, 0.45], [0.1, 0.6, 2.2], [0.3, 0.3, 1.6]]),
];
