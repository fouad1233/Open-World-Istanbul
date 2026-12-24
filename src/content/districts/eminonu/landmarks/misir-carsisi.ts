import type { LandmarkBuilder } from '@contracts';
import { Parts } from '@kit/ottoman/index.ts';
import { bazaarArm, SECTION } from './parts/bazaar-arm.ts';
import { crossing, gateBlock } from './parts/bazaar-gate.ts';

/** Axes of the two streets, their crossing on the floor (1 m in 20 up from the sea), and where the shops of each arm begin and end. */
const AXIS_X = -34, AXIS_Z = 25.6, CROSS = 4.75, FRONT = -81.4, HEAD = 15.4, FAR = 101.3, TAIL = 13.3, FAR_FLOOR = 7.1, START = 0.7;

/**
 * Spice Bazaar, Mısır Çarşısı (Kâzım Ağa and Mustafa Ağa, 1664): two vaulted streets of about 85 and 115 m in the shape of an L, 6 gates, domed heads at both ends.
 * All of it can be walked. Origin: 34 m beside the axis of the short arm (nothing stands there); −Z = main gate towards the New Mosque, +X = long arm.
 * y = 0 is the pavement at the main gate; both floors climb with the street outside. Plan from the outline of the map; heights estimated from photographs.
 */
export default {
  build(b) {
    const parts = new Parts(), short = AXIS_Z - SECTION.core - FRONT - HEAD, long = FAR - TAIL - AXIS_X - SECTION.core;
    parts.at(b, { x: AXIS_X, z: FRONT }, () => gateBlock(b, parts, { width: 31, depth: HEAD, rise: START, domes: [3, 2], anchor: 'gate.main' }));
    parts.at(b, { x: FAR, y: FAR_FLOOR, z: AXIS_Z, ry: -Math.PI / 2 }, () => gateBlock(b, parts, { width: 29, depth: TAIL, domes: [3, 2], anchor: 'gate.far' }));
    parts.at(b, { x: AXIS_X, y: CROSS, z: AXIS_Z }, () => crossing(b, parts, SECTION.street, SECTION.core, SECTION.outside));
    // Inner corner of the L, where the small shops of both arms meet.
    b.mat('plaster-worn', '#d8c9a8').box(4.8, 7.2, 4.8, { x: -23.9, y: 2.6, z: 15.5, skip: 'b' }).mat('lead').box(5, 0.15, 5, { x: -23.9, y: 9.8, z: 15.5, skip: 'b' }).collideBox(4.8, 6, 4.8, { x: -23.9, y: 3, z: 15.5 });
    parts.flush(b, b.lod ? 2 : 1);
    // The arms are tilted as a whole, so each collects its own parts.
    b.at({ x: AXIS_X, y: START, z: FRONT + HEAD }, () => void b.at({ rx: -Math.atan((CROSS - START) / short) }, () => {
      const own = new Parts();
      bazaarArm(b, own, { length: short, bays: 14, gates: [[7, 1]], corner: 1 });
      own.flush(b, b.lod ? 0 : 3);
    }));
    b.at({ x: AXIS_X + SECTION.core, y: CROSS, z: AXIS_Z, ry: Math.PI / 2 }, () => void b.at({ rx: -Math.atan((FAR_FLOOR - CROSS) / long) }, () => {
      const own = new Parts();
      bazaarArm(b, own, { length: long, bays: 19, gates: [[9, -1]], corner: 1, cornerFirst: true, shift: 3 });
      own.flush(b, b.lod ? 0 : 3);
    }));
    for (let i = 0; i < 6; i++) b.anchor(`queue.${i + 1}`, [AXIS_X + (i % 2 ? 2.2 : -2.2), START + 0.4 + i * 0.55, FRONT + HEAD + 8 + i * 12], i % 2 ? -Math.PI / 2 : Math.PI / 2);
    b.anchor('photo.1', [AXIS_X, 0, FRONT - 14], Math.PI);
  },
} satisfies LandmarkBuilder;
