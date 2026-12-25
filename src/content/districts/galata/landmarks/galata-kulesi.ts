import type { GameContext, LandmarkBuilder, LandmarkSite, ModelBuilderApi, Vec2 } from '@contracts';
import { archFrame, type Surface } from '@kit/church/shapes.ts';
import { alem } from '@kit/ottoman/index.ts';
import { FLOOR as TOP_FLOOR, solids, topRoom } from './parts/tower-top.ts';

/**
 * Galata Tower, 1348. Origin: axis of the tower at the foot of the wall; -Z looks to the entrance with its double stair.
 * Outer diameter 16.45 m, tip of the cone 62.6 m, tip of the pole 66.9 m (Wikipedia, Structurae).
 * The heights of the storeys, the gallery and the crown are proportions, not surveyed numbers.
 */
const R = 8.225;
const BANDS = 30.4, GALLERY = 44.7, LANDING = 2.55;
const STONE: Surface = ['limestone', '#aca18b'], TRIM: Surface = ['limestone-smooth', '#c6baa2'], BRICK: Surface = ['brick-old', '#a8765c'];
const PLASTER: Surface = ['limestone-pale', '#cbbfa6'], IRON: Surface = ['iron-black', '#2c3033'];
const use = (b: ModelBuilderApi, s: Surface): ModelBuilderApi => b.mat(s[0], s[1]);

/** Equal arched windows of one storey: count, size, sill above the foot of the storey, turn of the row in bays. */
interface Row { n: number; w: number; h: number; y: number; turn?: number }

/** Closed round wall with one storey of windows. One piece per window: a single long wall would bend into slivers. */
function roundWall(b: ModelBuilderApi, r: number, y: number, h: number, wall: Surface, frame: Surface, row: Row, reveal = 0.45, glass = 'window'): void {
  if (b.lod === 2) return void use(b, wall).cylinder(r, h, { y, segments: 72, caps: false });
  const piece = (2 * Math.PI * r) / row.n;
  b.ring(row.n, r, () => {
    use(b, wall).wall(piece * 1.002, h, reveal + 0.05, [{ x: piece * 0.501, y: row.y, w: row.w, h: row.h, shape: 'round' }], { y, radius: r, reveal, glass, frame: 'wood-dark' });
    if (b.detail) use(b, frame), archFrame(b, row.w, row.h, 'round', 0.26, 0.07, 0, y + row.y, -0.02);
  }, { start: ((row.turn ?? 0) / row.n) * Math.PI * 2 });
}

const ringBand = (b: ModelBuilderApi, s: Surface, profile: readonly Vec2[], segments = 72): void => void use(b, s).lathe(profile, { segments, caps: false });

function shaft(b: ModelBuilderApi): void {
  ringBand(b, STONE, [[R + 0.42, 0], [R + 0.36, 1.1], [R, 5]]);
  // Slits of the stair in the wall, staggered from storey to storey.
  roundWall(b, R, 5, 6.2, STONE, BRICK, { n: 6, w: 0.75, h: 1.5, y: 3.6, turn: 0.35 });
  roundWall(b, R, 11.2, 6.4, STONE, BRICK, { n: 7, w: 0.75, h: 1.5, y: 2.2, turn: 0.1 });
  roundWall(b, R, 17.6, 6.4, STONE, BRICK, { n: 6, w: 0.8, h: 1.6, y: 2.4, turn: 0.75 });
  roundWall(b, R, 24, BANDS - 24, STONE, BRICK, { n: 7, w: 0.8, h: 1.7, y: 2.2, turn: 0.4 });
  // The two storeys of the fire watch: large arches below, smaller ones above.
  roundWall(b, R, BANDS, 6.6, STONE, BRICK, { n: 14, w: 1.75, h: 4.1, y: 1.15 }, 0.9);
  roundWall(b, R, BANDS + 6.6, 5.6, STONE, BRICK, { n: 14, w: 1.25, h: 2.7, y: 1.25 }, 0.7);
  for (const y of [BANDS, BANDS + 6.6]) ringBand(b, TRIM, [[R, y - 0.32], [R + 0.16, y - 0.24], [R + 0.3, y - 0.06], [R + 0.3, y + 0.08], [R, y + 0.2]]);
}

function gallery(b: ModelBuilderApi): void {
  const top = GALLERY;
  ringBand(b, STONE, [[R, BANDS + 12.2], [R, top - 1.5]]);
  ringBand(b, TRIM, [[R, top - 1.75], [R + 0.22, top - 1.65], [R + 0.22, top - 1.45], [R, top - 1.4], [R + 0.3, top - 0.62], [9.1, top - 0.42], [9.25, top - 0.36], [9.25, top - 0.06], [9.15, top], [6.7, top]]);
  if (b.detail) use(b, TRIM).ring(42, R - 0.05, () => b.box(0.34, 0.75, 1.0, { y: top - 1.22, z: -0.42 }));
  // Railing: posts and two hoops; thin bars only from near.
  if (b.lod < 2) {
    use(b, IRON).ring(28, 9.05, () => b.box(0.07, 1.15, 0.07, { y: top }));
    for (const y of [0.18, 1.12]) b.lathe([[9.02, top + y - 0.03], [9.09, top + y - 0.03], [9.09, top + y + 0.03], [9.02, top + y + 0.03], [9.02, top + y - 0.03]], { segments: 72, caps: false });
    if (b.detail) b.instances(Array.from({ length: 252 }, (_, i) => { const a = (i / 252) * Math.PI * 2; return { x: Math.sin(a) * 9.05, y: top + 0.18, z: Math.cos(a) * 9.05, ry: a }; }), (c) => c.box(0.022, 0.92, 0.022, { skip: 'tb' }));
  } else use(b, IRON).cylinder(9.05, 0.7, { y: top, segments: 28, caps: false });
}

