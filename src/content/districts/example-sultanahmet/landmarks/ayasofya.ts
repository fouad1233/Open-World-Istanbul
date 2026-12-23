import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { buttress, drum, facade, leadDome, littleDome, minaret, moulding, Parts, pendentiveMass, portal, rectOutline, semiDome } from '@kit/ottoman/index.ts';

/**
 * Hagia Sophia, simplified. Origin: under the dome, on the floor of the nave; −Z = west front with the two narthexes.
 * Measured on the map and in encyclopaedic sources: body 75 x 77 m, dome 33 m wide outside with its crown 55.6 m above
 * the floor, 40 ribs and 40 windows, buttress towers 7 m wide, minarets of 72 m as on the map.
 */
const PLASTER = '#d3a184', PALE = '#d8c3a4', BRICK = '#b9775a';
const W = 75, L = 77, AISLE = 21, NAVE = 30;

function body(b: ModelBuilderApi, parts: Parts): void {
  const rows = [
    { kind: 'grille', w: 1.8, h: 3, y: 2.4, count: 11 }, { kind: 'tall', w: 2, h: 3.6, y: 9, count: 11 }, { kind: 'lattice', w: 1.9, h: 2.8, y: 15.6, count: 13 },
  ] as const;
  for (const [length, off, ry] of [[L, W / 2, Math.PI / 2], [L, W / 2, -Math.PI / 2], [W, L / 2, Math.PI]] as const) {
    parts.at(b, { x: -off * Math.sin(ry), z: -off * Math.cos(ry), ry }, () => facade(b, { length, h: AISLE, thickness: 1.5, stone: 'plaster', tint: PLASTER, rows }, parts));
  }
  // The west wall only shows above the narthex.
  b.mat('plaster', PLASTER).box(W, AISLE - 16, 1.5, { y: 16, z: -L / 2 + 0.75, skip: 'b' });
  moulding(b, rectOutline(W, L), AISLE - 0.5, 1.1);
  // Lead over the galleries, rising to the nave.
  b.at(0, AISLE, 0, () => b.mat('lead').mirrorX(() => {
    b.quad([22.5, 3.6, L / 2], [W / 2, 0, L / 2], [W / 2, 0, -L / 2], [22.5, 3.6, -L / 2]);
    b.tri([22.5, 0, -L / 2], [22.5, 3.6, -L / 2], [W / 2, 0, -L / 2]).tri([22.5, 0, L / 2], [W / 2, 0, L / 2], [22.5, 3.6, L / 2]);
  }));
  b.mat('plaster', PLASTER).box(45, NAVE - AISLE, L - 1, { y: AISLE, skip: 'b' });
  b.mat('lead').box(45.6, 0.4, L - 0.4, { y: NAVE, skip: 'b' });
  b.collideBox(W, NAVE, L);
}

/** The pairs of towers that take the thrust of the dome to the north and to the south. */
function buttressTowers(b: ModelBuilderApi): void {
  b.mirrorX(() => {
    for (const z of [-15, 15]) b.at(28.2, 0, z, () => {
      b.mat('plaster', PLASTER).box(18.6, 34.5, 7.2, { skip: 'b' });
      moulding(b, rectOutline(18.6, 7.2), 34, 0.9);
      b.mat('lead').at({ y: 34.7, ry: Math.PI / 2 }, () => b.roof('gable', 7.2, 18.6, 2.2, { overhang: 0.4 }));
      if (b.lod < 2) b.mat('window').repeat(3, [0, 7.5, 0], () => b.box(0.1, 2.2, 1.2, { x: 9.31, y: 9 }));
      b.collideBox(18.6, 36, 7.2);
    });
  });
}

