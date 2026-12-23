import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { FACADES, skin, type Facade, facadeOf } from './facades.ts';
import { storeys } from './mall.ts';
import { asPlan, extent, grow, rectPlan } from './plans.ts';
import { aviationLight } from './roof.ts';
import { belt, patch, Sheet, Shell } from './shell.ts';

const YELLOW = '#e3a81d';

export interface CraneSpec {
  /** Height of the jib. */
  h?: number;
  jib?: number;
  /** Direction of the jib, `rotation.y`. */
  turn?: number;
  color?: string;
}

/** Hammerhead tower crane; the turning part is the node `crane.jib`, the hook `crane.hook`. */
export function towerCrane(b: ModelBuilderApi, o: CraneSpec = {}): void {
  const { h = 80, jib = 46, turn = 0.6, color = YELLOW } = o, part = 3, n = Math.round(h / part), bar = b.detail ? 0.09 : 0.12;
  const section = (len: number, w: number): void => {
    b.mat('metal-painted', color);
    if (b.lod === 2) return void b.box(w * 0.55, len, w * 0.55, { skip: 'tb' });
    for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) b.box(bar * 2, len, bar * 2, { x: (x * w) / 2, z: (z * w) / 2, skip: 'tb' });
    for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => b.tube([[-w / 2, 0, -w / 2], [w / 2, len / 2, -w / 2], [-w / 2, len, -w / 2]], bar * 0.7, { segments: 3 }));
  };
  if (b.lod === 2) section(h, 2);
  else b.instances(Array.from({ length: n }, (_, i) => ({ x: 0, y: (i * h) / n, z: 0 })), () => section(h / n, 2));
  b.mat('concrete').box(5.5, 1, 5.5).collideBox(2.2, h, 2.2);
  b.node('crane.jib', [0, h, 0], () => b.at({ ry: turn }, () => {
    b.mat('metal-painted', '#5c6468').cylinder(1.3, 0.7, { segments: 12 });
    b.mat('metal-painted', color).box(1.8, 1.4, 1.8, { y: 0.7 }).at(0, 2, 0, () => b.cone(1, 7, { segments: 4 }));
    b.mat('metal-painted', '#eceae4').box(1.5, 2, 1.8, { x: 1.7, y: 0.4, z: -1 }).mat('glass-dark').box(1.4, 1.1, 0.1, { x: 1.7, y: 1.1, z: -1.92 });
    // Jib towards -Z: triangle truss; counter-jib with ballast behind.
    const arm = (z0: number, z1: number, deep: number): void => {
      const len = z1 - z0, k = Math.max(3, Math.round(Math.abs(len) / 2.4)), z = (i: number): number => z0 + (len * i) / k;
      b.mat('metal-painted', color);
      if (b.lod === 2) return void b.box(0.7, 0.7, Math.abs(len), { y: 1.7, z: (z0 + z1) / 2 });
      for (const x of [-0.7, 0.7]) b.box(0.16, 0.16, Math.abs(len), { x, y: 1.6, z: (z0 + z1) / 2 });
      b.box(0.18, 0.18, Math.abs(len), { y: 1.6 + deep, z: (z0 + z1) / 2 });
      const zig = (x: number): Vec3[] => Array.from({ length: k * 2 + 1 }, (_, i) => (i % 2 ? [0, 1.7 + deep, z(i / 2)] : [x, 1.65, z(i / 2)]));
      for (const x of [-0.7, 0.7]) b.tube(zig(x), 0.05, { segments: 3 });
    };
    arm(-1, -jib, 1.3);
    arm(1, jib * 0.3, 0.9);
    b.mat('concrete').box(1.6, 2.6, 2.6, { y: 0.4, z: jib * 0.28 });
    b.mat('iron-black').tube([[0, 9, 0], [0, 3, -jib * 0.62]], 0.05, { segments: 3 }).tube([[0, 9, 0], [0, 2.5, jib * 0.28]], 0.05, { segments: 3 });
    b.at(0, 9, 0, () => aviationLight(b)).at(0, 2.9, -jib + 0.4, () => aviationLight(b));
    if (b.lod < 2) b.at(0, 0, -jib * 0.6, () => {
      const drop = Math.min(h * 0.35, 22);
      b.mat('metal-painted', '#5c6468').box(1.5, 0.3, 1.4, { y: 1.3 }).mat('iron-black');
      for (const x of [-0.3, 0.3]) b.tube([[x, 1.3, 0], [x * 0.5, -drop, 0]], 0.03, { segments: 3 });
      b.mat('metal-painted', color).box(0.6, 0.7, 0.3, { y: -drop - 0.7 }).mat('steel').torus(0.22, 0.06, { y: -drop - 1.1, segments: 8 });
    });
  }));
}

