/** The second colour behind the C-line, and the line itself. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { densify } from '@kit/vehicle/curve.ts';
import { bead, curve, type Panels } from '@kit/vehicle/index.ts';

/** Factor on the paint: whatever colour the front has, the tail wears a deep shade of it. */
const DEEP = '#3a5a9c';

/** The C in the side view: along the sill, up behind the door, along the end of the window to the roof. `[y, z]`. */
const line = curve([[0.2, -0.75], [0.225, 0.3], [0.3, 0.58], [0.42, 0.71], [0.56, 0.735], [0.7, 0.66], [0.84, 0.54], [1, 0.42], [1.14, 0.3], [1.22, 0.26]]);
const HEIGHTS = [0.212, 0.222, 0.24, 0.27, 0.32, 0.39, 0.47, 0.55, 0.63, 0.7, 0.76, 0.8];

/** Rough distance behind the line: the slope tames it where the C runs flat along the sill. */
const beyond = (y: number, z: number): number => (z - line(y)) / Math.hypot(1, (line(y + 0.004) - line(y - 0.004)) / 0.008);

type Mesh = ModelBuilderApi['mesh'];
type Mat = ModelBuilderApi['mat'];

/** Runs `draw` and cuts everything painted along the C-line: the front keeps the colour, the tail gets the deep shade. */
export function twoTone(b: ModelBuilderApi, draw: () => void): void {
  const mesh = b.mesh, mat = b.mat;
  let painted = false;
  b.mat = function (this: ModelBuilderApi, ...args: Parameters<Mat>) {
    painted = args[0] === 'paint';
    return mat.apply(this, args);
  } as Mat;
  b.mesh = function (this: ModelBuilderApi, positions, indices, opts = {}) {
    // Mirrors are drawn around their own middle and belong to the front.
    if (!painted || !Array.from(positions).some((v) => Math.abs(v) > 0.35)) return mesh.call(this, positions, indices, opts);
    const { normals, uvs, ...rest } = opts, pos = Array.from(positions), nor = normals && Array.from(normals), uv = uvs && Array.from(uvs);
    const behind = Array.from({ length: pos.length / 3 }, (_, i) => beyond(pos[i * 3 + 1]!, pos[i * 3 + 2]!));
    const parts: [number[], number[]] = [[], []];
    /** New corner where the edge from i to j meets the line. */
    const cut = (i: number, j: number): number => {
      const t = behind[i]! / (behind[i]! - behind[j]!), id = behind.length;
      for (const [list, n] of [[pos, 3], [nor, 3], [uv, 2]] as const) if (list) for (let k = 0; k < n; k++) list.push(list[i * n + k]! + (list[j * n + k]! - list[i * n + k]!) * t);
      behind.push(0);
      return id;
    };
    for (let i = 0; i < indices.length; i += 3) {
      const t = [indices[i]!, indices[i + 1]!, indices[i + 2]!], deep = t.map((q) => behind[q]! > 0);
      if (deep[0] === deep[1] && deep[1] === deep[2]) {
        parts[deep[0] ? 1 : 0].push(...t);
        continue;
      }
      // One corner stands alone on its side of the line.
      const k = deep.findIndex((d, n) => d !== deep[(n + 1) % 3] && d !== deep[(n + 2) % 3]), [a, c, d] = [t[k]!, t[(k + 1) % 3]!, t[(k + 2) % 3]!];
      const p = cut(a, c), q = cut(a, d);
      parts[deep[k] ? 1 : 0].push(a, p, q);
      parts[deep[k] ? 0 : 1].push(p, c, d, p, d, q);
    }
    const look = { ...rest, ...(nor ? { normals: nor } : {}), ...(uv ? { uvs: uv } : {}) };
    if (parts[0].length) mesh.call(this, pos, parts[0], look);
    if (parts[1].length) {
      mat.call(this, 'paint', DEEP);
      mesh.call(this, pos, parts[1], look);
      mat.call(this, 'paint');
    }
    return this;
  } as Mesh;
  try {
    draw();
  } finally {
    b.mesh = mesh;
    b.mat = mat;
  }
}

/** Bright strip along the C: over the side window, down behind the door, forwards along the sill. */
export function cLine(b: ModelBuilderApi, p: Panels): void {
  if (b.lod > 0) return;
  const { wall, glass } = p.car, strip: Vec2[] = [[-0.013, 0], [-0.009, 0.011], [0.009, 0.011], [0.013, 0]];
  const down: Vec2[] = HEIGHTS.slice().reverse().map((y) => wall.side(line(y), y));
  const front = p.glassFrontU + 0.02, back = glass.side(0.18, 9)[0], n = 9;
  const over = Array.from({ length: n + 1 }, (_, i): Vec2 => [front + ((back - front) * i) / n, glass.vEdge * 0.99]);
  b.mirrorX((c) => {
    c.mat('steel', '#d5d8db').ao(1);
    bead(c, wall, densify([[wall.side(line(0.84), 9)[0], wall.vRim - 0.004], ...down, wall.side(-0.72, 0.205)], 0.08, false), strip, { closed: false });
    bead(c, glass, densify([...over, ...[1.12, 1.06, 1, 0.94, 0.88, 0.82].map((y): Vec2 => glass.side(line(y), y))], 0.1, false), strip, { closed: false });
  });
}
