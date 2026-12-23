import { describe, expect, it } from 'vitest';
import { SeededRng } from '@core/math/rng.ts';
import { BLOCK, composeTheme, createInstrument, degreePitch, INSTRUMENT_IDS, MAKAMS, METERS, midiToHz, STROKES, suffix, USUL } from './index.ts';

const SR = 48000;

/** Strongest frequency within a semitone of `hz`, in cents away from it. */
function centsOff(x: Float32Array, hz: number): number {
  let best = 0;
  let at = 0;
  const n = 12000;
  for (let c = -60; c <= 60; c += 2) {
    const w = (2 * Math.PI * hz * 2 ** (c / 1200)) / SR;
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      const h = x[i + 4800]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
      re += h * Math.cos(w * i);
      im += h * Math.sin(w * i);
    }
    if (re * re + im * im > best) {
      best = re * re + im * im;
      at = c;
    }
  }
  return at;
}

function play(id: (typeof INSTRUMENT_IDS)[number], p: number, hit?: string): Float32Array {
  const ins = createInstrument(id, SR);
  ins.noteOn({ t: 0, d: 0.6, p, v: 0.8, hit }, 0);
  const x = new Float32Array(BLOCK * 160);
  const r = new Float32Array(BLOCK);
  for (let i = 0; i < x.length; i += BLOCK) ins.process(x.subarray(i, i + BLOCK), r, BLOCK);
  return x;
}

describe('theory', () => {
  it('fills every octave with 53 commas and every metre with its strokes', () => {
    for (const m of Object.values(MAKAMS)) {
      expect(m.steps.reduce((a, b) => a + b, 0), m.id).toBeCloseTo(53);
      expect(degreePitch(m, 7)).toBeCloseTo(12);
      // Practice and equal temperament stay within a third of a tone.
      for (let d = 0; d < 7; d++) expect(Math.abs(degreePitch(m, d) - degreePitch(m, d, true)), `${m.id} ${d}`).toBeLessThan(0.62);
    }
    for (const [id, u] of Object.entries(USUL)) for (const bar of u.bars) expect(bar.length, id).toBe(METERS[u.meter].steps);
  });

  it('keeps the quarter tones of uşşak', () => {
    expect(degreePitch(MAKAMS.ussak, 1)).toBeGreaterThan(1.4);
    expect(degreePitch(MAKAMS.ussak, 1)).toBeLessThan(1.6);
  });

  it('bends Turkish words', () => {
    expect(suffix.my('kitap')).toBe('kitabım');
    expect(suffix.at('sokak')).toBe('sokakta');
    expect(suffix.its('gece')).toBe('gecesi');
    expect(suffix.without('rüzgâr')).toBe('rüzgârsız');
    expect(suffix.many('gülüş')).toBe('gülüşler');
  });
});

describe('melody', () => {
  it('ends on the tonic, moves mostly by step and stays singable', () => {
    for (let seed = 0; seed < 40; seed++) {
      const makam = Object.values(MAKAMS)[seed % 12]!;
      const theme = composeTheme(new SeededRng(seed), { meter: METERS['4/4'], makam, bars: 8, chord: (b) => makam.loops[0]![b % 4]!, density: 0.45, centre: 5, range: 7 });
      const degs = theme.map((t) => t.deg);
      expect(((degs.at(-1)! % 7) + 7) % 7).toBe(0);
      const moves = degs.slice(1).map((d, i) => Math.abs(d - degs[i]!));
      expect(moves.filter((m) => m <= 2).length / moves.length).toBeGreaterThan(0.7);
      expect(Math.max(...degs) - Math.min(...degs)).toBeLessThanOrEqual(15);
      expect(theme.every((t, i) => i === 0 || t.s > theme[i - 1]!.s)).toBe(true);
    }
  });

  it('writes the same theme for the same seed and another one for another', () => {
    const make = (seed: number): string => JSON.stringify(composeTheme(new SeededRng(seed), { meter: METERS['9/8'], makam: MAKAMS.hicaz, bars: 4, chord: () => [0, 'maj'], density: 0.5, centre: 4, range: 7 }));
    expect(make(3)).toBe(make(3));
    expect(make(3)).not.toBe(make(4));
  });
});

describe('instruments', () => {
  it('all sound, without broken numbers or wild levels', () => {
    for (const id of INSTRUMENT_IDS) {
      const x = play(id, id === 'drums' || id === 'percussion' ? 0 : 57, id === 'drums' ? 'snare' : id === 'percussion' ? 'dum' : undefined);
      const peak = x.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
      expect(Number.isFinite(peak), id).toBe(true);
      expect(peak, id).toBeGreaterThan(0.01);
      expect(peak, id).toBeLessThan(1.4);
    }
    for (const hit of Object.keys(STROKES)) expect(play('percussion', 0, hit).some((v) => Math.abs(v) > 0.001), hit).toBe(true);
  });

  it('are in tune', () => {
    for (const id of ['baglama', 'oud', 'kanun', 'electricGuitar', 'rhodes', 'ney', 'clarinet'] as const) {
      for (const p of [50, 61.49, 73]) expect(Math.abs(centsOff(play(id, p), midiToHz(p))), `${id} ${p}`).toBeLessThanOrEqual(id === 'clarinet' || id === 'ney' ? 12 : 8);
    }
  });
});
