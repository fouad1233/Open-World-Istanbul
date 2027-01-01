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
    const mac = (chip?: string) => guessLevel({ gpu: card('apple metal-3'), ...desk, ...(chip && { chip: `ANGLE (Apple, ANGLE Metal Renderer: ${chip}, Unspecified Version)` }) });
    expect([mac('Apple M1'), mac('Apple M1 Max'), mac('Apple M3'), mac('Apple M4 Pro'), mac()].map((m) => m.level)).toEqual(['low', 'high', 'medium', 'high', 'medium']);
    expect(mac('Apple M1').max).toBe('ultra');
    expect(guessLevel({ gpu: card('intel gen-12lp'), ...desk })).toEqual({ level: 'medium', max: 'high' });
    expect(guessLevel({ gpu: card('SwiftShader', { software: true }), ...desk })).toEqual({ level: 'low', max: 'low' });
    expect(guessLevel({ gpu: card('qualcomm adreno-7xx'), mobile: true, memory: 8, cores: 8 })).toEqual({ level: 'medium', max: 'medium' });
    expect(guessLevel({ gpu: card('qualcomm adreno-6xx'), mobile: true, memory: 6, cores: 8 })).toEqual({ level: 'low', max: 'medium' });
    expect(guessLevel({ gpu: card('ANGLE (Mali-G57)', { backend: 'webgl2' }), mobile: true, memory: 4, cores: 8 })).toEqual({ level: 'low', max: 'low' });
  });

  it('knows a strong phone by the name of its chip where Chrome has no WebGPU for it', () => {
    const level = (name: string) => guessLevel({ gpu: card(name, { backend: 'webgl2' }), mobile: true, memory: 8, cores: 10 }).level;
    for (const strong of ['ANGLE (Samsung, ANGLE (Samsung Xclipse 960) on Vulkan 1.4.317, OpenGL ES 3.2)', 'Samsung Xclipse 940', 'Adreno (TM) 840', 'Adreno (TM) 750', 'Mali-G715-Immortalis MC11', 'Immortalis-G925']) expect(level(strong), strong).toBe('medium');
    for (const weak of ['Samsung Xclipse 920', 'Adreno (TM) 660', 'Mali-G78 MP14', 'Mali-G610 MC6', 'PowerVR D-Series', '']) expect(level(weak), weak).toBe('low');
  });

  it('fills the screen of a phone to its last pixel', () => {
    // Galaxy S26 on its side: 2340 x 1080.
    expect(canvasRatio('medium', 780, 360, 3)).toBe(3);
    expect(pixelRatio('medium', 780, 360, 3, 1)).toBe(2);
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

  it('gives a card with room left more pixels, up to those of the screen, and a canvas that shows them', () => {
    const [w, h] = [1440, 900], area = w * h, mega = (r: number) => (area * r * r) / 1e6;
    // Retina: the weakest preset by itself, and with half as many pixels again along each side.
    expect(mega(pixelRatio('low', w, h, 2, 1))).toBeCloseTo(0.76, 2);
    expect(mega(pixelRatio('low', w, h, 2, 1.5))).toBeCloseTo(1.71, 2);
    expect([mega(canvasRatio('low', w, h, 2)), mega(canvasRatio('low', w, h, 2, false, true))].map((v) => v.toFixed(1))).toEqual(['2.1', '3.7']);
    for (const l of LEVELS) {
      expect(pixelRatio(l, w, h, 1, 1.5)).toBeLessThanOrEqual(1);
      expect(canvasRatio(l, w, h, 2, false, true)).toBeLessThanOrEqual(2);
    }
  });

  it('asks half the work of a phone, under a picture as sharp as before', () => {
    // Galaxy S26 on its side.
    const [w, h, d] = [780, 360, 3], area = w * h;
    expect(area * pixelRatio('medium', w, h, d, 1, true) ** 2).toBeLessThan(0.76e6);
    expect(canvasRatio('medium', w, h, d, true)).toBeGreaterThan(2.6);
    const phone = presetFor('medium', { shadows: true, viewDistance: 1 }, true);
    expect(phone).toMatchObject({ level: 'medium', shadowCascades: 1, bloom: false });
    expect(phone.nearRadius).toBeGreaterThan(PRESETS.low.nearRadius);
    expect(presetFor('low', { shadows: true, viewDistance: 1 }, true)).toEqual(presetFor('low', { shadows: true, viewDistance: 1 }));
  });

  it('applies the settings of the player', () => {
    const p = presetFor('high', { shadows: false, viewDistance: 0.5 });
    expect(p).toMatchObject({ shadowCascades: 0, shadowMapSize: 0, nearRadius: PRESETS.high.nearRadius / 2 });
    expect('maxPixels' in p).toBe(false);
  });
});
