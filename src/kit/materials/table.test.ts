import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHARP_LAYERS } from '../render/surface-files.ts';
import { LOOSE_TEXTURES, MASK_TEXTURES, MATERIALS, TEXTURE_IDS, material } from './table.ts';

const file = (size: number, id: string): URL => new URL(`../../../public/textures/${size}/${id}.webp`, import.meta.url);

describe('material table', () => {
  it('has every texture layer on disk, and the sharp ones twice', () => {
    const missing = TEXTURE_IDS.filter((id) => id !== 'flat' && !(existsSync(file(512, id)) && (!SHARP_LAYERS.has(id) || existsSync(file(1024, id)))));
    expect(SHARP_LAYERS.size).toBeGreaterThan(10);
    expect(missing).toEqual([]);
  });

  it('uses cut-out layers only for foliage, and foliage only with cut-out layers', () => {
    for (const m of MATERIALS) expect([m.id, m.renderClass === 'foliage']).toEqual([m.id, MASK_TEXTURES.has(m.texture)]);
  });

  it('lets light through solid cloth only, and never through a loose layer: both share one number on the card', () => {
    const thin = MATERIALS.filter((m) => m.thin > 0);
    expect(thin.map((m) => m.id)).toContain('canvas-awning');
    for (const m of thin) expect([m.id, m.renderClass, LOOSE_TEXTURES.has(m.texture)]).toEqual([m.id, 'solid', false]);
  });

  it('knows every name once and helps with a wrong one', () => {
    expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length);
    expect(() => material('leed')).toThrow(/Unknown material/);
    expect(() => material('plastr')).toThrow(/plaster/);
  });
});