function narthex(b: ModelBuilderApi, parts: Parts): void {
  parts.at(b, { x: 0, z: -49.6 }, () => facade(b, { length: 74, h: 17.5, thickness: 1.5, stone: 'plaster', tint: PLASTER, rows: [{ kind: 'tall', w: 2.2, h: 4, y: 11, count: 9 }] }, parts));
  b.mat('plaster', PLASTER).box(74, 17.5, 11, { z: -44, skip: 'bfk' }).mat('lead').box(74.6, 0.5, 11.6, { y: 17.5, z: -44 });
  b.collideBox(74, 17.5, 11.2, { z: -44 });
  parts.at(b, { x: 0, z: -56.6 }, () => {
    facade(b, { length: 65, h: 8.4, thickness: 1.2, stone: 'plaster', tint: PALE, rows: [{ kind: 'lattice', w: 1.8, h: 2.8, y: 3.4, count: 10, skip: (i) => i === 4 || i === 5 }] }, parts);
    parts.at(b, { x: 0, z: -0.7 }, () => portal(b, { w: 6, h: 8.6, d: 1.4, crest: false, anchor: 'door.main' }, parts));
    // Heavy piers of the 14th century carry the flying buttresses.
    for (const x of [-23.5, -9.6, 12, 26.7]) b.at(x, 0, 0, () => buttress(b, { w: 3, h: 8, d: 4.5, steps: 2, stone: 'limestone' }));
  });
  b.mat('plaster', PALE).box(65, 8.4, 6.8, { z: -53, skip: 'bfk' }).mat('lead').box(65.6, 0.4, 7.2, { y: 8.4, z: -53 });
  b.collideBox(65, 8.6, 7, { z: -53 });
}

/** Semi-domes to the west and to the east, two small ones on each, the apse behind. */
function vaults(b: ModelBuilderApi, parts: Parts): void {
  for (const s of [1, -1]) parts.at(b, { x: 0, y: 0, z: s * 18.4, ry: s > 0 ? Math.PI : 0 }, () => {
    parts.at(b, { x: 0, y: NAVE - 1.5, z: 0 }, () => semiDome(b, { r: 16.2, rise: 9, drum: 3.4, windows: 5, stone: 'plaster' }, parts));
    for (const x of [-14.2, 14.2]) parts.at(b, { x, y: AISLE + 1, z: -7, ry: x < 0 ? 0.7 : -0.7 }, () => semiDome(b, { r: 7, rise: 5, drum: 4.5, windows: 4, stone: 'plaster' }, parts));
  });
  b.mat('plaster', PLASTER).cylinder(7.4, 22, { z: 38, segments: 10, flat: true, caps: false }).mat('lead').cone(7.9, 3.6, { y: 22, z: 38, segments: 10 });
  b.collideCylinder(7.4, 22, { z: 38 });
}

function dome(b: ModelBuilderApi, parts: Parts): void {
  parts.at(b, { x: 0, y: AISLE, z: 0 }, () => pendentiveMass(b, { span: 37.6, h: 19.4, drumR: 16.6, tympana: [false, true, false, true], rows: [7, 5], steps: 4, drop: 3.4, arch: 2.4, stone: 'plaster' }, parts));
  parts.at(b, { x: 0, y: 40.4, z: 0 }, () => drum(b, { r: 16.6, h: 4.6, windows: 40, stone: 'plaster' }, parts));
  b.at(0, 44.8, 0, () => leadDome(b, { r: 16.7, rise: 10.8, ribs: 40, alem: 4 }));
  for (const x of [-26, 26]) for (const z of [-32, 0, 32]) b.at(x, z ? AISLE + 2.6 : NAVE - 4, z, () => littleDome(b, 3, { alem: false }));
}

export default {
  build(b) {
    const parts = new Parts();
    body(b, parts);
    buttressTowers(b);
    narthex(b, parts);
    vaults(b, parts);
    dome(b, parts);
    // Two of a kind by Sinan in the west, the slender brick one of Mehmed II in the south-east, the fluted one in the north-east.
    for (const x of [-33.2, 39.2]) b.at(x, 0, -53.3, () => minaret(b, { height: 71, radius: 2.6, balconies: 1, style: 'classical', base: 23 }));
    b.at(-32.9, 0, 43.6, () => minaret(b, { height: 70, radius: 1.8, balconies: 1, style: 'brick', base: 21 }));
    b.at(39.6, 0, 52.9, () => minaret(b, { height: 71, radius: 2.1, balconies: 1, style: 'fluted', base: 23 }));
    parts.flush(b);
    b.mat('brick-byzantine', BRICK).box(12, 14, 12, { x: 14.5, z: 44, skip: 'b' }).mat('lead').at(14.5, 14, 44, () => b.roof('hip', 12, 12, 2.4));
    b.collideBox(12, 14, 12, { x: 14.5, z: 44 });
    b.anchor('photo.1', [-6, 0, -84], Math.PI).anchor('photo.2', [-78, 0, -10], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
