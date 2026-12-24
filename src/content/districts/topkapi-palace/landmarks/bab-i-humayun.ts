import type { LandmarkBuilder, LandmarkSite, ModelBuilderApi, Vec3 } from '@contracts';
import { rectPlan } from '@kit/houses/index.ts';
import { archRing, inscription, Parts } from '@kit/ottoman/index.ts';
import { crestRow, entablature, TOPKAPI } from '@kit/palace/index.ts';
import { windows } from './parts/range.ts';

const W = 41, H = 13.2, CORE = 15.4;
/**
 * The real block is 14.6 m deep. The city wall of the map runs through it as a solid line 5 m thick and cannot be cleared, so the block wraps it.
 * Once clear zones cut walls: depth 14.6, SHIFT 0, LEAF 1.45 (open).
 */
const D = 22.4, SHIFT = -1.2, LEAF = 0;

/**
 * Imperial Gate (1478): a broad block of grey ashlar, its middle faced with marble around a deep pointed recess, a niche on either side,
 * gilded inscriptions, battlements. Origin = middle of the passage, -Z looks to the Fountain of Ahmed III. Plan from the map, height estimated from photographs.
 */
export default {
  build(b) {
    const parts = new Parts();
    parts.at(b, { x: 0, z: SHIFT }, () => gate(b, parts));
    parts.flush(b);
  },
  /** The wall of the map blocks the passage, so the gatekeepers let people through. */
  live(ctx, site) {
    const interaction = ctx.services.tryGet('interaction');
    if (!interaction) return;
    const outside: Vec3 = [0, 0, SHIFT - D / 2 - 1.6], inside: Vec3 = [0, 0, SHIFT + D / 2 + 1.6];
    const pass = (id: string, from: Vec3, to: Vec3, yaw: number, prompt: { tr: string; en: string }): (() => void) => {
      const [x, y, z] = site.toWorld(from);
      return interaction.add({
        id: `${site.id}.${id}`, position: { x, y, z }, radius: 4, prompt,
        use: async (game) => { await game.services.tryGet('player')?.teleport(ground(site, to), site.yaw + yaw); },
      });
    };
    const off = [
      pass('in', outside, inside, Math.PI, { tr: 'Saraya gir', en: 'Enter the palace' }),
      pass('out', inside, outside, 0, { tr: 'Meydana çık', en: 'Go out to the square' }),
    ];
    return { dispose: () => { for (const stop of off) stop(); } };
  },
} satisfies LandmarkBuilder;

/** Without a height the player lands on whatever ground is there. */
function ground(site: LandmarkSite, local: Vec3): { x: number; z: number } {
  const [x, , z] = site.toWorld(local);
  return { x, z };
}

