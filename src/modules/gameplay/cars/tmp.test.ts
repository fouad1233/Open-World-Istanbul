import RAPIER from '@dimforge/rapier3d-compat';
import { it } from 'vitest';
import { drive, SAMPLES, track } from './rig.ts';
it('hill', async () => {
  await RAPIER.init();
  for (const def of Object.values(SAMPLES)) for (const how of ['foot', 'hand']) {
    const hill = drive(def, track({ slopePercent: 25 }), { slopePercent: 25 });
    if (how === 'hand') hill.vehicle.controls.handbrake = 1;
    const log: string[] = [];
    hill.step(3, (r) => { if (Math.round(r.time * 60) % 20 === 0) log.push(`${r.z.toFixed(3)} (${r.car.speed.toFixed(3)})`); });
    console.log(def.id, how, log.join(' '));
  }
  const s = drive(SAMPLES.super, track(), { speed: 320 / 3.6 }); s.vehicle.controls.throttle = 1; s.step(60); console.log('super top', s.v * 3.6, s.car.gear, s.car.rpm, s.car.wheels.map((w) => `${w.slip.toFixed(2)} ${w.load.toFixed(0)} ${w.result.along.toFixed(0)}`));
});
