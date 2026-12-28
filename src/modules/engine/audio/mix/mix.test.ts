import { describe, expect, it } from 'vitest';
import { SOUND_IDS, soundInfo } from '../catalogue.ts';
import { COMPUTER, distanceGain, electVoices, hear, type Candidate, type Ear, type Heard } from './hearing.ts';
import { impulseResponse, SPACES } from './impulse.ts';

const ear: Ear = { x: 0, y: 0, z: 0, rightX: 1, rightZ: 0, vx: 0, vy: 0, vz: 0 };
const out: Heard = { gain: 0, pan: 0, cutoff: 0, rate: 0, distance: 0 };

describe('hearing', () => {
  it('halves the volume at the reference distance and ends in silence', () => {
    expect(distanceGain(0, 5)).toBe(1);
    expect(distanceGain(5, 5)).toBeCloseTo(0.5);
    expect(distanceGain(40, 5) / distanceGain(80, 5)).toBeCloseTo(17 / 9, 1);
    expect(distanceGain(300, 5)).toBe(0);
  });
  it('puts a source on the right to the right, and loses treble behind the head and with distance', () => {
    expect(hear(ear, 20, 0, 0, 0, 0, 0, 5, out).pan).toBeGreaterThan(0.7);
    const front = hear(ear, 0, 0, -20, 0, 0, 0, 5, out).cutoff, back = hear(ear, 0, 0, 20, 0, 0, 0, 5, out).cutoff;
    expect(back).toBeLessThan(front);
    expect(hear(ear, 0, 0, -1000, 0, 0, 0, 90, out).cutoff).toBeLessThan(2500);
  });
  it('raises the pitch of what comes closer', () => {
    expect(hear(ear, 0, 0, -50, 0, 0, 34.3, 5, out).rate).toBeCloseTo(1 / 0.9, 3);
    expect(hear(ear, 0, 0, -50, 0, 0, -34.3, 5, out).rate).toBeCloseTo(1 / 1.1, 3);
  });
});

describe('election', () => {
  const make = (n: number, o: Partial<Candidate>): Candidate[] => Array.from({ length: n }, (_, i) => ({ score: 0.1 + i / 1000, sounding: false, heavy: false, loop: false, most: Infinity, id: `${i}`, ...o }));
  it('keeps the limits and prefers the loudest', () => {
    const all = [...make(100, {}), ...make(50, { heavy: true, score: 1 })];
    const best = electVoices(all, []);
    expect(best).toHaveLength(COMPUTER.voices);
    expect(best.filter((c) => c.heavy)).toHaveLength(COMPUTER.heavy);
  });
  it('keeps room for single sounds, so that a shot throws no engine out', () => {
    const best = electVoices([...make(40, { loop: true, score: 1 }), ...make(5, { score: 0.01 })], []);
    expect(best.filter((c) => c.loop)).toHaveLength(COMPUTER.loops);
    expect(best.filter((c) => !c.loop)).toHaveLength(5);
  });
  it('takes only so many of a kind', () => {
    const best = electVoices([...make(8, { id: 'engine.diesel', most: 3 }), ...make(2, { id: 'horn' })], []);
    expect(best.filter((c) => c.id === 'engine.diesel').map((c) => Math.round(c.score * 1000))).toEqual([107, 106, 105]);
    expect(best).toHaveLength(5);
  });
  it('leaves out what nobody can hear, and does not swap equals', () => {
    expect(electVoices(make(5, { score: 0.0001 }), [])).toHaveLength(0);
    const old = { score: 0.1, sounding: true, heavy: false, loop: true, most: 9, id: 'a' }, rival = { score: 0.12, sounding: false, heavy: false, loop: true, most: 9, id: 'b' };
    expect(electVoices([rival, old], [], { voices: 1, heavy: 1, loops: 1 })).toEqual([old]);
  });
});

it('impulse responses have unit energy, no offset and end silent', () => {
  for (const [name, spec] of Object.entries(SPACES)) {
    for (const c of impulseResponse(spec, 24000, name)) {
      const energy = c.reduce((a, x) => a + x * x, 0);
      expect(energy).toBeGreaterThan(0.6);
      expect(energy).toBeLessThan(1.4);
      expect(Math.abs(c[c.length - 1]!)).toBeLessThan(1e-3);
    }
  }
});

it('every sound has a bus, a range and a weight', () => {
  expect(SOUND_IDS.length).toBeGreaterThan(140);
  for (const id of SOUND_IDS) {
    const i = soundInfo(id);
    expect(i.ref, id).toBeGreaterThan(0);
    expect(i.weight, id).toBeGreaterThan(0);
  }
  expect(soundInfo('horn.ferry')).toMatchObject({ bus: 'sfx', ref: 90, loop: true });
  expect(soundInfo('ui.click')).toMatchObject({ bus: 'ui', loop: false });
});