export interface SiteSpec {
  plan?: readonly Vec2[];
  floors?: number;
  floorHeight?: number;
  /** Share of the storeys that already have their facade. */
  glazed?: number;
  facade?: Facade;
  crane?: boolean;
  /** Boards round the site with this name; empty = no fence. */
  name?: string;
}

/** Tower under construction: bare slabs and columns, core that runs ahead, safety nets, finished facade below, hoist, tower crane and site fence. */
export function constructionTower(b: ModelBuilderApi, o: SiteSpec = {}): void {
  const { floors = 30, floorHeight: fh = 3.8, glazed = 0.45, facade = FACADES.unitised, crane = true, name = 'KULE NOVA' } = o, plan = asPlan(o.plan ?? rectPlan(34, 28));
  const s = new Shell(() => plan, 0), done = Math.round(floors * glazed), top = floors * fh, size = extent(plan), thick = 0.32, edge = new Sheet();
  skin(b, s, storeys(done, fh), { ...facadeOf(facade), night: 0 });
  // Dark inside keeps the depth of the open storeys without drawing it.
  b.mat('concrete-dark', '#55534e').box(size.w * 0.42, top + fh * 1.6, size.d * 0.42, { x: size.x, z: size.z });
  const flat = (y: number, up: boolean): void => {
    const p = s.ring(y).map(([x, z]): Vec3 => [x, y, z]);
    b.polygon(up ? p : p.reverse());
  };
  b.mat('concrete');
  for (let i = done; i <= floors; i++) {
    const y = i * fh;
    for (const f of s.faces) belt(edge, s, f, y - thick, thick, 0, { thin: true });
    flat(y, true);
    if (b.lod < 2) flat(y - thick, false);
  }
  edge.draw(b);
  if (b.lod < 2) {
    const inside = new Shell(() => grow(plan, -1), 0), places: Array<{ x: number; z: number }> = [], props: Array<{ x: number; y: number; z: number }> = [];
    for (const f of inside.faces) for (let i = 0, n = Math.max(1, Math.round(f.length / 7)); i < n; i++) {
      const p = inside.point(f, (i / n) * f.length, 0);
      places.push({ x: p[0], z: p[2] });
    }
    for (const kx of [-0.4, -0.32, -0.24, 0.24, 0.32, 0.4]) for (const kz of [-0.38, -0.26, 0, 0.26, 0.38]) props.push({ x: size.x + kx * size.w, y: top - fh, z: size.z + kz * size.d });
    b.mat('concrete').instances(places.map((p) => ({ ...p, y: done * fh })), () => b.box(0.75, top - done * fh, 0.75, { skip: 'tb' }));
    // Starter bars, props and formwork of the storey that is being poured.
    if (b.detail) {
      b.mat('rust').instances(places.map((p) => ({ ...p, y: top })), () => {
        for (const x of [-0.25, 0, 0.25]) for (const z of [-0.25, 0.25]) b.box(0.04, 1.3, 0.04, { x, z, skip: 'b' });
      });
      b.mat('metal-painted', '#b5402c').instances(props, () => b.cylinder(0.05, fh - thick, { segments: 5, caps: false }));
    }
    b.mat('wood-light').box(size.w * 0.42 + 0.5, fh * 0.9, size.d * 0.42 + 0.5, { x: size.x, y: top + fh * 0.75, z: size.z, skip: 'tb' });
    // Nets round the storeys at work, orange edge protection below.
    const net = new Sheet(), bars = new Sheet();
    for (const f of s.faces) {
      patch(net, s, f, 0, f.length, top - fh * 2.2, top + 1.2, 1, [0, 0, f.length, fh * 3]);
      rearNet(net, s, f.length, () => f, top - fh * 2.2, top + 1.2);
      for (let i = done + 1; i < floors - 2; i++) for (const up of [0.5, 1.05]) belt(bars, s, f, i * fh + up, 0.08, -0.1, { thin: true, inner: -0.15 });
      belt(bars, s, f, top - fh * 2.3, 0.15, 1.1);
    }
    b.mat('fabric', '#2f7a5b');
    net.draw(b);
    b.mat('metal-painted', '#d8662a');
    bars.draw(b);
  }
  const lamps: Array<{ x: number; y: number; z: number }> = [];
  for (let i = done; i < floors; i += 2) for (const x of [-0.3, 0.3]) lamps.push({ x: size.x + x * size.w, y: (i + 1) * fh - thick - 0.35, z: size.z - size.d * 0.3 });
  if (b.lod < 2) b.mat('lamp', '#fff3d6').instances(lamps, () => b.box(0.5, 0.25, 0.3));

  if (b.lod < 2) b.at(size.x - size.w * 0.22, 0, size.z - size.d / 2 - 1.3, () => hoist(b, { h: top - fh }));
  if (crane) b.at(size.x + size.w / 2 + 3.4, 0, size.z + size.d * 0.1, () => {
    towerCrane(b, { h: top + 20 });
    if (b.lod < 2) for (let y = 30; y < top; y += 26) b.mat('metal-painted', YELLOW).box(4.4, 0.25, 0.25, { x: -2.2, y, z: -0.9 }).box(4.4, 0.25, 0.25, { x: -2.2, y, z: 0.9 });
  });
  b.collide({ shape: 'box', center: [size.x, top / 2, size.z], halfExtents: [size.w / 2, top / 2, size.d / 2] });
  if (name) siteFence(b, { plan: rectPlan(size.w + 26, size.d + 26).map(([x, z]): Vec2 => [x + size.x, z + size.z]), name });
}

