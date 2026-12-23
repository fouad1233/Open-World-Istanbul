import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { pictogram, type PictogramId } from './pictograms.ts';
import { GALVANISED, disc, face, far, ngon, plate, shape, stroke } from './shapes.ts';
import { ROAD_SIGNS, type RoadSignDef, type RoadSignId } from './sign-table.ts';

const RED = '#b8161d', BLUE = '#14509e', WHITE = '#f2f2ee', INK = '#15171a', GREEN = '#0d6b3f', BROWN = '#6b4022';

const TRIANGLE = (r: number): Vec2[] => ngon(3, r, Math.PI / 2);
const OUTLINE: Record<RoadSignDef['form'], (r: number, n: number) => Vec2[]> = {
  warning: (r) => TRIANGLE(r * 1.22), yield: (r) => ngon(3, r * 1.22, -Math.PI / 2), end: (r) => ngon(8, r * 1.06, Math.PI / 8),
  info: (r) => ngon(4, r * 1.32, Math.PI / 4), ban: (r, n) => ngon(n, r), order: (r, n) => ngon(n, r), 'no-stop': (r, n) => ngon(n, r), 'no-entry': (r, n) => ngon(n, r),
};

/** Only the board of a road sign, middle at the origin, `r` = half its size; hang it on a post, a wall or a gantry. */
export function roadSignBoard(b: ModelBuilderApi, id: RoadSignId, r = 0.3): void {
  const def: RoadSignDef = ROAD_SIGNS[id], { form, picture, text } = def, n = b.detail ? 24 : 10;
  const [z1, z2, z3] = [-0.014, -0.017, -0.02];
  b.mat('metal-painted', GALVANISED);
  plate(b, OUTLINE[form](r, n), -0.01, 0.012);
  const paint = (color: string, k: number, z = z1): void => { b.mat('plastic', color); shape(b, OUTLINE[form](r * k, n), z); };
  const label = (w: number, h: number, v: number, background: string, color: string): void => { if (text) b.sign(text, w * r, h * r, { y: v * r, z: z3, background, color, glow: 0 }); };
  switch (form) {
    case 'warning':
      paint(RED, 0.99); paint(WHITE, 0.72, z2);
      b.mat('plastic', INK);
      if (picture) pictogram(b, picture, r * 0.68, 0, -r * 0.13, z3);
      label(0.5, 0.86, -0.52, WHITE, INK);
      break;
    case 'yield': paint(RED, 0.99); paint(WHITE, 0.68, z2); break;
    case 'end': paint(WHITE, 0.99); paint(RED, 0.92, z2); label(1.5, 0.72, -0.36, RED, WHITE); break;
    case 'no-entry': paint(RED, 0.99); b.mat('plastic', WHITE); face(b, 0, -r * 0.16, r * 1.4, r * 0.32, z2); break;
    case 'ban':
      paint(RED, 0.99); paint(WHITE, 0.76, z2);
      b.mat('plastic', INK);
      if (picture) pictogram(b, picture, r * (picture === 'lorry' ? 1.1 : 1), 0, 0, z3);
      label(1.16, 0.8, -0.4, WHITE, INK);
      if (def.struck) { b.mat('plastic', RED); stroke(b, [[-r * 0.52, r * 0.52], [r * 0.52, -r * 0.52]], r * 0.13, z3 - 0.003); }
      break;
    case 'no-stop':
      paint(RED, 0.99); paint(BLUE, 0.8, z2);
      b.mat('plastic', RED);
      stroke(b, [[-r * 0.58, r * 0.58], [r * 0.58, -r * 0.58]], r * 0.17, z3);
      if (def.struck) stroke(b, [[-r * 0.58, -r * 0.58], [r * 0.58, r * 0.58]], r * 0.17, z3);
      break;
    case 'order': paint(WHITE, 0.99); paint(BLUE, 0.94, z2); b.mat('plastic', WHITE); if (picture) pictogram(b, picture, r * 1.2, 0, 0, z3); break;
    case 'info':
      paint(WHITE, 0.99); paint(BLUE, 0.94, z2);
      if (picture === 'crossing') {
        b.mat('plastic', WHITE);
        shape(b, TRIANGLE(r * 0.92).map(([u, v]): Vec2 => [u, v - r * 0.16]), z3);
        b.mat('plastic', INK);
        pictogram(b, picture, r * 0.78, 0, -r * 0.24, z3 - 0.003);
      } else {
        b.mat('plastic', WHITE);
        if (picture) pictogram(b, picture, r * 1.35, 0, 0, z3);
        if (picture === 'dead-end') { b.mat('plastic', RED); face(b, 0, r * 0.26, r * 0.86, r * 0.3, z3 - 0.003); }
      }
      label(1.2, 1.5, -0.75, BLUE, WHITE);
  }
}

