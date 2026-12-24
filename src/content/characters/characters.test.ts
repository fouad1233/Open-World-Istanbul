/** Every kind of person: complete, and believable for many seeds. */
import { describe, expect, it } from 'vitest';
import type { CharacterArchetype } from '@contracts';
import { SeededRng } from '@core';
import { prop } from '@kit/props/index.ts';

const kinds = Object.entries(import.meta.glob<CharacterArchetype>('./*/index.ts', { eager: true, import: 'default' }));

describe.each(kinds.map(([path, kind]) => [path.split('/')[1]!, kind] as const))('%s', (folder, kind) => {
  it('is called like its folder and can speak', () => {
    expect(kind.id).toBe(folder);
    for (const when of ['greet', 'bump', 'scared', 'angry', 'idle'] as const) expect(kind.lines.some((l) => l.when === when), when).toBe(true);
    for (const l of kind.lines) expect(l.tr.length * l.en.length).toBeGreaterThan(0);
    if (kind.carries) expect(prop(kind.carries)).toBeTruthy();
  });

  it('gives different people with sound values', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const look = kind.look(new SeededRng(seed));
      seen.add(JSON.stringify(look));
      for (const c of [look.skin, look.hair.color, look.top.color, look.top.accent, look.bottom.color, look.shoes.color, look.hat?.color, look.backpack]) if (c !== undefined) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      expect(look.height).toBeGreaterThan(1.1);
      expect(look.height).toBeLessThan(1.95);
      expect(look.build).toBeGreaterThanOrEqual(0);
      expect(look.build).toBeLessThanOrEqual(1);
      if (look.sex === 'female' || look.age === 'child') expect(look.beard ?? 'none').toBe('none');
    }
    expect(seen.size).toBeGreaterThan(55);
  });
});
