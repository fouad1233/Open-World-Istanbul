/** Grounds of everyday sport: halı saha, basketball cage, tennis, swimming pool, athletics stadium, sports hall, skate park. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { arc, band, beam, fence, floodMast, frameLines, line, slab } from './draw.ts';
import { dugout, goal, net, scoreboard } from './pitch.ts';
import { grandstand } from './racing.ts';

/** Fence round a w x d court with a gap for the door in the middle of the -Z side. */
function courtFence(b: ModelBuilderApi, w: number, d: number, h: number, mesh: number): void {
  const x = w / 2, z = d / 2, opts = { h, mesh };
  fence(b, -x, z, x, z, opts);
  fence(b, -x, -z, -x, z, opts);
  fence(b, x, -z, x, z, opts);
  fence(b, -x, -z, -1, -z, opts);
  fence(b, 1, -z, x, -z, opts);
}

/** Masts at the four corners of a court, lamps turned to the middle; only two of them carry a real light. */
function courtLights(b: ModelBuilderApi, x: number, z: number, h: number): void {
  for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
    b.at({ x: sx * x, z: sz * z, ry: Math.atan2(sx, sz) }, () => floodMast(b, { h, lamps: [2, 1], light: sx === sz, intensity: 500, range: Math.max(x, z) * 2.4 }));
  }
}

/** Halı saha: fenced artificial grass with goals, a net over the top and lights. Long side along x, door at -Z. */
export function haliSaha(b: ModelBuilderApi, opts: { length?: number; width?: number; name?: string } = {}): void {
  const { length = 40, width = 22, name = 'YILDIZ HALI SAHA' } = opts, hl = length / 2, hw = width / 2;
  const stripes = b.lod === 2 ? 1 : 8;
  for (let i = 0; i < stripes; i++) {
    b.mat('grass', i % 2 ? '#3f8f2f' : '#4ea338');
    slab(b, -hl - 1.5 + (i * (length + 3)) / stripes, -hw - 1.5, -hl - 1.5 + ((i + 1) * (length + 3)) / stripes, hw + 1.5, 0.03);
  }
  b.mat('line-white');
  if (b.lod < 2) {
    frameLines(b, 0, 0, length, width, 0.1);
    line(b, 0, -hw, 0, hw, 0.1);
    arc(b, 0, 0, 3, 0, Math.PI * 2, 0.1, 20);
    for (const s of [-1, 1]) {
      arc(b, s * hl, 0, 6, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2, 0.1, 16);
      b.at({ x: s * hl, ry: (s * Math.PI) / 2 }, () => goal(b, 5, 2, 1.2));
    }
  }
  courtFence(b, length + 3, width + 3, 5, 0.6);
  courtLights(b, hl + 2.2, hw + 2.2, 9);
  b.anchor('door.main', [0, 0, -hw - 2.5], Math.PI).anchor('pitch.centre', [0, 0, 0]);
  if (b.lod === 2) return;
  b.at({ z: -hw - 1.6 }, () => {
    b.mat('metal-painted', '#14532d').box(Math.min(length, 12), 1.1, 0.12, { y: 3.2 });
    b.sign(name, Math.min(length, 12) - 0.4, 0.8, { y: 3.35, z: -0.08, background: '#14532d', color: '#ffffff', glow: 1 });
  });
  if (!b.detail) return;
  b.mat('plastic', '#2b2f33');
  for (let x = -hl; x <= hl + 0.1; x += length / 10) b.cable([x, 5, -hw - 1.5], [x, 5, hw + 1.5], 0.35, 0.012, 6);
  b.at({ x: -length * 0.25, z: hw + 2.6 }, () => dugout(b, { colour: '#14532d', seats: 6 }));
}

/** Basketball hoop with its board on a pole; faces -Z. */
export function basketHoop(b: ModelBuilderApi): void {
  b.mat('metal-painted', '#2d3a57').cylinder(0.09, 3.2, { z: 0.9, segments: 8 }).collideCylinder(0.12, 3.2, { z: 0.9 });
  beam(b, [0, 3.2, 0.9], [0, 3.3, 0.05], 0.07);
  b.mat('stucco-white').box(1.8, 1.05, 0.05, { y: 2.9 });
  if (b.lod === 2) return;
  b.mat('paint', '#e8641c').at({ y: 3.05, z: -0.28 }, () => b.torus(0.23, 0.018, { segments: 16 }));
  if (!b.detail) return;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.mat('white');
    beam(b, [Math.cos(a) * 0.23, 3.05, -0.28 + Math.sin(a) * 0.23], [Math.cos(a + 0.5) * 0.13, 2.65, -0.28 + Math.sin(a + 0.5) * 0.13], 0.006);
  }
  b.anchor('hoop', [0, 3.05, -0.28]);
}

