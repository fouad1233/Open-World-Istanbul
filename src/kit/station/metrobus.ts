import type { Vec2 } from '@contracts';
import { departureBoard, ticketMachine } from '../props/street/stops.ts';
import { turnstiles } from '../waterfront/pier-parts.ts';
import { footbridge } from './footbridge.ts';
import { type B, PLATFORM, bar, circle, copies, fit, glassPane, lampLine, plate, platformBench } from './parts.ts';
import { railPlatform } from './railway.ts';
import { TRANSIT, nameBoard } from './symbol.ts';

export interface MetrobusOptions {
  name?: string;
  length?: number;
  width?: number;
  /** Footbridge with stairs to the platform and to both sides of the motorway, `span` metres between the outer stairs. */
  bridge?: boolean;
  span?: number;
  /** Asphalt of the two bus lanes; switch it off where the map already draws them. */
  lanes?: boolean;
  color?: string;
}

/** Metrobus station along z in the middle of a motorway, road at y = 0: island platform (buses run on the left here), white wing roof on Y posts, glass screens, turnstiles at the foot of the stairs, fenced lanes, footbridge over the carriageways. */
export function metrobusStation(b: B, o: MetrobusOptions = {}): void {
  const { name = 'ÇINARALTI', length = 60, width = 5.4, bridge = true, span = 44, lanes = true, color = TRANSIT.bus } = o, { h } = PLATFORM.bus, lane = 3.9, fence = width / 2 + lane + 0.35;
  railPlatform(b, { length, width, h, edges: 'both', foot: 0.2, color: '#b5b1a8' });
  const far = length + 30;
  for (const s of [-1, 1]) {
    const x = s * (width / 2 + lane / 2);
    if (lanes) b.mat('asphalt', '#55514f').box(lane, 0.06, far, { x, y: -0.05 });
    b.mat('concrete', '#c0bcb2');
    bar(b, [[-0.3, 0], [0.3, 0], [0.24, 0.2], [0.11, 0.45], [0.09, 0.85], [-0.09, 0.85], [-0.11, 0.45], [-0.24, 0.2]], far, { x: s * fence });
    b.collideBox(0.4, 1.8, far, { x: s * fence });
    if (b.lod === 2) continue;
    if (lanes) b.mat('line-yellow').box(0.14, 0.01, far, { x: s * (width / 2 + lane - 0.15), y: 0.01, skip: 'b' });
    // Mesh fence on the barrier against crossing on foot.
    copies(b, fit(far, 2.5, 0.1).map((z) => ({ x: s * fence, y: 0.85, z })), (c) => c.mat('metal-painted', '#6b767c').box(0.05, 1.1, 0.05));
    if (b.detail) b.at({ x: s * fence, y: 0.85, ry: Math.PI / 2 }, (c) => c.mat('metal-painted', '#6b767c').lattice(far, 1.05, { pattern: 'vertical', step: 0.28, bar: 0.012, depth: 0.012, border: 0.04 }));
  }
  const roofL = length - 11, z0 = -4.2, eave = 3.35;
  // Gull wing of white sheet on Y posts.
  const wing: Vec2[] = [[-width / 2 - 0.9, eave + 0.75], [-width / 4, eave + 0.38], [0, eave], [width / 4, eave + 0.38], [width / 2 + 0.9, eave + 0.75]];
  b.mat('metal-painted', '#e9ebea').at(0, 0, z0, (c) => bar(c, [...wing, ...[...wing].reverse().map(([x, y]): Vec2 => [x, y + 0.14])], roofL));
  b.mat('metal-painted', color).at(0, 0, z0, (c) => { for (const s of [-1, 1]) c.box(0.08, 0.3, roofL + 0.1, { x: s * (width / 2 + 0.92), y: eave + 0.68 }); });
  if (b.lod < 2) b.at(0, h, 0, (c) => {
    const posts = fit(roofL, 6, 2).map((z) => z + z0);
    copies(c, posts.map((z) => ({ x: 0, z })), (d) => {
      d.mat('metal-painted', '#eceeee').cylinder(0.14, 2.3, { segments: d.detail ? 12 : 5 });
      for (const s of [-1, 1]) d.tube([[0, 2.2, 0], [s * 0.7, 2.95, 0], [s * width * 0.42, eave + 0.32 - h, 0]], 0.075, { segments: d.detail ? 8 : 4 });
    });
    for (const z of posts) c.collideCylinder(0.16, 2.4, { z });
    for (const [i, z] of posts.entries()) if (i % 2 && i < posts.length - 1) {
      glassPane(c, 3.6, 1.9, { z: z + 3, y: 0.15, ry: Math.PI / 2 });
      c.collideBox(0.1, 2, 3.6, { z: z + 3 });
      for (const s of [-1, 1]) c.at({ x: s * 0.42, z: z + 3, ry: (s * -Math.PI) / 2 }, (d) => platformBench(d, { w: 2.4, back: false }));
      c.at({ y: 2.25, z: z + 1.2 }, (d) => { nameBoard(d, name, { color: '#8a1f2b', w: 2.6, h: 0.42, double: true }); d.mat('steel').mirrorX((e) => e.box(0.04, 0.9, 0.04, { x: 0.9, y: 0.4, z: -0.035 })); });
    }
    for (const z of [posts[1]! - 1.5, posts[posts.length - 2]! + 1.5]) for (const s of [-1, 1]) c.at({ x: s * width * 0.27, y: 2.4, z }, (d) => { departureBoard(d, [['34G', s < 0 ? 'BEYLİKDÜZÜ' : 'SÖĞÜTLÜÇEŞME', '1'], ['34', s < 0 ? 'AVCILAR' : 'ZİNCİRLİKUYU', '2']], { w: 1.5, h: 0.46 }); d.mat('steel').box(0.05, 0.8, 0.05, { y: 0.4, z: 0.03 }); });
    lampLine(c, roofL - 2, { y: eave - 0.02 - h, x: 0.3, gap: 11 });
    // Gates across the platform, before the stairs of the bridge.
    const zg = z0 + roofL / 2 - 0.4;
    c.at({ z: zg }, (d) => { turnstiles(d, { count: 4, color }); d.at({ x: width / 2 - 0.55, z: 2.2, ry: Math.PI / 2 }, (e) => ticketMachine(e, { color })); });
    // Round lit flag of the line at both ends.
    for (const z of [-length / 2 + 1, zg + 0.9]) c.at({ x: -width / 2 + 0.7, z }, (d) => { d.mat('metal-painted', '#4d565c').cylinder(0.06, 4.6, { segments: 8 }); busDisc(d, 0.95, 4.5, color); });
  });
  // One flight leads from the bridge down to the free end of the platform behind the gates.
  if (bridge) b.at(0, 0, length / 2 + 9.5, (c) => footbridge(c, { span, clear: 5.6, dir: -1, color: '#7a2733', middle: [{ x: 0, y: h }] }));
  b.anchor('platform.1', [-width / 2 + 0.9, h, z0], Math.PI / 2).anchor('platform.2', [width / 2 - 0.9, h, z0], -Math.PI / 2);
}

