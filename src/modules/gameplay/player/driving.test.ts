import { describe, expect, it } from 'vitest';
import type { InputService, Vehicle } from '@contracts';
import { Driving } from './driving.ts';

function seat(role: 'driver' | 'passenger', siren?: string) {
  const axes: Record<string, number> = {}, held = new Set<string>(), fresh = new Set<string>(), contexts: string[] = [];
  const input = {
    axis: (a: string) => axes[a] ?? 0, down: (a: string) => held.has(a), pressed: (a: string) => fresh.has(a),
    push: (c: string) => {
      contexts.push(c);
      return () => void contexts.pop();
    },
  } as unknown as InputService;
  const vehicle = { lights: 'off', siren: false, controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0, horn: false }, def: { kind: 'car', sound: { siren }, seats: [{ id: 's', role }] } } as unknown as Vehicle;
  return { axes, held, fresh, contexts, vehicle, driving: new Driving(input, vehicle, 's') };
}

describe('driving', () => {
  it('passes the keys on, lets go while locked and at the end', () => {
    const { axes, held, contexts, vehicle, driving } = seat('driver');
    expect(contexts).toEqual(['car']);
    Object.assign(axes, { throttle: 0.7, steer: -0.4 });
    held.add('horn');
    driving.write(true);
    expect(vehicle.controls).toMatchObject({ throttle: 0.7, steer: -0.4, horn: true });
    driving.write(false);
    expect(vehicle.controls).toMatchObject({ throttle: 0, steer: 0, horn: false });
    driving.write(true);
    driving.end();
    expect(vehicle.controls).toMatchObject({ throttle: 0, steer: 0, horn: false });
    expect(contexts).toEqual([]);
  });

  it('a passenger touches nothing', () => {
    const { axes, fresh, vehicle, driving } = seat('passenger', 'police');
    axes.throttle = 1;
    fresh.add('lights').add('siren');
    driving.write(true);
    driving.switches();
    expect(vehicle.controls.throttle).toBe(0);
    expect(vehicle.lights).toBe('off');
    expect(vehicle.siren).toBe(false);
  });

  it('switches the lamps round, and a siren only where there is one', () => {
    const { fresh, vehicle, driving } = seat('driver'), seen: string[] = [];
    fresh.add('lights').add('siren');
    for (let i = 0; i < 3; i++) {
      driving.switches();
      seen.push(vehicle.lights);
    }
    expect(seen).toEqual(['low', 'high', 'off']);
    expect(vehicle.siren).toBe(false);
  });
});
