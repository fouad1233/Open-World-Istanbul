import type { LandmarkBuilder, Vec2 } from '@contracts';
import { body } from './parts/body.ts';
import { over, plain, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import { plant } from './parts/roof.ts';
import { WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Institute of Nanotechnology: a long low house with a glazed eight-sided dome in the middle. Origin: middle of the footprint; -Z looks south to the
 * lawn of the spring festival. Plan: OpenStreetMap; form after an aerial photograph (Kent Akademisi 2021) and the official campus map.
 */
const PLAN: readonly Vec2[] = [[34.9, 0], [32.2, 0], [32.2, 12.6], [-24.3, 7.3], [-34.9, 7.3], [-34.9, -4.4], [-24.2, -4.4], [-24.2, -7.6], [-9.6, -7.6], [-3, -10], [2.9, -7.7], [6.9, -7.7], [6.9, -13], [34.9, -13]];
const windows: Dress = punched({ wall: ['plaster', '#d9d8d2'], size: [2.1, 1.5], sill: 1, every: 3.4, margin: 0.8, plinth: [0.5, ['concrete', '#a3a19b']], glazing: { grid: [2, 1], frame: WHITE_METAL } });

export default {
  build(b) {
    const roof = body(b, { plan: PLAN, storeys: [4.2], parapet: 0.6, wall: plain(['plaster', '#d9d8d2']), coping: WHITE, sides: { front: windows, back: windows, left: windows, right: windows }, edges: { 9: over(windows, (f) => doorway(f, { w: 2.6, h: 2.5, d: 0.08, steps: 1, main: true })) } });
    body(b, { plan: [[8, -12.4], [31.6, -12.4], [31.6, -1.6], [8, -1.6]], y: roof, storeys: [3.4], parapet: 0.5, wall: windows, coping: WHITE });
    b.at(-3, roof, -1.4, () => {
      b.mat(...WHITE).cylinder(6.4, 1, { segments: 8, flat: true, start: Math.PI / 8, caps: false });
      b.mat('glass-dark', '#7f8f8e').at(0, 1, 0, () => b.dome(6.2, { rise: 2.9, segments: 8, flat: true, start: Math.PI / 8 }));
      if (b.detail) for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, k = i % 2 ? Math.cos(Math.PI / 8) : 1, at = (t: number): readonly [number, number, number] => [Math.cos(a) * 6.28 * k * Math.cos(t), 1.03 + 2.94 * Math.sin(t), Math.sin(a) * 6.28 * k * Math.cos(t)];
        b.mat(...WHITE_METAL).tube([0, 0.35, 0.7, 1.05, 1.4].map(at), 0.06, { segments: 4 });
      }
    });
    if (b.detail) b.at(-3, 3.3, -10.6, () => b.mat('metal-painted', '#22314e').text('NANOTEKNOLOJİ ENSTİTÜSÜ', 0.34, { depth: 0.05 }));
    plant(b, { x: 20, z: 3, y: roof }, 8, 2);
    plant(b, { x: -18, z: 0, y: roof }, 6, 0);
  },
} satisfies LandmarkBuilder;
