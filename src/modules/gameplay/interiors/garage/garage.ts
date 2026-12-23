import type { Vec3, Vehicle } from '@contracts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/vehicles.ts';
import type { Device } from '../devices/index.ts';
import type { Site } from '../room/site.ts';
import { GaragePanel, type GarageCar } from '../panels/garage-panel.ts';
import { freeBay, readCars, repairPrice, type StoredCar } from './stored-cars.ts';

/** Fallback prices while there is no price list. */
const REPAIR = 4500, RESPRAY = 6000;
/** A car belongs to the bay when it is closer than this. */
const IN_BAY = 3.2;

/**
 * Cars of a garage. The anchor `fixture.garage` is the workbench. Cars stand in the bays as real vehicles while the player is
 * inside and as plain data in the save while not.
 */
export function attachGarage(site: Site): Device {
  const { room } = site, { services } = room.ctx, bays = room.def.bays ?? [], vehicles = services.tryGet('vehicles');
  const cars = new Map<Vehicle, StoredCar>();
  let closed = false;

  const bayPose = (i: number): { position: Vec3; yaw: number } => {
    const b = bays[i]!, [x, y, z] = room.toWorld(b.position);
    return { position: [x, y + 0.05, z], yaw: b.yaw + room.frame.yaw };
  };

  /** The coat a car wears now; the vehicles module keeps it on its actor, outside the contract. */
  const coat = (v: Vehicle): Pick<StoredCar, 'color' | 'livery'> => {
    const { colors, livery } = v as Vehicle & { colors?: readonly string[]; livery?: string };
    return { ...(colors?.[0] ? { color: colors[0] } : {}), ...(livery ? { livery } : {}) };
  };

  const player = services.tryGet('player'), driven = player?.vehicle ?? null, stored = readCars(room.state.cars, bays.length);
  if (driven) {
    const bay = freeBay(stored.map((c) => c.bay), bays.length);
    if (bay >= 0) {
      const { position, yaw } = bayPose(bay);
      driven.place(position, yaw, [0, 0, 0]);
      driven.engineOn = false;
      cars.set(driven, { id: driven.def.id, bay, health: driven.health, ...coat(driven) });
    }
  }
  const ready = Promise.all(stored.map(async (c) => {
    try {
      const v = await vehicles?.spawn(c.id, { ...bayPose(c.bay), mode: 'parked', color: c.color, livery: c.livery, tags: ['owned', 'mission'] });
      if (!v) return;
      v.health = c.health;
      if (closed) vehicles!.despawn(v);
      else cars.set(v, c);
    } catch (error) {
      room.ctx.log('interiors').warn(`garage: ${c.id} could not be brought out`, error);
    }
  }));

  /** Every vehicle in a bay, the one that has just been driven back in included. */
  const standing = (): GarageCar[] => {
    const out: GarageCar[] = [];
    for (const [vehicle, car] of cars) {
      const at = vehicle.position, bay = bays.findIndex((_, i) => {
        const [x, , z] = bayPose(i).position;
        return Math.hypot(at.x - x, at.z - z) < IN_BAY;
      });
      if (bay >= 0) out.push({ vehicle, car: Object.assign(car, { bay, health: vehicle.health }) });
    }
    return out.sort((a, b) => a.car.bay - b.car.bay);
  };

  const panel = new GaragePanel(room.ctx, {
    cars: standing,
    repairPrice: (v) => repairPrice(v.health, services.tryGet('economy')?.price?.('service.repair') ?? REPAIR),
    paintPrice: () => services.tryGet('economy')?.price?.('service.respray') ?? RESPRAY,
    repair: (v) => {
      v.repair();
      site.play('home.switch', 0.6);
      const { x, y, z } = v.position;
      services.tryGet('vfx')?.burst('sparks', { x, y: y + 0.8, z });
    },
    paint: (v, color) => {
      v.paint(color);
      const car = cars.get(v);
      if (car) car.color = color;
      const { x, y, z } = v.position;
      services.tryGet('vfx')?.burst('dust', { x, y: y + 0.9, z }, { color, scale: 0.6 });
    },
  });

  site.offer('work', [0, 1, -0.5], { tr: 'Tamir ve boya', en: 'Repair and paint' }, () => panel.open(), { radius: 1.6, enabled: () => cars.size > 0 });
  if (vehicles) {
    // On four wheels the whole garage is the way out: no need to find a handle.
    room.offer({ id: `${room.id}/drive-out`, at: [0, 1, 0], radius: 12, modes: ['vehicle'], prompt: { tr: 'Garajdan çık', en: 'Drive out' }, use: () => room.leave() });
  }

  return {
    dispose() {
      closed = true;
      panel.dispose();
      const out = player?.vehicle ?? null;
      room.state.cars = standing().filter(({ vehicle }) => vehicle !== out).map(({ car }) => ({ ...car }));
      void ready;
      for (const v of cars.keys()) if (v !== out) vehicles?.despawn(v);
    },
  };
}
