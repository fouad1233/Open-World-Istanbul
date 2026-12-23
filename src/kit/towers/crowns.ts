import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { brighter, skin, type FacadeSpec } from './facades.ts';
import { triangulate } from '../model/geometry2d.ts';
import { extent, grow } from './plans.ts';
import { aviationLight, roofPlant } from './roof.ts';
import { belt, patch, rear, Sheet, Shell, upright, type Face } from './shell.ts';

/**
 * `flat` parapet and plant room · `screen` the glass runs on past the roof · `slope` cut off at an angle, high at the back · `blades` front and back run on ·
 * `steps` three receding storeys · `pyramid` glazed point · `lantern` recessed lit storey under a floating roof · `dome`.
 */
export type CrownKind = 'flat' | 'screen' | 'slope' | 'blades' | 'steps' | 'pyramid' | 'lantern' | 'dome';

export interface CrownSpec {
  kind: CrownKind;
  /** Height above the last floor. */
  h?: number;
  /** Colour of light lines along the edges at night. */
  glow?: string;
}

const HEIGHT: Record<CrownKind, number> = { flat: 1.4, screen: 8, slope: 16, blades: 12, steps: 12, pyramid: 22, lantern: 7, dome: 9 };

/** Flat roof surface over an outline of a shell. */
export function lid(b: ModelBuilderApi, shell: Shell, y: number, out = 0): void {
  b.polygon(shell.ring(y, out).map(([x, z]): Vec3 => [x, y, z]));
}