function rearNet(sheet: Sheet, s: Shell, length: number, face: () => Shell['faces'][number], y0: number, y1: number): void {
  const f = face(), n = s.normal(f, 0, y0);
  sheet.quad(s.point(f, length, y0, 0.98), s.point(f, 0, y0, 0.98), s.point(f, 0, y1, 0.98), s.point(f, length, y1, 0.98), [0, 0, length, y1 - y0], [-n[0], 0, -n[2]]);
}

/** Builder's hoist: lattice mast with a cage as node `hoist.cage`; the building is at +Z. */
export function hoist(b: ModelBuilderApi, o: { h?: number; at?: number } = {}): void {
  const { h = 90, at = 0.4 } = o, n = Math.round(h / 1.5);
  b.instances(Array.from({ length: n }, (_, i) => ({ x: 0, y: (i * h) / n, z: 0 })), () => {
    b.mat('metal-painted', '#b9bec0');
    for (const [x, z] of [[0.33, 0.33], [-0.33, 0.33], [-0.33, -0.33], [0.33, -0.33]] as const) b.box(0.08, h / n, 0.08, { x, z, skip: 'tb' });
    if (b.detail) b.tube([[-0.33, 0, -0.33], [0.33, h / n, -0.33]], 0.03, { segments: 3 }).tube([[0.33, 0, 0.33], [-0.33, h / n, 0.33]], 0.03, { segments: 3 });
  });
  b.node('hoist.cage', [0, h * at, 0], () => b.mat('metal-painted', '#d8662a').box(1.5, 0.15, 3, { x: 1.2 }).box(1.5, 0.12, 3, { x: 1.2, y: 2.5 }).lattice(3, 2.3, { x: 1.95, y: 0.15, ry: -Math.PI / 2, step: 0.3, bar: 0.03 }).lattice(1.5, 2.3, { x: 1.2, y: 0.15, z: -1.5, step: 0.3, bar: 0.03 }).lattice(1.5, 2.3, { x: 1.2, y: 0.15, z: 1.5, step: 0.3, bar: 0.03 }));
  b.collideBox(1, h, 1);
}

/** Site fence of painted boards with the name of the project, a gate in the front and warning lamps. */
export function siteFence(b: ModelBuilderApi, o: { plan: readonly Vec2[]; name?: string; h?: number; color?: string }): void {
  const { name = 'KULE NOVA', h = 2.6, color = '#1f4e79' } = o, s = new Shell(() => asPlan(o.plan), 0), boards = new Sheet(), white = new Sheet();
  for (const f of s.faces) {
    const front = Math.cos(f.heading) > 0.8, gate = f.length * 0.72;
    for (const [from, to] of front ? [[0, gate - 3.5], [gate + 3.5, f.length]] as const : [[0, f.length]] as const) {
      belt(boards, s, f, 0.1, h, 0.05, { from, to, inner: -0.05 });
      patch(white, s, f, from, to, h * 0.12, h * 0.2, 0.06, [from, 0, to, 1]);
      const [p, q] = [s.point(f, from, 0), s.point(f, to, 0)];
      b.collideBox(to - from, h, 0.15, { x: (p[0] + q[0]) / 2, z: (p[2] + q[2]) / 2, ry: f.heading });
    }
    if (b.lod === 2) continue;
    for (let at = 7; at < f.length - 5; at += 16) {
      if (front && Math.abs(at - gate) < 9) continue;
      const p = s.point(f, at, 0, 0.09);
      b.at({ x: p[0], z: p[2], ry: f.heading }, () => b.sign(name, 9, 1.4, { y: 0.75, background: color, color: '#ffffff', font: 'display' }));
    }
    if (front) {
      const p = s.point(f, gate, 0);
      b.at({ x: p[0], z: p[2], ry: f.heading }, () => {
        for (const x of [-1.75, 1.75]) b.mat('metal-painted', '#d8dadb').lattice(3.4, h, { x, step: 0.25, bar: 0.03 });
        b.sign('DİKKAT: İNŞAAT ALANI', 3, 0.5, { x: -1.7, y: 1.5, z: -0.08, background: '#e3a81d', color: '#1c1c1c' }).anchor('gate', [0, 0, -3]);
      });
    }
  }
  b.mat('metal-painted', color);
  boards.draw(b);
  b.mat('metal-painted', '#eceae4');
  white.draw(b);
}
