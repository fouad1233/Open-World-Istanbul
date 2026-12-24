import { describe, expect, it } from 'vitest';
import { WaveBank } from './wave-bank.ts';
import { numbers, waveSurface, type Algebra, waveAt } from './wave-formula.ts';

/** The same algebra with every step rounded to 32 bits, as a graphics card computes it. */
const f = Math.fround;
const singles: Algebra<number> = {
  num: f, add: (a, b) => f(a + b), mul: (a, b) => f(a * b), sin: (a) => f(Math.sin(a)), cos: (a) => f(Math.cos(a)), exp: (a) => f(Math.exp(a)),
};

/** 18 km from the middle of the map, after two hours, in a gale from the south-south-west. */
function gale(): WaveBank {
  const bank = new WaveBank();
  bank.update(7200, 6.5, -17.8, 17408, -11264);
  return bank;
}

describe('waves', () => {
  it('are the same in single precision (shader) and double precision (heightAt)', () => {
    const bank = gale();
    let worst = 0, highest = 0;
    for (let i = 0; i < 4000; i++) {
      const x = ((i * 137.13) % 900) - 450, z = ((i * 71.77) % 900) - 450;
      const slots = bank.slots.map((s) => ({ kx: f(s.kx), kz: f(s.kz), phase: f(s.phase), amplitude: f(s.amplitude), gain: 1 }));
      const gpu = waveSurface(singles, f(x), f(z), slots, { phaseA: f(bank.warp.phaseA), phaseB: f(bank.warp.phaseB) });
      const cpu = bank.height(17408 + x, -11264 + z, 1);
      worst = Math.max(worst, Math.abs(gpu.height - cpu));
      highest = Math.max(highest, cpu);
    }
    expect(highest).toBeGreaterThan(1);
    expect(worst).toBeLessThan(0.002);
  });

  it('do not move when the local origin jumps', () => {
    const a = gale(), b = new WaveBank();
    b.update(7200, 6.5, -17.8, 16384, -10240);
    for (let i = 0; i < 50; i++) expect(a.height(17000 + i * 13, -11000 + i * 7, 0.6)).toBeCloseTo(b.height(17000 + i * 13, -11000 + i * 7, 0.6), 6);
  });

  it('have normals that fit their heights', () => {
    const bank = gale(), e = 0.01, n = { x: 0, y: 1, z: 0 };
    for (let i = 0; i < 60; i++) {
      const x = 17300 + i * 5.3, z = -11300 + i * 3.1;
      bank.normal(x, z, 0.8, n);
      expect(-n.x / n.y).toBeCloseTo((bank.height(x + e, z, 0.8) - bank.height(x - e, z, 0.8)) / (2 * e), 3);
      expect(-n.z / n.y).toBeCloseTo((bank.height(x, z + e, 0.8) - bank.height(x, z - e, 0.8)) / (2 * e), 3);
    }
  });

  it('reach the promised significant height and average to zero', () => {
    const bank = gale();
    let sum = 0, square = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const h = bank.height(17408 + ((i * 1381.7) % 5000), -11264 + ((i * 977.3) % 5000), 1);
      sum += h;
      square += h * h;
    }
    expect(Math.abs(sum / n)).toBeLessThan(0.05);
    expect(4 * Math.sqrt(square / n)).toBeGreaterThan(bank.openHeight * 0.85);
    expect(4 * Math.sqrt(square / n)).toBeLessThan(bank.openHeight * 1.15);
  });

  it('are lower where the water is sheltered and in light wind', () => {
    const calm = new WaveBank();
    calm.update(0, 2, 3, 0, 0);
    expect(calm.openHeight).toBeLessThan(0.45);
    const bank = gale(), rms = (exposure: number): number => Math.sqrt(Array.from({ length: 900 }, (_, i) => bank.height(17408 + i * 7.7, -11264 + i * 3.3, exposure) ** 2).reduce((a, b) => a + b) / 900);
    expect(rms(0.15)).toBeLessThan(rms(1) * 0.15);
  });

  it('never jump while the wind turns', () => {
    const bank = new WaveBank();
    let last = NaN;
    for (let i = 0; i < 1000; i++) {
      const a = (i / 1000) * Math.PI * 2;
      bank.update(5, Math.cos(a) * 12, Math.sin(a) * 12, 0, 0);
      const h = bank.height(120, -340, 1);
      if (i) expect(Math.abs(h - last)).toBeLessThan(0.06);
      last = h;
    }
  });

  it('uses the same number of operations for both sides', () => {
    const bank = gale(), s = bank.slots.map((x) => ({ ...x, gain: 1 }));
    expect(waveSurface(numbers, 3, 4, s, bank.warp).height).toBe(bank.height(17411, -11260, 1));
  });
});

it('the fast copy for numbers gives what the shared formula gives', () => {
  const waves = Array.from({ length: 9 }, (_, i) => ({ kx: 0.02 * (i + 1), kz: 0.05 * Math.sin(i), amplitude: i === 4 ? 0 : 0.3 / (i + 1), phase: i * 1.7, gain: 0.8 }));
  const warp = { phaseA: 0.4, phaseB: 2.1 }, out = { height: 0, slopeX: 0, slopeZ: 0 };
  for (let k = 0; k < 40; k++) {
    const x = k * 37.3 - 600, z = k * -21.7 + 90, a = waveSurface(numbers, x, z, waves, warp), b = waveAt(x, z, waves, warp, out);
    expect(b.height).toBeCloseTo(a.height, 9);
    expect(b.slopeX).toBeCloseTo(a.slopeX, 9);
    expect(b.slopeZ).toBeCloseTo(a.slopeZ, 9);
  }
});