function crown(b: ModelBuilderApi): void {
  const a0 = GALLERY, a1 = a0 + 4.5, b0 = a1 + 0.75, b1 = b0 + 2.5;
  // The room behind these arches is real: one looks through the glass and walks out between two of them.
  if (b.detail) topRoom(b, 6.85, a0, 4.5, PLASTER, TRIM);
  else roundWall(b, 6.85, a0, 4.5, PLASTER, TRIM, { n: 14, w: 1.65, h: 3.35, y: 0.14, turn: 0.5 }, 0.5);
  if (b.detail) use(b, TRIM).ring(14, 6.8, () => b.box(0.42, 4.4, 0.34, { y: a0, z: -0.08 }), { start: 0 });
  ringBand(b, TRIM, [[6.85, a1 - 0.35], [7.15, a1 - 0.25], [7.55, a1], [7.6, a1 + 0.16]]);
  ringBand(b, ['lead'], [[7.6, a1 + 0.16], [7.5, a1 + 0.26], [5.7, b0]]);
  roundWall(b, 5.7, b0 - 0.05, 2.6, PLASTER, TRIM, { n: 14, w: 0.8, h: 1.45, y: 0.55 }, 0.35);
  ringBand(b, TRIM, [[5.7, b1 - 0.25], [6.1, b1 - 0.1], [6.45, b1 + 0.05]]);
  const tip = 62.6;
  ringBand(b, ['lead', '#8d98a3'], [[6.45, b1 + 0.05], [6.5, b1 + 0.16], [6.15, b1 + 0.4], [5.35, b1 + 1.45], [0.22, tip]], 56);
  if (b.detail) for (let i = 0; i < 28; i++) b.at({ ry: (i / 28) * Math.PI * 2 }, () => b.mat('lead', '#7d8892').tube([[0, b1 + 0.45, -6.13], [0, b1 + 1.48, -5.36], [0, tip - 0.1, -0.24]], 0.045, { segments: 4 }));
  // Pole with gilded balls.
  b.at(0, tip - 0.15, 0, () => {
    b.mat('gold').lathe([[0.3, 0], [0.34, 0.2], [0.12, 0.5], [0.08, 0.9]], { segments: 12, caps: false });
    b.at(0, 0.8, 0, () => alem(b, 3.75));
  });
}

/** Marble door above the square, reached by a flight from each side. */
function entrance(b: ModelBuilderApi): void {
  const z0 = -R - 2.35, steps = 15, rise = LANDING / steps, run = 0.31, half = 1.6;
  b.at(0, 0, 0, () => {
    use(b, TRIM);
    if (b.lod < 2) {
      b.solid(() => {
        b.box(half * 2, LANDING, 3.2, { z: z0 + 1.6 });
        b.mirrorX(() => b.at({ x: half + steps * run, z: z0 + 0.85, ry: -Math.PI / 2 }, () => b.stairs(1.7, rise, run, steps)));
      });
      // Masonry between the flights and the round wall.
      b.mirrorX(() => b.box(4.4, 0.5, 1.6, { x: 3.8, z: z0 + 2.2 }));
    } else b.box(7, 2.2, 2.6, { z: z0 + 1.3 });
  });
  b.at(0, LANDING, -R - 0.02, () => {
    use(b, ['marble', '#e6e0d4']);
    if (b.lod === 2) return void b.box(2.4, 4, 0.5, { z: 0 });
    b.box(0.42, 3.3, 0.7, { x: -1.05, z: 0.05 }).box(0.42, 3.3, 0.7, { x: 1.05, z: 0.05 });
    b.box(2.7, 0.35, 0.85, { y: 3.3, z: 0.05 }).box(2.3, 1.15, 0.5, { y: 3.65, z: 0.05 }).box(2.8, 0.2, 0.8, { y: 4.8, z: 0.05 });
    b.mat('gold').box(1.9, 0.75, 0.02, { y: 3.85, z: -0.21 });
    b.mat('marble', '#4a5a52').box(1.96, 0.8, 0.02, { y: 3.82, z: -0.205 });
    if (b.detail) { b.mat('gold'); for (let r = 0; r < 3; r++) for (const x of [-0.5, 0.45]) b.box(0.78, 0.07, 0.02, { x, y: 3.98 + r * 0.2, z: -0.222 }); }
    b.mat('wood-dark', '#5a3a26').box(1.68, 2.9, 0.1, { z: -0.02 });
    b.mat('glass-lit').box(1.68, 0.4, 0.06, { y: 2.9, z: -0.02 });
    if (b.detail) b.mat('iron-black').repeat(5, [0, 0.55, 0], () => b.box(1.6, 0.05, 0.03, { y: 0.35, z: -0.08 })).box(0.05, 2.9, 0.04, { z: -0.09 });
  });
  if (b.detail) {
    use(b, IRON);
    const x1 = half + steps * run;
    b.balustrade([[-half, LANDING, z0 + 0.05], [half, LANDING, z0 + 0.05]], { style: 'bars' });
    for (const s of [-1, 1]) {
      b.tube([[s * half, LANDING + 0.95, z0 + 0.05], [s * x1, 0.95, z0 + 0.05]], 0.03, { segments: 6 });
      for (let i = 0; i <= steps; i += 3) b.box(0.04, 0.95, 0.04, { x: s * (half + i * run), y: LANDING - i * rise, z: z0 + 0.05 });
    }
    b.mat('lamp').box(0.2, 0.36, 0.2, { x: -1.55, y: LANDING + 2.5, z: -R - 0.25 }).box(0.2, 0.36, 0.2, { x: 1.55, y: LANDING + 2.5, z: -R - 0.25 });
  }
}