/** Fenced basketball court (26 x 14 m), hoops at both x ends. */
export function basketballCourt(b: ModelBuilderApi, opts: { colour?: string; cage?: boolean } = {}): void {
  const { colour = '#b5563f', cage = true } = opts;
  b.mat('concrete', '#3f6b85');
  slab(b, -14.5, -8.5, 14.5, 8.5, 0.02);
  b.mat('concrete', colour);
  for (const s of [-1, 1]) slab(b, s * 14 - (s > 0 ? 5.8 : 0), -2.45, s * 14 + (s < 0 ? 5.8 : 0), 2.45, 0.028);
  if (b.lod < 2) {
    b.mat('line-white');
    frameLines(b, 0, 0, 28, 15, 0.08);
    line(b, 0, -7.5, 0, 7.5, 0.08);
    arc(b, 0, 0, 1.8, 0, Math.PI * 2, 0.08, 20);
    for (const s of [-1, 1]) {
      frameLines(b, s * 11.1, 0, 5.8, 4.9, 0.08);
      arc(b, s * 12.4, 0, 6.6, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2, 0.08, 24);
      b.at({ x: s * 13.6, ry: (s * Math.PI) / 2 }, () => basketHoop(b));
    }
  }
  if (cage) courtFence(b, 30, 17, 4, 0.5);
  courtLights(b, 15.6, 9.2, 8);
}

/** `courts` tennis courts side by side along z, each with its net, inside one fence. */
export function tennisCourts(b: ModelBuilderApi, opts: { courts?: number; surface?: 'clay' | 'hard'; fenced?: boolean } = {}): void {
  const { courts = 2, surface = 'clay', fenced = true } = opts, pitch = 17, d = courts * pitch, W = 36;
  b.mat(surface === 'clay' ? 'dirt' : 'concrete', surface === 'clay' ? '#b8603a' : '#2f6b52');
  slab(b, -W / 2, -d / 2, W / 2, d / 2, 0.02);
  for (let c = 0; c < courts; c++) {
    const z = -d / 2 + pitch * (c + 0.5);
    b.at({ z }, () => {
      if (surface === 'hard') { b.mat('concrete', '#2c5d8f'); slab(b, -11.9, -5.5, 11.9, 5.5, 0.028); }
      if (b.lod === 2) return;
      b.mat('line-white');
      frameLines(b, 0, 0, 23.77, 10.97, 0.06);
      for (const s of [-1, 1]) line(b, -11.885, s * 4.115, 11.885, s * 4.115, 0.06);
      for (const x of [-6.4, 6.4]) line(b, x, -4.115, x, 4.115, 0.06);
      line(b, -6.4, 0, 6.4, 0, 0.06);
      for (const s of [-1, 1]) b.mat('metal-painted', '#1f2b24').cylinder(0.05, 1.1, { z: s * 6, segments: 6 });
      b.collideBox(0.15, 1, 12);
      b.at({ ry: Math.PI / 2 }, () => {
        net(b, 12, 0.95, 0.18);
        b.mat('white').box(12, 0.07, 0.03, { y: 0.91 });
      });
    });
  }
  if (fenced) courtFence(b, W, d, 4, 0.6);
  courtLights(b, W / 2 + 0.6, d / 2 + 0.6, 9);
}

