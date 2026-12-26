import { describe, expect, it } from 'vitest';
import type { AudioService, Vehicle } from '@contracts';
import { VehicleVoices } from './vehicle-voices.ts';

const car = (id: number, x: number, horn = false): Vehicle =>
  ({
    id, mode: 'kinematic', engineOn: true, speed: 0, rpm: 800, gear: 1, yaw: 0, skid: 0, position: { x, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 },
    controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0, horn, boost: 0, collective: 0 },
    def: { class: 'sedan', kind: 'car', tags: [], sound: { engine: 'i4', horn: 'car' }, physics: { type: 'car', gears: [3, 2, 1], redlineRpm: 6500, topSpeedKmh: 180 } },
  }) as unknown as Vehicle;

function setup() {
  const playing: string[] = [];
  const audio = {
    play(id: string) {
      playing.push(id);
      return { setPosition() {}, setParam() {}, stop: () => void playing.splice(playing.indexOf(id), 1) };
    },
  } as unknown as AudioService;
  const ear = { x: 0, y: 0, z: 0, rightX: 1, rightZ: 0, vx: 0, vy: 0, vz: 0 }, voices = new VehicleVoices(audio);
  return { playing, voices, run: (all: Vehicle[], own: Vehicle | null = null, frames = 40) => { for (let i = 0; i < frames; i++) voices.update(1 / 30, all, ear, { own }); } };
}
const count = (list: string[], id: string): number => list.filter((x) => x === id).length;

describe('VehicleVoices', () => {
  it('gives the eleven nearest vehicles a voice, and always the own one', () => {
    const { playing, voices, run } = setup(), all = Array.from({ length: 40 }, (_, i) => car(i, 3 + i * 2));
    run(all);
    expect(voices.count).toBe(11);
    all.push(car(99, 0));
    run(all, all[40]);
    expect(voices.count).toBe(12);
    // Everybody drives away except the last ones: these get the voices.
    for (const v of all.slice(0, 20)) (v.position as { x: number }).x += 500;
    run(all, all[40], 60);
    expect(count(playing, 'engine.i4')).toBe(12);
  });
  it('lets one neighbour honk at a time, and only nearby', () => {
    const { playing, run } = setup(), all = [car(1, 10, true), car(2, 12, true), car(3, 60, true)];
    run(all);
    expect(count(playing, 'horn.car')).toBe(1);
    all[0]!.controls.horn = false;
    run(all);
    expect(count(playing, 'horn.car')).toBe(1);
    all[1]!.controls.horn = false;
    run(all);
    expect(count(playing, 'horn.car')).toBe(0);
  });
});
