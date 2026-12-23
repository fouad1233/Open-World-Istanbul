import type { ModelBuilderApi, Vec3 } from '@contracts';

type B = ModelBuilderApi;

/** Single-arm pantograph on insulators, foot at y = 0, the knee to +Z. `up` = height of the contact strip. */
export function pantograph(b: B, o: { up?: number; w?: number; paint?: string } = {}): void {
  const { up = 1.6, w = 1.5, paint = '#b3342a' } = o;
  if (b.lod === 2) {
    b.mat('metal-painted', '#3a3b3d').at({ y: up * 0.5, rx: 0.6 }, (m) => m.box(0.06, 0.06, up));
    return;
  }
  const knee: Vec3 = [0, up * 0.46, 0.75], head: Vec3 = [0, up - 0.09, -0.12];
  b.mat('metal-painted', paint).box(1, 0.06, 0.06, { y: 0.16, z: -0.5 }).box(1, 0.06, 0.06, { y: 0.16, z: 0.5 }).mirrorX((s) => s.box(0.06, 0.06, 1.1, { x: 0.45, y: 0.16 }));
  b.tube([[0, 0.24, -0.42], knee], 0.045, { segments: 8 });
  b.mirrorX((s) => s.tube([knee, [0.3, head[1], head[2]]], 0.022, { segments: 6 }));
  if (b.detail) {
    b.mat('terrazzo', '#7b4a35').mirrorX((s) => {
      for (const z of [-0.5, 0.5]) for (const y of [0, 0.05, 0.1]) s.cylinder(0.075, 0.03, { x: 0.4, y, z, segments: 10 }).cylinder(0.045, 0.03, { x: 0.4, y: y + 0.02, z, segments: 8 });
    });
    b.mat('metal-painted', '#8d9296').tube([[0.12, 0.24, -0.2], [0.05, knee[1] - 0.05, knee[2]]], 0.015, { segments: 5 }).box(0.3, 0.16, 0.34, { y: 0.18, z: -0.3 });
  }
  // The head: two carbon strips with horns bent down at both ends.
  for (const z of [-0.14, 0.14]) b.mat('metal-painted', '#2a2b2c').tube([[-w / 2, up - 0.22, head[2] + z], [-w / 2 + 0.16, up - 0.03, head[2] + z], [w / 2 - 0.16, up - 0.03, head[2] + z], [w / 2, up - 0.22, head[2] + z]], 0.02, { segments: 5, elbow: 0.1 });
  if (b.detail) b.mat('steel').mirrorX((s) => s.box(0.03, 0.03, 0.3, { x: 0.32, y: up - 0.09, z: head[2] }));
}

/** Old pantograph: a diamond of thin tubes, foot at y = 0. */
export function diamondPantograph(b: B, o: { up?: number; w?: number } = {}): void {
  const { up = 1.3, w = 1.2 } = o;
  if (b.lod === 2) return;
  const y0 = 0.16, mid = (up + y0) / 2, reach = 0.62;
  b.mat('iron-black').mirrorX((s) => {
    const x = w * 0.36;
    s.box(0.05, 0.05, 1.1, { x, y: 0.1 });
    for (const k of [-1, 1]) s.tube([[x, y0, k * 0.18], [x * 0.86, mid, k * reach], [x * 0.6, up, k * 0.05]], 0.017, { segments: 5 });
    if (s.detail) for (const z of [-0.45, 0.45]) s.mat('terrazzo', '#e8e4da').cylinder(0.06, 0.1, { x, z, segments: 8 }).mat('iron-black');
  });
  if (b.detail) for (const k of [-1, 1]) b.tube([[-w * 0.31, mid, k * reach], [w * 0.31, mid, k * reach]], 0.012, { segments: 5 }).tube([[-w * 0.36, y0, k * 0.18], [w * 0.31, mid, k * reach]], 0.01, { segments: 4 });
  b.mat('steel').tube([[-w / 2, up - 0.12, 0], [-w / 2 + 0.14, up, 0], [w / 2 - 0.14, up, 0], [w / 2, up - 0.12, 0]], 0.024, { segments: 6, elbow: 0.08 });
}

