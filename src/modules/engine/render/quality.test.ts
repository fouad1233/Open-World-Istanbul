import { describe, expect, it } from 'vitest';
import { canvasRatio, guessLevel, LEVELS, pixelRatio, PRESETS, presetFor } from './quality.ts';

const card = (name: string, extra = {}) => ({ backend: 'webgpu' as const, name, software: false, maxTextureSize: 16384, ...extra });
const desk = { mobile: false, memory: 8, cores: 8 };

describe('quality', () => {
  it('costs more with every level', () => {
    for (const key of ['maxPixels', 'shadowMapSize', 'shadowDistance', 'nearRadius', 'midRadius', 'farRadius', 'maxVehicles', 'maxPedestrians'] as const) {
      const row = LEVELS.map((l) => PRESETS[l][key]);
      expect(row, key).toEqual([...row].sort((a, b) => a - b));
    }
  });

  it('guesses from the graphics card', () => {
    expect(guessLevel({ gpu: card('nvidia lovelace'), ...desk })).toEqual({ level: 'high', max: 'ultra' });
    expect(guessLevel({ gpu: card('apple metal-3'), ...desk }).level).toBe('high');
    expect(guessLevel({ gpu: card('intel gen-12lp'), ...desk })).toEqual({ level: 'medium', max: 'high' });
    expect(guessLevel({ gpu: card('SwiftShader', { software: true }), ...desk })).toEqual({ level: 'low', max: 'low' });
    expect(guessLevel({ gpu: card('qualcomm adreno-7xx'), mobile: true, memory: 8, cores: 8 })).toEqual({ level: 'medium', max: 'medium' });
    expect(guessLevel({ gpu: card('qualcomm adreno-6xx'), mobile: true, memory: 6, cores: 8 })).toEqual({ level: 'low', max: 'medium' });
    expect(guessLevel({ gpu: card('ANGLE (Mali-G57)', { backend: 'webgl2' }), mobile: true, memory: 4, cores: 8 })).toEqual({ level: 'low', max: 'low' });
  });

  it('never shades more pixels than the level allows', () => {
    for (const l of LEVELS) for (const [w, h, d] of [[390, 844, 3], [1920, 1080, 1], [3840, 2160, 2]] as const) {
      const r = pixelRatio(l, w, h, d, 1);
      expect(w * h * r * r).toBeLessThanOrEqual(PRESETS[l].maxPixels * 1.001);
      expect(r).toBeLessThanOrEqual(d);
    }
    expect(pixelRatio('high', 1920, 1080, 1, 1)).toBe(1);
  });

  it('never lets the picture turn to mush, and enlarges it to a sharp canvas', () => {
    // The screen of a MacBook in full screen, on the weakest preset with the governor at its lowest step.
    const [w, h, d] = [2000, 1250, 2], r = pixelRatio('low', w, h, d, 0.55), c = canvasRatio('low', w, h, d);
    expect(w * h * r * r).toBeGreaterThan(0.64e6);
    expect(w * h * c * c).toBeGreaterThan(2e6);
    for (const l of LEVELS) {
      expect(canvasRatio(l, w, h, d)).toBeGreaterThanOrEqual(pixelRatio(l, w, h, d, 1));
      expect(canvasRatio(l, 1280, 720, 1)).toBe(1);
      // A small window never gets more pixels than it has.
      expect(pixelRatio(l, 640, 360, 1, 0.55)).toBeLessThanOrEqual(1);
    }
  });

  it('applies the settings of the player', () => {
    const p = presetFor('high', { shadows: false, viewDistance: 0.5 });
    expect(p).toMatchObject({ shadowCascades: 0, shadowMapSize: 0, nearRadius: PRESETS.high.nearRadius / 2 });
    expect('maxPixels' in p).toBe(false);
  });
});