/** Top of a tower, from the roof at height `y`. Returns the highest point. */
export function crown(b: ModelBuilderApi, shell: Shell, y: number, spec: CrownSpec, facade: FacadeSpec): number {
  const { kind, glow } = spec, h = spec.h ?? HEIGHT[kind];
  // Lit glass instead of a lamp: by day the line is dark, not a painted stripe.
  const line = (at: number, out: number, faces: readonly Face[] = shell.faces, s: Shell = shell): void => {
    if (!glow) return;
    const sheet = new Sheet();
    for (const f of faces) belt(sheet, s, f, at, b.lod === 2 ? 0.9 : 0.35, out);
    b.mat('glass-lit', glow);
    sheet.draw(b);
  };
  const parapet = (at: number, high: number, faces: readonly Face[] = shell.faces): void => {
    const sheet = new Sheet();
    for (const f of faces) belt(sheet, shell, f, at, high, 0.12, { inner: -0.35 });
    for (const f of faces) rear(sheet, shell, f, at, () => at + high, -0.35);
    b.mat('metal-painted', '#aab2b6');
    sheet.draw(b);
  };
  const roof = (): void => {
    b.mat('roof-felt');
    lid(b, shell, y);
  };

  switch (kind) {
    case 'flat':
      roof();
      parapet(y - 0.2, h + 0.2);
      line(y + h - 0.5, 0.2);
      roofPlant(b, shell.ring(y), y);
      return y + Math.max(h, 6);
    case 'screen':
    case 'blades': {
      const tall = kind === 'screen' ? shell.faces : ends(shell);
      const low = shell.faces.filter((f) => !tall.includes(f));
      roof();
      wall(b, shell, tall, y, () => y + h, facade);
      if (low.length) parapet(y - 0.2, 1.6, low);
      line(y + h, 0.14, tall);
      roofPlant(b, shell.ring(y), y);
      return y + h;
    }
    case 'slope': {
      const { d, z } = extent(shell.ring(y)), top = (p: Vec3): number => y + 1 + ((p[2] - z) / d + 0.5) * (h - 1);
      wall(b, shell, shell.faces, y, top, facade, true);
      const ring = shell.ring(y), n = facing([0, top([0, 0, z]), z], [-1, top([0, 0, z]), z], [0, top([0, 0, z + 1]), z + 1]);
      // Glass from the dark part of the texture: the roof does not light up like a storey.
      b.mat('curtain-wall', brighter(facade.glass, 1.75)).mesh(ring.flatMap(([px, pz]) => [px, top([px, 0, pz]), pz]), triangulate(ring).reverse(), { normals: ring.flatMap(() => n), uvs: ring.flatMap(([px]) => [px, 0.4]) });
      if (b.detail) glazingBars(b, shell.ring(y), (px, pz) => top([px, 0, pz]), facade.pane * 2);
      if (glow && b.lod < 2) {
        const p = shell.ring(y, 0.1).map(([px, pz]): Vec3 => [px, top([px, 0, pz]) + 0.05, pz]);
        b.mat('glass-lit', glow).tube(p, 0.16, { closed: true, segments: 4 });
      }
      return y + h;
    }
    case 'steps': {
      const each = h / 3, { x, z } = extent(shell.ring(y));
      let base = shell;
      for (let i = 0; i < 3; i++) {
        const y0 = y + i * each, k = 1 - 0.18 * (i + 1), ring = shell.ring(y).map(([px, pz]): Vec2 => [x + (px - x) * k, z + (pz - z) * k]);
        b.mat('roof-felt');
        lid(b, base, y0);
        line(y0, 0.2, base.faces, base);
        base = new Shell(() => ring, y0);
        skin(b, base, [{ y0, y1: y0 + each }], facade);
      }
      b.mat('metal-painted', '#8d979d');
      lid(b, base, y + h, 0.4);
      const rim = new Sheet();
      for (const f of base.faces) belt(rim, base, f, y + h - 0.5, 0.5, 0.4);
      rim.draw(b);
      line(y + h - 0.4, 0.5, base.faces, base);
      return y + h;
    }
    case 'pyramid': {
      const { x, z } = extent(shell.ring(y)), ribs: Vec3[][] = [], tip: Vec3 = [x, y + h, z];
      parapet(y - 0.2, 0.6);
      b.mat('curtain-wall', facade.glass);
      const ring = shell.ring(y);
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(l / facade.pane)) * 1.5;
        const [a, c]: Vec3[] = [[p[0], y, p[1]], [q[0], y, q[1]]], n = facing(a, c, tip);
        b.mesh([...a, ...c, ...tip], [0, 1, 2], { normals: [...n, ...n, ...n], uvs: [0, 0, m, 0, m / 2, h] });
        if (shell.faces.length > 2 && shell.faces.some((f) => f.corners[0] === i)) ribs.push([a, tip]);
      });
      if (b.lod < 2) {
        b.mat(glow ? 'glass-lit' : 'metal-painted', glow ?? '#c3c9cd');
        for (const r of ribs) b.tube(r, 0.2, { segments: 4 });
      }
      return y + h;
    }
    case 'lantern': {
      roof();
      parapet(y - 0.2, 1.2);
      const size = extent(shell.ring(y)), back = Math.min(size.w, size.d) * 0.12, ring = grow(shell.ring(y), -back), box = new Shell(() => ring, y), panes = new Sheet(), bars = new Sheet();
      for (const f of box.faces) {
        patch(panes, box, f, 0, f.length, y, y + h - 0.8, 0, [0, 0, f.length, h]);
        if (b.lod < 2) for (let s = 0; s <= f.length + 0.01; s += f.length / Math.max(1, Math.round(f.length / 3))) upright(bars, box, f, Math.min(s, f.length), 0.18, y, y + h - 0.8, 0.2);
      }
      b.mat('glass-lit', glow ?? '#ffe2b4');
      panes.draw(b);
      for (const f of shell.faces) belt(bars, shell, f, y + h - 0.8, 0.8, 0.5, { inner: -back - 0.5 });
      b.mat('metal-painted', '#c9ced1');
      bars.draw(b);
      lid(b, shell, y + h, 0.5);
      return y + h;
    }
    case 'dome': {
      const { w, d, x, z } = extent(shell.ring(y));
      roof();
      parapet(y - 0.2, 1);
      const r = Math.min(w, d) * 0.42;
      b.at({ x, y, z, s: [(w * 0.42) / r, 1, (d * 0.42) / r] }, () => {
        b.mat('metal-painted', '#aab2b6').cylinder(r, 1.6, { segments: 32 });
        b.mat('curtain-wall', facade.glass).at(0, 1.6, 0, () => b.dome(r, { rise: h - 1.6, ribs: 16 }));
      });
      if (glow && b.lod < 2) b.mat('glass-lit', glow).at(x, y + 1.6, z, () => b.torus(r + 0.1, 0.15, { segments: 32 }));
      return y + h;
    }
  }
}

/** Bars over an inclined glass roof: along the slope every `step` metres, across it twice as far apart. */
function glazingBars(b: ModelBuilderApi, plan: readonly Vec2[], height: (x: number, z: number) => number, step: number): void {
  b.mat('metal-painted', '#4a5257');
  for (const across of [0, 1] as const) {
    const size = extent(plan), [from, to] = across ? [size.z - size.d / 2, size.z + size.d / 2] : [size.x - size.w / 2, size.x + size.w / 2], pitch = step * (across + 1);
    for (let at = from + pitch; at < to - pitch / 2; at += pitch) {
      const hits: number[] = [];
      plan.forEach((p, i) => {
        const q = plan[(i + 1) % plan.length]!;
        if (p[across] > at !== q[across] > at) hits.push(p[1 - across]! + ((q[1 - across]! - p[1 - across]!) * (at - p[across])) / (q[across] - p[across]));
      });
      hits.sort((m, n) => m - n);
      for (let i = 0; i + 1 < hits.length; i += 2) b.tube([hits[i]!, hits[i + 1]!].map((v): Vec3 => (across ? [v, height(v, at) + 0.04, at] : [at, height(at, v) + 0.04, v])), 0.06, { segments: 3 });
    }
  }
}

