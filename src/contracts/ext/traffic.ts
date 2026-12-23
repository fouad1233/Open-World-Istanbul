/** Additions of the `traffic` and `parking` modules. Drivers for hire: `ext/drivers.ts`. */
import type { EntityRef } from '../entities.ts';
import type { Vehicle } from '../vehicles.ts';

declare module '../events.ts' {
  interface GameEventMap {
    /** A free taxi saw somebody wave and stands at the kerb, hazard lights on, for about fifteen seconds. Whoever wants it calls `drivers.drive(vehicle, ...)`. */
    'traffic:hailed': { vehicle: Vehicle; who: EntityRef };
  }
}