/** Road sign on a galvanised post for the driver who comes from -Z. `also` adds a second sign below the first. */
export function roadSign(b: ModelBuilderApi, id: RoadSignId, o: { h?: number; size?: number; also?: RoadSignId; plate?: string } = {}): void {
  const { h = 2.35, size = 0.6, also } = o, r = size / 2, low = h - (also ? size + 0.08 : 0);
  if (far(b, 'metal-painted', GALVANISED, size, size, 0.05, h - r)) return void b.box(0.07, h, 0.07, { skip: 'b' });
  const text = o.plate ?? (ROAD_SIGNS[id] as RoadSignDef).plate;
  b.mat('metal-painted', GALVANISED).cylinder(0.03, h + r * 0.8, { segments: b.detail ? 8 : 4 }).collideCylinder(0.05, h + r);
  b.at(0, h, -0.035, (c) => roadSignBoard(c, id, r));
  if (also) b.at(0, low, -0.035, (c) => roadSignBoard(c, also, r));
  if (text) {
    const w = Math.min(0.7, 0.16 + text.length * 0.055), y = low - r * 1.05 - 0.22;
    b.mat('metal-painted', GALVANISED).box(w, 0.18, 0.012, { y, z: -0.04 }).sign(text, w - 0.02, 0.16, { y: y + 0.01, z: -0.048, background: WHITE, color: INK, glow: 0 });
  }
  if (b.detail) b.repeat(2, [0, r, 0], (c) => c.mat('steel').box(0.09, 0.03, 0.05, { y: h - r / 2 - 0.015, z: -0.005 }));
}

export type DirectionKind = 'motorway' | 'road' | 'local' | 'tourist';
const DIRECTION: Record<DirectionKind, readonly [string, string]> = { motorway: [GREEN, WHITE], road: [BLUE, WHITE], local: [WHITE, INK], tourist: [BROWN, WHITE] };

export interface DirectionLine {
  text: string;
  arrow?: 'up' | 'left' | 'right';
  /** Default: the kind of the sign. */
  kind?: DirectionKind;
  picture?: PictogramId;
}

/** Board with one direction per line, foot at y = 0, looking to -Z: green motorway, blue road, white local, brown sight. */
export function directionBoard(b: ModelBuilderApi, lines: readonly DirectionLine[], o: { w?: number; line?: number; kind?: DirectionKind; glow?: number } = {}): void {
  const { line = 0.42, kind = 'road', glow = 0 } = o;
  const w = o.w ?? Math.max(...lines.map((l) => l.text.length * line * 0.4 + line * (l.picture ? 2.6 : 1.7)));
  b.mat('metal-painted', GALVANISED).box(w, line * lines.length, 0.03);
  lines.forEach((l, i) => {
    const y = (lines.length - 1 - i) * line, [ground, ink] = DIRECTION[l.kind ?? kind], left = l.arrow === 'left', side = left ? 1 : -1;
    b.mat('plastic', ink);
    face(b, 0, y + 0.008, w - 0.016, line - 0.016, -0.0175);
    b.mat('plastic', ground);
    face(b, 0, y + 0.02, w - 0.04, line - 0.04, -0.02);
    b.mat('plastic', ink);
    const u = -side * (w / 2 - line * 0.5);
    pictogram(b, l.arrow ?? 'right', line * 0.62, u, y + line / 2, -0.024);
    if (l.picture) pictogram(b, l.picture, line * 0.66, u + side * line * 0.85, y + line / 2, -0.024);
    const space = w - line * (l.picture ? 1.9 : 1.05);
    b.sign(l.text, space, line * 0.74, { x: side * -1 * (w / 2 - line * 0.1 - space / 2), y: y + line * 0.13, z: -0.024, background: ground, color: ink, glow });
  });
}