export default {
  build(b) {
    shaft(b);
    gallery(b);
    crown(b);
    entrance(b);
    b.collideCylinder(R + 0.1, GALLERY - 0.5).collideCylinder(9.25, 0.7, { y: GALLERY - 0.7 }).collideCylinder(6.9, 3.5, { y: GALLERY + 4.5 });
    solids(b, 6.85, GALLERY);
    b.ring(20, 9.1, () => b.collideBox(2.9, 1.2, 0.1, { y: GALLERY }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.light([Math.sin(a) * 8.4, GALLERY + 2.6, Math.cos(a) * 8.4], { color: '#ffcf8f', intensity: 60, range: 12, when: 'night' });
    }
    b.light([0, LANDING + 3, -R - 1.6], { color: '#ffd9a0', intensity: 40, range: 10, when: 'night' });
    b.anchor('photo.1', [0, 0, -26], Math.PI).anchor('queue.1', [-3.4, 0, -12.6], -Math.PI / 2).anchor('queue.2', [-4.6, 0, -12.6], -Math.PI / 2).anchor('queue.3', [-5.8, 0, -12.6], -Math.PI / 2);
  },
  live(ctx, site) {
    const interaction = ctx.services.tryGet('interaction');
    if (!interaction) return;
    const off = [
      interaction.add({ id: `${site.id}.up`, position: point(site, [0, LANDING, -R - 1.1]), radius: 2, prompt: { tr: 'Kulenin tepesine çık', en: 'Go up the tower' }, use: (c) => ride(c, site, [0, GALLERY + TOP_FLOOR + 0.05, -3.1], site.yaw) }),
      interaction.add({ id: `${site.id}.down`, position: point(site, [0, GALLERY + 1.1, -1.7]), radius: 1.5, prompt: { tr: 'Asansörle meydana in', en: 'Take the lift down to the square' }, use: (c) => ride(c, site, [0, LANDING + 0.05, -R - 1.3], site.yaw) }),
    ];
    const facts = [
      { tr: 'Hezarfen Ahmed Çelebi, anlatılana göre buradan atladı ve Üsküdar’a kondu. Tam karşıda; mesafeyi gözünle ölç.', en: 'Hezarfen Ahmed Çelebi is said to have jumped from here and landed in Üsküdar. It is right across; judge the distance yourself.' },
      { tr: 'Kanatların kopyası. Aslını gören yok, ama inanan çok.', en: 'A copy of the wings. Nobody has seen the original, but many believe in it.' },
    ];
    let next = 0;
    off.push(interaction.add({ id: `${site.id}.wings`, position: point(site, [0, GALLERY + 1.2, 3.4]), radius: 1.8, prompt: { tr: 'Kanatlara bak', en: 'Look at the wings' }, use: (c) => c.events.emit('ui:subtitle', { text: facts[next++ % facts.length]!, seconds: 7 }) }));
    return { dispose: () => { for (const stop of off) stop(); } };
  },
} satisfies LandmarkBuilder;

function point(site: LandmarkSite, local: [number, number, number]): { x: number; y: number; z: number } {
  const w = site.toWorld(local);
  return { x: w[0], y: w[1], z: w[2] };
}

/** The lift: short cover, then the other end. */
async function ride(ctx: GameContext, site: LandmarkSite, to: [number, number, number], yaw: number): Promise<void> {
  const player = ctx.services.tryGet('player');
  if (!player) return;
  const work = player.teleport(site.toWorld(to), yaw), loading = ctx.services.tryGet('loading');
  await (loading ? loading.during(work, { title: { tr: 'Galata Kulesi', en: 'Galata Tower' } }) : work);
}
