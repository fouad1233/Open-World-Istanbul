/** The small neighbours of the architecture faculty: one or two white storeys with a red roof edge, nobody has photographed them. */
import type { ModelBuilderApi } from '@contracts';
import { body, rect } from './body.ts';
import { over, punched, WHITE_FRAME, type Dress } from './dress.ts';
import { doorway } from './entrance.ts';
import { RED, WHITE } from './skins.ts';

/** Block `w` x `d`; the door is in the middle of its long front. */
export function annex(b: ModelBuilderApi, w: number, d: number, storeys: number, name: string): void {
  const rooms: Dress = punched({ wall: WHITE, size: [1.9, 1.5], sill: 0.95, every: 3.4, margin: 0.7, glazing: { grid: [3, 1], frame: WHITE_FRAME, tint: '#55666f' } });
  const edged: Dress = over(rooms, (f) => f.skin(RED).block(0, f.h - 0.75, f.w, f.h, 0.14));
  body(b, { plan: rect(0, 0, w, d), storeys: Array.from({ length: storeys }, () => 3.4), parapet: 0.7, wall: edged, coping: RED, sides: { front: over(edged, (f) => {
    f.skin(WHITE).block(f.w / 2 - 1.9, 2.75, f.w / 2 + 1.9, 2.95, 1.3);
    doorway(f, { w: 2, h: 2.4, d: 0.08, steps: 1, name, letters: [0.3, 3, 0.16], main: true });
  }) } });
}
