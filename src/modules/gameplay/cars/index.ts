import type RAPIER from '@dimforge/rapier3d-compat';
import type { GameContext, GameModule, Point3, SurfaceType, Vehicle, VehicleKind } from '@contracts';
import type { Conditions, WheeledController } from './controller.ts';
import { TyreEffects } from './effects.ts';
import { controllerFor } from './factory.ts';

const KINDS: readonly VehicleKind[] = ['car', 'bike', 'bicycle', 'tracked'];
/** Metres from the camera with smooth wheels, smoke and marks. */
const FINE = 90;

let ctx: GameContext;

/** Reads the ground, the weather and the distance for all controllers. */
function conditions(): Conditions {
  const physics = ctx.services.get('physics'), { services } = ctx;
  const member = (layer: 'terrain' | 'tunnel' | 'character'): number => physics.groups(layer) >>> 16;
  const terrain = member('terrain'), tunnel = member('tunnel'), people = member('character');
  return {
    world: physics.world,
    rapier: physics.rapier,
    // Wheels roll over people, they do not climb them.
    groupsOf: (body: RAPIER.RigidBody) => (physics.groupsOf(body) & ~people) >>> 0,
    surface(at: Point3, collider: RAPIER.Collider): SurfaceType {
      const world = services.tryGet('world'), layer = collider.collisionGroups() >>> 16;
      if (!world || layer === tunnel || collider.parent()) return 'asphalt';
      // Decks of bridges lie over water, roads and gardens; what the map says there belongs to the ground below.
      if (layer !== terrain && Math.abs(world.groundHeight(at.x, at.z) - at.y) > 1) return 'asphalt';
      const type = world.surfaceType(at.x, at.z);
      return type === 'water' && at.y > 0.3 ? 'asphalt' : type;
    },
    get wetness() {
      return services.tryGet('environment')?.wetness ?? 0;
    },
    get snow() {
      return services.tryGet('environment')?.snow ?? 0;
    },
    fine(vehicle: Vehicle): boolean {
      if (vehicle.driver?.kind === 'player') return true;
      const camera = services.tryGet('render')?.camera.position, p = vehicle.position;
      return !camera || (camera.x - p.x) ** 2 + (camera.z - p.z) ** 2 < FINE * FINE;
    },
    effects(vehicle, wheels) {
      const vfx = services.tryGet('vfx');
      return vfx ? new TyreEffects(vfx, vehicle, wheels) : null;
    },
  };
}

export default {
  init(context) {
    ctx = context;
    const vehicles = ctx.services.get('vehicles'), on = conditions();
    let last: WheeledController | null = null;
    for (const kind of KINDS) {
      vehicles.registerController(kind, (vehicle) => {
        const controller = controllerFor(vehicle, on);
        if (vehicle.driver?.kind === 'player' || !last) last = controller;
        return controller;
      });
    }
    ctx.debug.value('Cars', 'last car: tyres', () => last?.wheels.map((w) => `${w.surface[0]}${w.slip.toFixed(1)}`).join(' ') ?? '-');
  },
} satisfies GameModule;
