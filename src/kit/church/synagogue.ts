import type { ModelBuilderApi } from '@contracts';
import { starOfDavid, tablets } from './details.ts';
import { archFrame, bays, face, faces, openingPoints, pediment, type Surface, SURF, use } from './shapes.ts';
import { archDoor, archWindow, roseWindow, windowSet } from './windows.ts';

/** `modern` plain stone with a steel door (Neve Shalom), `old` modest timber-eaved house (Ahrida), `ornate` arched facade (Ashkenazi). */
export type SynagogueStyle = 'modern' | 'old' | 'ornate';

/** Street front of a synagogue on z = 0. */
export function synagogueFront(b: ModelBuilderApi, o: { w?: number; h?: number; style?: SynagogueStyle } = {}): void {
  const style = o.style ?? 'modern', w = o.w ?? 12, h = o.h ?? (style === 'old' ? 7.5 : 12);
  const surface: Surface = style === 'modern' ? ['limestone-smooth', '#d8d0bd'] : style === 'old' ? ['plaster-worn', '#d9b98a'] : ['limestone-pale', '#d9ccae'];
  use(b, surface).box(w, h, 0.6, { z: 0.3, skip: 'b' }).collideBox(w, h, 0.6, { z: 0.3 });
  if (style === 'modern') modernFront(b, w, h);
  else if (style === 'ornate') ornateFront(b, w, h, surface);
  else oldFront(b, w, h);
  b.anchor('door.main', [0, 0, -1.2]);
}

function modernFront(b: ModelBuilderApi, w: number, h: number): void {
  if (b.lod === 2) return;
  use(b, SURF.stone);
  for (const s of [-1, 1]) b.box(w * 0.2, h + 0.3, 0.5, { x: s * w * 0.4, z: -0.1, skip: 'bk' });
  b.box(w, 0.6, 0.7, { y: h, z: 0.1 });
  b.mat('metal-painted', '#4d4a46').box(3.4, 4, 0.1, { z: -0.05, skip: 'bk' });
  b.mat('brass').box(0.08, 4, 0.05, { z: -0.12 });
  use(b, SURF.stone);
  archFrame(b, 3.6, 5.9, 'round', 0.6, 0.35);
  b.mat('stained-glass');
  face(b, openingPoints(3.2, 1.7, 'round', 10), 0, 4.15, -0.06);
  use(b, ['metal-painted', '#4d4a46']);
  for (const x of [-1.1, 1.1]) for (const y of [0.4, 1.5, 2.6]) b.box(0.9, 0.85, 0.08, { x, y, z: -0.1, bevel: 0.03, skip: 'k' });
  roseWindow(b, 1.3, { spokes: 6 }, 0, h * 0.7, 0);
  starOfDavid(b, 1.1, 0, h * 0.7, -0.08);
  b.at(0, h - 1.6, 0, (c) => tablets(c, 1.3, 0, 0, -0.02));
  for (const s of [-1, 1]) {
    archWindow(b, { w: 0.7, h: h * 0.42, head: 'flat', glass: 'stained-glass', trim: SURF.stone }, s * w * 0.23, h * 0.34, 0);
    b.mat('lamp').box(0.18, 0.3, 0.14, { x: s * 2.4, y: 3.2, z: -0.3 });
  }
  b.light([0, 4, -1], { color: '#ffd9a0', intensity: 30, range: 9, when: 'night' });
}

function ornateFront(b: ModelBuilderApi, w: number, h: number, surface: Surface): void {
  const bay = w / 3;
  if (b.lod < 2) {
    use(b, SURF.stone);
    for (let i = 0; i <= 3; i++) b.box(0.55, h, 0.3, { x: -w / 2 + i * bay, z: -0.12, skip: 'bk' });
    for (const y of [5, h - 0.2]) b.box(w + 0.5, 0.45, 0.55, { y, z: -0.05 });
  }
  bays(w, 3).forEach((x, i) => {
    archDoor(b, bay * 0.45, i === 1 ? 4.6 : 3.8, { trim: SURF.pale, head: 'round' }, x);
    archWindow(b, { w: bay * 0.55, h: i === 1 ? 4.6 : 3.8, trim: SURF.pale, glass: 'stained-glass', bars: [3, 2] }, x, 5.8, 0);
  });
  // Arched attic with the tablets of the Law.
  use(b, surface);
  face(b, openingPoints(bay * 1.3, bay * 0.65, 'round', b.lod ? 6 : 14), 0, h, -0.05);
  for (const s of [-1, 1]) pediment(b, bay * 0.7, 0.9, s * bay, h, -0.05);
  use(b, SURF.stone);
  archFrame(b, bay * 1.3, bay * 0.65, 'round', 0.3, 0.3, 0, h, 0);
  tablets(b, bay * 0.42, 0, h + 0.3, -0.08);
  starOfDavid(b, 0.55, 0, h + bay * 0.65 + 0.9, 0);
  for (const s of [-1, 1]) use(b, SURF.stone).cylinder(0.35, 1.3, { x: (s * w) / 2, y: h, z: 0.2, segments: 8 }).sphere(0.42, { x: (s * w) / 2, y: h + 1.2, z: 0.2, segments: 8 });
}

function oldFront(b: ModelBuilderApi, w: number, h: number): void {
  use(b, SURF.tile).roof('shed', w, 1.6, 0.7, { y: h - 0.25, z: -0.2, overhang: 0.3 });
  if (b.lod === 2) return;
  use(b, SURF.wood).box(w + 0.2, 0.25, 0.5, { y: h - 0.2, z: -0.1 });
  archDoor(b, 1.8, 3.2, { head: 'segmental', trim: SURF.marble });
  b.mat('marble').box(3, 0.7, 0.12, { y: 3.6, z: -0.06 });
  starOfDavid(b, 0.28, 0, 3.95, -0.1, SURF.gold);
  windowSet(b, { w: 1, h: 2.1, trim: SURF.stone, bars: [3, 4] }, bays(w - 1, 4).map((x) => ({ x, y: 4.6 })));
  for (const x of bays(w - 1, 4)) if (Math.abs(x) > 2) archWindow(b, { w: 1, h: 1.5, head: 'segmental', trim: SURF.stone, bars: [3, 3] }, x, 1.4, 0);
}

/** A synagogue with its hall behind the front: door at z = -depth / 2. */
export function synagogue(b: ModelBuilderApi, o: { w?: number; depth?: number; style?: SynagogueStyle } = {}): void {
  const style = o.style ?? 'old', w = o.w ?? 14, D = o.depth ?? 18, h = style === 'old' ? 7.5 : 12;
  const surface: Surface = style === 'old' ? ['plaster-worn', '#d9b98a'] : ['limestone-pale', '#cfc3a8'];
  b.at({ z: -D / 2 }, (c) => synagogueFront(c, { w, h, style }));
  use(b, surface).box(w - 0.1, h - 0.1, D - 0.6, { z: 0.3, skip: 'bf' }).collideBox(w, h, D - 0.6, { z: 0.3 });
  use(b, style === 'old' ? SURF.tile : SURF.lead).roof('hip', w, D - 0.6, style === 'old' ? 2.4 : 1.6, { y: h - 0.1, z: 0.3, overhang: 0.4 });
  faces(b, w - 0.1, D - 0.6, (c, len) => {
    windowSet(c, { w: 1.1, h: 2.6, trim: SURF.stone, bars: [2, 4] }, bays(len, Math.round(len / 3.6)).map((x) => ({ x, y: h - 3.8 })));
  }, [1, 3]);
}