/** Outdoor swimming pool: raised tiled basin, lane ropes, starting blocks, ladders and a diving board at +x. */
export function swimmingPool(b: ModelBuilderApi, opts: { length?: number; lanes?: number; diving?: boolean } = {}): void {
  const { length = 50, lanes = 8, diving = true } = opts, w = lanes * 2.5 + 0.5, hl = length / 2, hw = w / 2;
  b.mat('travertine');
  for (const [x, z, bw, bd] of [[0, -hw - 1.5, length + 6, 3], [0, hw + 1.5, length + 6, 3], [-hl - 1.5, 0, 3, w], [hl + 1.5, 0, 3, w]] as const) {
    b.box(bw, 0.6, bd, { x, z, skip: 'b' }).collideBox(bw, 0.6, bd, { x, z });
  }
  b.mat('tile-white', '#7fd0e0');
  slab(b, -hl, -hw, hl, hw, 0.05);
  b.mat('glass', '#2fb6d8');
  slab(b, -hl, -hw, hl, hw, 0.42);
  b.anchor('pool.surface', [0, 0.42, 0]);
  if (b.lod === 2) return;
  b.mat('line-white', '#12407a');
  for (let i = 0; i < lanes; i++) line(b, -hl + 2, -hw + 0.25 + (i + 0.5) * 2.5, hl - 2, -hw + 0.25 + (i + 0.5) * 2.5, 0.25, 0.07);
  if (!b.detail) return;
  for (let i = 1; i < lanes; i++) {
    const z = -hw + 0.25 + i * 2.5, n = Math.round(length / 2);
    for (let k = 0; k < n; k++) b.mat('plastic', k < 3 || k > n - 4 ? '#d5342c' : i % 2 ? '#1f6fc2' : '#f2f2ee').box(length / n - 0.15, 0.1, 0.12, { x: -hl + (k + 0.5) * (length / n), y: 0.4, z, skip: 'b' });
  }
  for (let i = 0; i < lanes; i++) {
    const z = -hw + 0.25 + (i + 0.5) * 2.5;
    b.mat('plastic', '#1f6fc2').box(0.6, 0.4, 0.6, { x: -hl - 0.4, y: 0.6, z });
  }
  b.mat('chrome');
  for (const s of [-1, 1]) for (const x of [-hl * 0.7, hl * 0.7]) b.tube([[x, 0.1, s * (hw - 0.15)], [x, 1.45, s * (hw - 0.15)], [x, 1.45, s * (hw + 0.45)], [x, 0.6, s * (hw + 0.45)]], 0.035, { segments: 5, elbow: 0.2 });
  if (!diving) return;
  b.mat('concrete').box(0.8, 3, 0.8, { x: hl + 1.6, y: 0.6 }).mat('plastic', '#3fa7c9').box(3.6, 0.1, 0.9, { x: hl - 0.2, y: 3.6 });
  b.collideBox(3.6, 0.1, 0.9, { x: hl - 0.2, y: 3.6 });
}

/** Athletics stadium: 400 m track with eight lanes, grass infield and stands along the long sides. Long axis along x. */
export function athleticsStadium(b: ModelBuilderApi, opts: { rows?: number; colour?: string; name?: string } = {}): void {
  const { rows = 14, colour = '#1f6fc2', name = 'ATLETİZM STADI' } = opts, half = 42.2, r = 36.5, outer = r + 8 * 1.22;
  b.mat('grass', '#5c9a38');
  slab(b, -half, -r, half, r, 0.03);
  for (const s of [-1, 1]) band(b, s * half, 0, 0, r, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, 32, 0.03);
  b.mat('concrete', '#b4503c');
  for (const s of [-1, 1]) {
    slab(b, -half, s > 0 ? r : -outer, half, s > 0 ? outer : -r, 0.028);
    band(b, s * half, 0, r, outer, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, 32, 0.028);
  }
  if (b.lod < 2) {
    b.mat('line-white');
    for (let i = 0; i <= 8; i++) {
      const k = r + i * 1.22;
      for (const s of [-1, 1]) {
        line(b, -half, s * k, half, s * k, 0.06, 0.045);
        arc(b, s * half, 0, k, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, 0.06, 32);
      }
    }
    line(b, half - 2, r, half - 2, outer, 0.1, 0.05);
    for (const s of [-1, 1]) b.at({ x: s * (half + 12), ry: (s * Math.PI) / 2 }, () => goal(b));
    b.at({ x: half + r + 6, y: 4, ry: Math.PI / 2 }, () => scoreboard(b, { home: name, away: '', score: '00:00.00', w: 12 }));
    b.mat('steel').box(0.4, 4, 0.4, { x: half + r + 6.6, z: 4 }).box(0.4, 4, 0.4, { x: half + r + 6.6, z: -4 });
  }
  b.at({ z: -outer - 4, ry: Math.PI }, () => grandstand(b, { length: 90, rows, colour, roof: true }));
  b.at({ z: outer + 4 }, () => grandstand(b, { length: 90, rows: Math.round(rows * 0.6), colour, roof: false }));
  courtLights(b, half + r - 2, outer + 6, 26);
  b.anchor('track.start', [half - 2, 0, r + 4], Math.PI / 2);
}