/** Direction sign on one or two posts. */
export function directionSign(b: ModelBuilderApi, lines: readonly DirectionLine[], o: { w?: number; line?: number; kind?: DirectionKind; clear?: number } = {}): void {
  const { clear = 2.2, line = 0.42 } = o, h = clear + lines.length * line, w = o.w ?? Math.max(...lines.map((l) => l.text.length * line * 0.4 + line * (l.picture ? 2.6 : 1.7)));
  if (far(b, 'metal-painted', DIRECTION[o.kind ?? 'road'][0], w, h - clear, 0.05, clear)) return void b.box(0.1, clear, 0.1, { skip: 'b' });
  const posts = w > 1.5 ? [-w * 0.3, w * 0.3] : [0];
  for (const x of posts) b.mat('metal-painted', GALVANISED).cylinder(0.045, h, { x, z: 0.06, segments: b.detail ? 8 : 4 }).collideCylinder(0.06, h, { x, z: 0.06 });
  b.at(0, clear, 0, (c) => directionBoard(c, lines, { ...o, w }));
}

/** Finger post for people on foot, arms to both sides, brown for sights. */
export function fingerPost(b: ModelBuilderApi, arms: ReadonlyArray<{ text: string; side?: 'left' | 'right'; yaw?: number; picture?: PictogramId }>, o: { h?: number; color?: string } = {}): void {
  const { h = 3, color = BROWN } = o;
  if (far(b, 'metal-painted', '#2a2d30', 0.1, h, 0.1)) return void b.box(1, 0.5, 0.05, { y: h - 0.7 });
  b.mat('iron-black', '#2a2d30').cylinder(0.045, h, { segments: b.detail ? 10 : 5 }).sphere(0.07, { y: h + 0.03, segments: 8 }).collideCylinder(0.06, h);
  if (b.detail) b.cylinder(0.09, 0.3, { top: 0.06, segments: 10 });
  arms.forEach(({ text, side = 'right', yaw = 0, picture }, i) => b.at({ y: h - 0.3 - i * 0.24, ry: yaw }, (c) => {
    const s = side === 'right' ? 1 : -1, w = 0.98;
    c.mat('metal-painted', color);
    const outline = ([[0.03, 0], [w, 0], [w + 0.12, 0.1], [w, 0.2], [0.03, 0.2]] as Vec2[]).map(([u, v]): Vec2 => [u * s, v]);
    plate(c, s > 0 ? outline : outline.reverse(), -0.02, 0.03);
    for (const back of [false, true]) c.at(back ? { ry: Math.PI, z: -0.01 } : { z: 0 }, (d) => {
      const m = back ? -s : s, room = picture ? 0.76 : 0.9;
      d.sign(text, room, 0.15, { x: -m * (picture ? 0.58 : 0.5), y: 0.025, z: -0.024, background: color, color: WHITE, glow: 0 });
      if (picture) { d.mat('plastic', WHITE); pictogram(d, picture, 0.15, m * 0.12, 0.1, -0.024); }
    });
  }));
}

/** Street name plate for a wall at z = 0 or, with `post`, on two sides of its own post. Red for avenues, blue for streets. */
export function streetName(b: ModelBuilderApi, name: string, o: { district?: string; kind?: 'avenue' | 'street'; post?: boolean; h?: number } = {}): void {
  const { district = '', kind = /CADDE|BULVAR/i.test(name) ? 'avenue' : 'street', post = false, h = post ? 2.4 : 2.7 } = o;
  const ground = kind === 'avenue' ? '#a5161c' : '#1a4f94', w = Math.max(0.62, 0.12 + name.length * 0.052);
  if (b.lod === 2) return void b.mat('metal-painted', ground).box(w, 0.3, 0.03, { y: h });
  const board = (c: ModelBuilderApi): void => {
    c.mat('metal-painted', WHITE).box(w, 0.3, 0.014, { z: -0.008, bevel: b.detail ? 0.003 : 0 });
    c.sign(name, w - 0.024, district ? 0.19 : 0.276, { y: 0.012, z: -0.0165, background: ground, color: WHITE, glow: 0 });
    if (district) c.sign(district, w - 0.024, 0.075, { y: 0.212, z: -0.0165, background: WHITE, color: INK, glow: 0 });
  };
  if (!post) return void b.at(0, h, 0, board);
  b.mat('iron-black', '#2a2d30').cylinder(0.035, h + 0.36, { segments: b.detail ? 10 : 5 }).sphere(0.05, { y: h + 0.38, segments: 8 }).collideCylinder(0.05, h);
  for (const ry of [0, Math.PI]) b.at({ y: h, ry }, (c) => c.at(0, 0, -0.036, board));
}