/** The two broad sides that look forwards and backwards; for round plans the whole wall. */
function ends(shell: Shell): readonly Face[] {
  const f = shell.faces.filter((q) => Math.abs(Math.cos(q.heading)) > 0.8);
  return f.length ? f : shell.faces;
}

/** Facade that runs on above the roof with its back and a coping. `top` gives the height over a point of the plan. */
function wall(b: ModelBuilderApi, shell: Shell, faces: readonly Face[], y: number, top: (p: Vec3) => number, facade: FacadeSpec, closed = false): void {
  const glass = new Sheet(), back = new Sheet(), bars = new Sheet();
  for (const f of faces) {
    const n = Math.max(1, Math.round(f.length / facade.pane)), stops = f.reach;
    for (let i = 0; i + 1 < stops.length; i++) {
      const [s0, s1] = [stops[i]!, stops[i + 1]!], [a, c] = [shell.point(f, s0, y), shell.point(f, s1, y)];
      const [ta, tc] = [top(a), top(c)], u = (s: number): number => (s / f.length) * n * 1.5;
      const [na, nc] = [shell.normal(f, s0, y), shell.normal(f, s1, y)];
      // The sill part of the texture stays dark at night: nobody works above the roof.
      const strip = Math.max(1, Math.round((Math.max(ta, tc) - y) / 4));
      for (let k = 0; k < strip; k++) {
        const at = (p: Vec3, t: number, j: number): Vec3 => [p[0], y + ((t - y) * j) / strip, p[2]];
        glass.quad(at(a, ta, k), at(c, tc, k), at(c, tc, k + 1), at(a, ta, k + 1), [u(s0), 0.04, u(s1), 0.7], na, nc);
      }
    }
    if (!closed) rear(back, shell, f, y, (p) => top(p) - 0.05, -0.3);
    if (!closed) belt(bars, shell, f, top(shell.point(f, 0, y)) - 0.3, 0.3, 0.12, { inner: -0.32 });
    if (b.lod === 2) continue;
    const every = b.lod === 1 ? 2 : 1, u = facade.uprights;
    if (u) for (let i = f.closed ? 1 : 0; i <= n; i += Math.max(1, u.every) * every) {
      const s = (i / n) * f.length;
      upright(bars, shell, f, s, u.w, y, top(shell.point(f, s, y)), u.d);
    }
  }
  b.mat('curtain-wall', brighter(facade.glass, 1.75));
  glass.draw(b);
  b.mat('metal-painted', facade.uprights?.tint ?? '#8d979d');
  bars.draw(b);
  b.mat('metal-painted', '#7b868c');
  back.draw(b);
}

function facing(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

/** Lattice or tube mast on a roof, with red lights. Stands on y = 0 of the current frame. */
export function mast(b: ModelBuilderApi, o: { h?: number; style?: 'needle' | 'lattice' } = {}): void {
  const { h = 24, style = 'needle' } = o;
  if (style === 'needle' || b.lod > 0) {
    b.mat('metal-painted', '#d9dcdd').cylinder(h * 0.022, h * 0.5, { top: h * 0.014, segments: 8 }).at(0, h * 0.5, 0, () => b.cylinder(h * 0.012, h * 0.5, { top: 0.04, segments: 6 }));
  } else {
    const w = h * 0.05, steps = Math.max(4, Math.round(h / 2.2));
    b.mat('metal-painted', '#c8452f');
    const at = (i: number, k: number): Vec3 => {
      const r = w * (1 - (0.7 * i) / steps), a = (k * Math.PI) / 2 + Math.PI / 4;
      return [r * Math.cos(a), (h * i) / steps, r * Math.sin(a)];
    };
    for (let k = 0; k < 4; k++) b.tube([at(0, k), at(steps, k)], 0.07, { segments: 4 });
    for (let i = 0; i < steps; i++) for (let k = 0; k < 4; k++) b.mat('metal-painted', i % 6 < 3 ? '#c8452f' : '#eceae4').tube([at(i, k), at(i + 1, k + 1)], 0.04, { segments: 3 });
    b.mat('white').ring(3, w * 0.9, () => b.box(0.3, 2.2, 0.14, { y: h * 0.7 }));
  }
  for (const y of [h, h * 0.5]) b.at(0, y, 0, () => aviationLight(b));
}
