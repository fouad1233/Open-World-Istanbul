/** A stretch of the Blachernae wall of the 12th century: high, thick, one line without moat, big towers close together. Runs measured from the map. */
import type { LandmarkBuilder, Vec3 } from '@contracts';
import { curtainWall, wallGate, wallTower } from '@kit/fortress/index.ts';
import data from './blachernae.json' with { type: 'json' };

interface Tower { x: number; y: number; z: number; ry: number; w: number; h: number }
interface Part { runs: Vec3[][]; towers: Tower[]; gates: Array<{ x: number; y: number; z: number; ry: number; /** Passage and drawn wall; 5 and 20 m if not given. */ w?: number; length?: number }> }

export function blachernae(id: 'north' | 'south'): LandmarkBuilder {
  const part = (data as unknown as Record<string, Part>)[id]!;
  return {
    build(b) {
      for (const path of part.runs) curtainWall(b, { path, h: 13, thickness: 5, style: 'theodosian', decay: 0.2, ivy: 0.35, seed: 8 });
      part.towers.forEach((t, i) => b.at(t, () => wallTower(b, { shape: i % 3 === 1 ? 'horseshoe' : 'square', w: t.w, h: t.h, decay: 0.2, ivy: 0.3, footing: 3, seed: 60 + i })));
      for (const g of part.gates) b.at(g, () => wallGate(b, { towers: false, length: g.length ?? 20, w: g.w ?? 5, h: 5.5, wallH: 12, leaves: false, seed: 3 }));
    },
  };
}