/** Trolley pole of an old tram on its spring base, leaning back (+Z). */
export function trolleyPole(b: B, o: { long?: number; up?: number } = {}): void {
  const { long = 4, up = 2 } = o, z = Math.sqrt(Math.max(0.1, long * long - up * up));
  if (b.lod === 2) return;
  b.mat('iron-black').box(0.5, 0.05, 0.8).cylinder(0.12, 0.2, { y: 0.05, segments: 10 }).tube([[0, 0.22, -0.2], [0, 0.25 + up, z - 0.2]], 0.024, { segments: 6 });
  if (!b.detail) return;
  b.mat('metal-painted', '#6d6f72').mirrorX((s) => s.tube([[0.1, 0.18, -0.35], [0.1, 0.24, 0.3]], 0.03, { segments: 6 }));
  b.mat('brass').at({ y: 0.25 + up, z: z - 0.2, rz: Math.PI / 2 }, (w) => w.cylinder(0.055, 0.04, { y: -0.02, segments: 10 }));
  b.mat('fabric', '#b9ab8c').cable([0, 0.2 + up, z - 0.25], [0.3, -1.4, z * 0.9], 0.15, 0.007, 8);
}

/** Air conditioner of a roof, foot at y = 0. */
export function roofUnit(b: B, w: number, l: number, h = 0.32, o: { z?: number; fans?: number; paint?: string } = {}): void {
  b.at({ z: o.z ?? 0 }, (m) => {
    m.mat('metal-painted', o.paint ?? '#b9bec1').box(w, h, l, { bevel: b.lod === 0 ? 0.05 : 0, skip: 'b' });
    if (!m.detail) return;
    const fans = o.fans ?? 2;
    for (let i = 0; i < fans; i++) m.at({ y: h, z: (i - (fans - 1) / 2) * (l / fans) }, (f) => {
      const r = Math.min(w, l / fans) * 0.32;
      f.mat('metal-painted', '#7f858a').cylinder(r, 0.03, { segments: 14 }).mat('black').cylinder(r * 0.88, 0.034, { segments: 14 });
      f.mat('metal-painted', '#7f858a').box(r * 1.8, 0.042, 0.03).box(0.03, 0.042, r * 1.8);
    });
    m.mirrorX((s) => {
      s.mat('metal-painted', '#858b90');
      for (let k = 0; k < 4; k++) s.box(0.015, 0.025, l * 0.8, { x: w / 2, y: h * 0.2 + k * h * 0.17, skip: 'l' });
    });
  });
}

/** Low box row that hides the equipment on a tram roof. */
export function roofFairing(b: B, w: number, l: number, h = 0.3, paint = '#d6d8d8', z = 0): void {
  b.mat('plastic', paint).box(w, h, l, { z, taper: [0.92, 0.98], bevel: b.lod === 0 ? 0.04 : 0, skip: 'b' });
  if (b.detail) b.mat('metal-painted', '#8b9095').mirrorX((s) => {
    for (let i = 0; i < Math.floor(l / 1.2); i++) s.box(0.02, h * 0.42, 0.7, { x: w / 2 - 0.02, y: h * 0.24, z: z - l / 2 + 0.6 + i * 1.2, skip: 'l' });
  });
}

/** Domed ventilators along the middle of an old roof. */
export function torpedoVents(b: B, zs: readonly number[], y: number, paint = '#c9c6bb'): void {
  if (b.lod === 2) return;
  for (const z of zs) b.at(0, y, z, (v) => v.mat('metal-painted', paint).box(0.12, 0.12, 0.12).at({ y: 0.13, z: -0.17, rx: Math.PI / 2 }, (t) => t.cylinder(0.09, 0.34, { segments: 10 })));
}

/** Pipe or cable run along a roof, with clamps. */
export function roofConduit(b: B, path: readonly Vec3[], r = 0.02): void {
  if (b.lod > 0) return;
  b.mat('metal-painted', '#3d4043').tube(path, r, { segments: 6, elbow: 0.08 });
}