/** Round lit sign with a bus seen from the front, readable from both sides; `y` = its lower edge. */
export function busDisc(b: B, size: number, y: number, color: string = TRANSIT.bus): void {
  const r = size / 2;
  b.at(0, y, 0, (c) => {
    c.mat('metal-painted', color);
    plate(c, circle(r, c.detail ? 28 : 10, 0, r), 0.12, { z: 0.06 });
    if (!c.detail) return;
    for (const ry of [0, Math.PI]) c.at({ ry }, (d) => {
      d.mat('glass-lit', '#ffffff').box(r * 0.95, r * 0.95, 0.02, { y: r * 0.6, z: -0.07 });
      d.mat('metal-painted', color).box(r * 0.75, r * 0.4, 0.015, { y: r * 0.98, z: -0.085 }).box(r * 0.16, r * 0.12, 0.015, { x: r * 0.3, y: r * 0.68, z: -0.085 }).box(r * 0.16, r * 0.12, 0.015, { x: -r * 0.3, y: r * 0.68, z: -0.085 });
      d.mat('glass-lit', '#ffffff').box(r * 0.2, r * 0.16, 0.02, { x: r * 0.3, y: r * 0.47, z: -0.07 }).box(r * 0.2, r * 0.16, 0.02, { x: -r * 0.3, y: r * 0.47, z: -0.07 });
    });
  });
}