/** Small round mirror at blind corners, orange back. */
export function trafficMirror(b: ModelBuilderApi, o: { h?: number } = {}): void {
  const { h = 2.6 } = o;
  if (far(b, 'metal-painted', '#d8641c', 0.6, 0.6, 0.06, h - 0.3)) return void b.box(0.07, h, 0.07, { skip: 'b' });
  b.mat('metal-painted', '#d8641c').cylinder(0.035, h, { segments: 8 }).collideCylinder(0.05, h);
  b.at({ y: h, z: -0.09, rx: 0.12 }, (c) => {
    c.mat('metal-painted', '#d8641c');
    plate(c, ngon(b.detail ? 20 : 8, 0.33), 0, 0.05);
    c.mat('chrome').at({ z: -0.002, rx: -Math.PI / 2 }, (d) => d.dome(0.3, { rise: 0.05, segments: b.detail ? 20 : 8 }));
    c.mat('black');
    if (b.detail) disc(c, 0, 0, 0.012, -0.056, 6);
  });
}

const ON_ROADS: Omit<PropDef, 'about' | 'build'> = { breaksAt: 5, mass: 18, tags: ['sign', 'road'] };

export const SIGNS: PropSet = {
  ...Object.fromEntries((Object.keys(ROAD_SIGNS) as RoadSignId[]).map((id): [string, PropDef] => [`sign-${id}`, { about: `road sign: ${ROAD_SIGNS[id].about}`, build: (b) => roadSign(b, id), ...ON_ROADS }])),
  'direction-motorway': { about: 'green motorway sign on two posts, 2.4 m wide', build: (b) => directionSign(b, [{ text: 'Ankara', arrow: 'up' }, { text: 'Edirne', arrow: 'right' }], { kind: 'motorway', line: 0.6 }), breaksAt: 9, mass: 110, tags: ['sign', 'motorway'] },
  'direction-road': { about: 'blue direction sign with three lines', build: (b) => directionSign(b, [{ text: 'Taksim', arrow: 'up' }, { text: 'Beşiktaş', arrow: 'right' }, { text: 'Eminönü', arrow: 'left' }]), breaksAt: 8, mass: 70, tags: ['sign', 'road'] },
  'direction-local': { about: 'white local direction sign with two lines', build: (b) => directionSign(b, [{ text: 'Sahil Yolu', arrow: 'left' }, { text: 'İskele', arrow: 'right', picture: 'anchor' }], { kind: 'local', line: 0.34 }), breaksAt: 8, mass: 45, tags: ['sign', 'road'] },
  'direction-sights': { about: 'brown finger post to the sights', build: (b) => fingerPost(b, [{ text: 'Ayasofya', picture: 'mosque' }, { text: 'Yerebatan Sarnıcı', side: 'left' }, { text: 'Gülhane Parkı', yaw: 0.6 }]), breaksAt: 6, mass: 40, tags: ['sign', 'historic'] },
  'street-name-post': { about: 'street name on its own post', build: (b) => streetName(b, 'LALE SOKAK', { post: true, district: 'FATİH' }), breaksAt: 5, mass: 20, tags: ['sign'] },
  'street-name-wall': { about: 'street name plate on a wall at z = 0', build: (b) => streetName(b, 'ÇINAR CADDESİ', { district: 'KADIKÖY' }), tags: ['sign', 'wall'] },
  'traffic-mirror': { about: 'convex mirror at a blind corner', build: (b) => trafficMirror(b), breaksAt: 5, mass: 20, tags: ['sign', 'road'] },
};
