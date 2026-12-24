import { yawToHeading } from '@core/math/index.ts';
import type { CockpitReadout } from './cockpit-panel.ts';
import type { HelicopterController } from './helicopter-controller.ts';
import { PlaneController } from './plane-controller.ts';

export function emptyReadout(): CockpitReadout {
  return { kind: 'plane', altitude: 0, aboveGround: 0, airspeed: 0, climb: 0, heading: 0, pitch: 0, roll: 0, throttle: 0, stalled: false, gearDown: true, flaps: 0, retractable: false, buffet: 0, engineFailed: false };
}

/** Fills `out` with what the instruments of an aircraft show now. */
export function read(craft: PlaneController | HelicopterController, out: CockpitReadout): CockpitReadout {
  const { frame: f, vehicle } = craft, plane = craft instanceof PlaneController;
  // Parked in the wind the needle would show the wind; it takes over while the aircraft picks up speed.
  const air = plane ? craft.dynamics.flow.speed : craft.airspeed, ground = Math.hypot(f.velocity.x, f.velocity.z), rolls = craft.height < 1 ? Math.min(1, ground / 10) : 1;
  return Object.assign(out, {
    kind: plane ? 'plane' : 'helicopter',
    altitude: vehicle.position.y,
    aboveGround: Math.max(0, craft.height),
    airspeed: ground + (air - ground) * rolls,
    climb: f.velocity.y,
    heading: yawToHeading(f.yaw),
    pitch: f.pitch,
    roll: f.roll,
    throttle: plane ? craft.engine.lever : craft.power,
    stalled: plane && !craft.grounded && craft.dynamics.stall > 0.25,
    gearDown: plane ? craft.dynamics.gearOut > 0.99 || !craft.retractable : true,
    flaps: plane ? craft.dynamics.flaps : 0,
    retractable: plane && craft.retractable,
    buffet: plane && !craft.grounded ? craft.dynamics.buffet : 0,
    engineFailed: craft.engine.failed,
  } satisfies CockpitReadout);
}