function gate(b: ModelBuilderApi, parts: Parts): void {
  const side = (W - CORE) / 2, sx = (CORE + side) / 2;
  b.mat('limestone', '#b3a998');
  // Front layer with the great recess, behind it the gate proper.
  b.mat('marble', '#d8d2c4').at(0, 0, -D / 2 + 1.1, () => b.arch(7.4, 10.4, 2.6, { shape: 'pointed', pier: (CORE - 7.4) / 2, top: H - 10.4 }));
  b.at(0, 0, 1.25, () => b.arch(4.2, 6, D - 2.5, { shape: 'pointed', pier: (CORE - 4.2) / 2, top: H - 6 }));
  for (const s of [1, -1]) {
    b.mat('limestone', '#b3a998').at(s * sx, 0, -D / 2 + 0.7, () => b.arch(3.6, 7.6, 1.4, { shape: 'pointed', pier: (side - 3.6) / 2, top: H - 7.6 }));
    b.box(side, H, D - 1.4, { x: s * sx, z: 0.7, skip: 'b' });
    b.collideBox((W - 4.2) / 2, H, D, { x: (s * (W + 4.2)) / 4 });
    if (b.lod === 2) continue;
    b.at(s * sx, 0, 0, () => archRing(b, 3.6, 2.4, 5.2, 0.4, -D / 2 - 0.03, 15, ['#e4ddcd', '#8d8577']));
    // Marble frame of the niche and the bench in it.
    b.mat('marble', '#d8d2c4').box(3.6, 0.5, 1.1, { x: s * sx, z: -D / 2 + 0.7 });
    b.anchor(`sit.${s > 0 ? 1 : 2}`, [s * sx, 0.5, -D / 2 + 0.5], 0);
  }
  b.at(0, H - 0.5, 0, () => entablature(b, { plan: rectPlan(W, D), h: 0.5, kind: 'course', stone: TOPKAPI.trim }));
  b.mat('lead').box(W - 1, 0.1, D - 1, { y: H, skip: 'b' });
  parts.at(b, { x: 0, y: H, z: 0 }, () => crestRow(b, { plan: rectPlan(W, D), h: 1.5, step: 1.9, t: 0.7, stone: { mat: 'limestone', tint: '#c4bcab' } }, parts));
  if (b.lod === 2) return void b.mat('limestone', '#c4bcab').extrude(rectPlan(W, D), 0.9, { y: H, caps: 'top' });
  archRing(b, 7.4, 4.9, 5.5, 0.6, -D / 2 - 0.24, 23, ['#efe9db', '#9c9384']);
  // Inscription of Mehmed II over the door, tughra and verses in the recess and above it.
  b.at(0, 0, -D / 2 + 2.5, () => {
    inscription(b, 4.6, 1.5, { y: 6.35, z: -0.12 }, '#1d2a24');
    inscription(b, 2.2, 1.2, { y: 8.25, z: -0.12 }, '#1f4436');
    for (const s of [1, -1]) {
      inscription(b, 1.1, 2.6, { x: s * 2.95, y: 2.6, z: -0.06 }, '#1f4436');
      b.mat('marble', '#4f6b5a').cylinder(0.16, 3.6, { x: s * 2.3, z: -0.22, segments: 10 });
      b.mat('marble').box(0.5, 0.4, 0.5, { x: s * 2.3, y: 3.6, z: -0.22 }).box(0.5, 0.25, 0.5, { x: s * 2.3, z: -0.22 });
    }
    b.mat('marble').box(5.2, 0.35, 0.3, { y: 5.98, z: -0.14, skip: 'k' });
  });
  inscription(b, 5.6, 1.1, { y: 11.3, z: -D / 2 - 0.26 }, '#1f4436');
  // Iron-clad leaves of the door.
  for (const s of [1, -1]) b.at({ x: s * 2.1, z: -D / 2 + 2.5, ry: s > 0 ? Math.PI - LEAF : LEAF }, () => {
    b.mat('iron-black', '#3d4a42').box(2.1, 5.6, 0.14, { x: 1.05 });
    if (b.detail) for (let i = 0; i < 7; i++) b.mat('iron-black', '#23292a').box(2.06, 0.09, 0.2, { x: 1.05, y: 0.4 + i * 0.75 });
  });
  // Chambers of the gate keepers.
  for (const [z, ry] of [[-D / 2, 0], [D / 2, Math.PI]] as const) for (const s of [1, -1]) parts.at(b, { x: s * sx, z, ry }, () => windows(b, parts, { y: 9, w: 0.9, h: 1.7, every: 4.4, kind: 'grille' }, side));
  b.light([0, 4.6, 0], { color: '#ffcf90', intensity: 200, range: 16, when: 'night' });
  b.light([0, 1, -D / 2 - 6], { color: '#ffd9a3', intensity: 420, range: 26, when: 'night', direction: [0, 0.75, 0.66], angle: 0.8 });
  b.anchor('photo.1', [3, 0, -24], Math.PI).anchor('photo.2', [-5, 0, -22], Math.PI);
}
