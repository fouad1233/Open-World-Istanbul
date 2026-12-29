import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { drive, SAMPLES, track } from './rig.ts';

beforeAll(() => RAPIER.init());

/** A wall as `buildings/shell` makes it: two triangles without thickness, their front to the street. */
const wall = (world: RAPIER.World): void => {
  world.createCollider(RAPIER.ColliderDesc.trimesh(Float32Array.of(-15, -0.5, -20, 15, -0.5, -20, 15, 9, -20, -15, 9, -20), Uint32Array.of(0, 1, 2, 0, 2, 3), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
};

describe('the wall of a house', () => {
  it.each([['taxi', 6], ['taxi', 14], ['taxi', 28], ['bus', 14], ['super', 55], ['super', 85], ['scooter', 14]] as const)('stops a %s at %i m/s', (car, speed) => {
    const run = drive(SAMPLES[car], track({ walls: wall }), { speed });
    run.vehicle.controls.throttle = 1;
    let far = 0;
    run.step(4, (r) => void (far = Math.min(far, r.z)));
    // The middle of the car never gets to the wall.
    expect(far).toBeGreaterThan(-20);
  });
});