/** Indoor arena or neighbourhood sports hall: glazed base, metal skin and a barrel roof; entrance at -Z. */
export function sportsHall(b: ModelBuilderApi, opts: { w?: number; d?: number; h?: number; name?: string; colour?: string } = {}): void {
  const { w = 48, d = 36, h = 10, name = 'SPOR SALONU', colour = '#1d5c8f' } = opts, rise = Math.min(8, d * 0.18);
  b.collideBox(w, h, d);
  b.mat('window').box(w - 0.4, 4, d - 0.4, { skip: 'tb' });
  b.mat('stucco-white', '#dcdedd').box(w, h - 4, d, { y: 4, skip: 't' });
  b.mat('metal-painted', colour).box(w + 0.3, 1, d + 0.3, { y: h - 1, skip: 'tb' });
  const n = b.lod === 0 ? 16 : b.lod === 1 ? 8 : 4;
  const arcAt = (i: number): [number, number] => [-(d / 2 + 0.8) * Math.cos((i / n) * Math.PI), h + rise * Math.sin((i / n) * Math.PI)];
  for (let i = 0; i < n; i++) {
    const [z0, y0] = arcAt(i), [z1, y1] = arcAt(i + 1);
    b.mat('corrugated', '#aeb6bc').quad([-w / 2 - 0.6, y0, z0], [-w / 2 - 0.6, y1, z1], [w / 2 + 0.6, y1, z1], [w / 2 + 0.6, y0, z0]);
    b.mat('stucco-white', '#c9ccce').tri([w / 2, h, 0], [w / 2, y1, z1], [w / 2, y0, z0]).tri([-w / 2, h, 0], [-w / 2, y0, z0], [-w / 2, y1, z1]);
  }
  if (b.lod === 2) return;
  b.mat('concrete').box(12, 0.4, 3.5, { y: 3.6, z: -d / 2 - 1.6 });
  for (const x of [-5.6, 5.6]) b.cylinder(0.18, 3.6, { x, z: -d / 2 - 3, segments: 8 });
  for (const x of [-3, 0, 3]) b.at({ x, z: -d / 2 + 0.15 }, () => b.door(2.4, 3, { style: 'glass', leaves: 2, frame: 'metal-painted' }));
  b.sign(name, Math.min(20, w * 0.6), 1.6, { y: h - 2.9, z: -d / 2 - 0.05, background: colour, color: '#ffffff', glow: 1 });
  b.anchor('door.main', [0, 0, -d / 2 - 2], Math.PI);
  b.light([0, 3.3, -d / 2 - 2.5], { color: '#ffe0b0', intensity: 90, range: 14, when: 'night' });
}

/** Ramp of a skate park: quarter circle, rideable side towards -Z, with a deck behind. */
export function quarterPipe(b: ModelBuilderApi, opts: { w?: number; h?: number } = {}): void {
  const { w = 6, h = 1.8 } = opts, r = h * 1.25, n = b.detail ? 8 : 3, end = Math.acos(1 - h / r);
  const p = (i: number): [number, number] => { const a = (i / n) * end; return [r * Math.sin(a), r * (1 - Math.cos(a))]; };
  const run = p(n)[0];
  b.solid((c) => {
    c.mat('concrete', '#c2bfb6');
    for (let i = 0; i < n; i++) {
      const [z0, y0] = p(i), [z1, y1] = p(i + 1);
      c.quad([-w / 2, y0, z0], [-w / 2, y1, z1], [w / 2, y1, z1], [w / 2, y0, z0]);
    }
    c.quad([-w / 2, h, run], [-w / 2, h, run + 1.2], [w / 2, h, run + 1.2], [w / 2, h, run]);
  });
  b.mat('concrete-dark');
  for (const s of [-1, 1]) {
    const x = (s * w) / 2, side: Vec3[] = [[x, 0, 0], ...Array.from({ length: n }, (_, i): Vec3 => [x, p(i + 1)[1], p(i + 1)[0]]), [x, h, run + 1.2], [x, 0, run + 1.2]];
    b.polygon(s < 0 ? side : side.reverse());
  }
  b.quad([w / 2, 0, run + 1.2], [-w / 2, 0, run + 1.2], [-w / 2, h, run + 1.2], [w / 2, h, run + 1.2]);
  b.mat('steel').tube([[-w / 2, h, run], [w / 2, h, run]], 0.06, { segments: 6 });
}

/** Skate park: quarter pipes at both ends, a funbox, a grind rail and a ledge on a concrete floor. */
export function skatePark(b: ModelBuilderApi): void {
  b.mat('concrete', '#a9a7a0');
  slab(b, -15, -9, 15, 9, 0.025);
  b.at({ x: -11, ry: -Math.PI / 2 }, () => quarterPipe(b, { w: 16 }));
  b.at({ x: 11, ry: Math.PI / 2 }, () => quarterPipe(b, { w: 16, h: 2.2 }));
  b.solid((c) => c.mat('concrete', '#d5342c').box(5, 0.7, 4, { z: 2, taper: [0.45, 1] }));
  b.mat('steel').tube([[-4, 0, -4], [-4, 0.55, -4], [4, 0.55, -4], [4, 0, -4]], 0.05, { segments: 6 });
  b.mat('concrete', '#1f6fc2').box(6, 0.45, 0.9, { z: -6.5 }).collideBox(6, 0.45, 0.9, { z: -6.5 });
  courtLights(b, 15.5, 9.5, 8);
}
