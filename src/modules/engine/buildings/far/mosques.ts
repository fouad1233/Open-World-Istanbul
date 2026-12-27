import { BufferAttribute, InstancedBufferGeometry, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, cameraViewMatrix, cos, float, Fn, mix, positionPrevious, screenSize, select, sin, smoothstep, transformNormalToView, varying, vec2, vec3, vec4 } from 'three/tsl';
import { globals } from '@kit/render/index.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** x, foot, z, turn, width, depth, random number, box number. */
export const MOSQUE_STRIDE = 8;

/** Silhouette of a neighbourhood mosque in unit size: hall, drum, dome, four small domes and a minaret. */
export function mosqueGeometry(): InstancedBufferGeometry {
  const p: number[] = [], n: number[] = [], k: number[] = [], idx: number[] = [];
  /** `part` 0 = stone, 1 = lead, 2 = minaret stone. The minaret keeps its own thickness. */
  const lathe = (cx: number, cz: number, profile: ReadonlyArray<readonly [number, number]>, sides: number, part: number): void => {
    const base = p.length / 3, rows = profile.length;
    profile.forEach(([r, y], j) => {
      const [r0, y0] = profile[Math.max(0, j - 1)], [r1, y1] = profile[Math.min(rows - 1, j + 1)], l = Math.hypot(y1 - y0, r0 - r1) || 1;
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        p.push(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
        n.push((Math.cos(a) * (y1 - y0)) / l, (r0 - r1) / l, (Math.sin(a) * (y1 - y0)) / l);
        k.push(part);
      }
    });
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < sides; i++) {
      const a = base + j * (sides + 1) + i, b = a + sides + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, part: number): void => {
    for (const [nx, ny, nz, c] of [[0, 0, 1, [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1]], [0, 0, -1, [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0]], [1, 0, 0, [x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1]], [-1, 0, 0, [x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0]], [0, 1, 0, [x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0]]] as Array<[number, number, number, number[]]>) {
      const b = p.length / 3;
      p.push(...c);
      for (let i = 0; i < 4; i++) {
        n.push(nx, ny, nz);
        k.push(ny ? 1 : part);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  };
  box(-0.47, 0.47, -0.3, 0.48, -0.1, 0.42, 0);
  box(-0.47, 0.47, -0.48, -0.3, -0.1, 0.28, 0);
  lathe(0, 0.09, [[0.36, 0.42], [0.36, 0.55]], 12, 0);
  lathe(0, 0.09, [[0.38, 0.55], [0.34, 0.7], [0.25, 0.83], [0.12, 0.91], [0, 0.93]], 12, 1);
  for (const x of [-0.3, 0, 0.3]) lathe(x, -0.39, [[0.11, 0.28], [0.08, 0.36], [0, 0.39]], 6, 1);
  // Minaret: radius in units of its own.
  lathe(10, 0, [[1.5, -0.1], [1.5, 0.45], [1, 0.52], [1, 1.35], [1.6, 1.42], [1.6, 1.5], [0.85, 1.5], [0.85, 1.72]], 8, 2);
  lathe(10, 0, [[1.05, 1.72], [0, 2.1]], 8, 3);
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(p), 3));
  g.setAttribute('normal', new BufferAttribute(Float32Array.from(n), 3));
  g.setAttribute('part', new BufferAttribute(Float32Array.from(k), 1));
  g.setIndex(idx);
  return g;
}

export function mosqueMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), site = attribute<'vec4'>('site', 'vec4') as V4, size = attribute<'vec4'>('size', 'vec4') as V4, p = attribute<'vec3'>('position', 'vec3'), n = attribute<'vec3'>('normal', 'vec3'), part = attribute<'float'>('part', 'float');
  // A minaret never gets narrower than a pixel. It cannot become paler like a thread, so it sinks before it is only a dash.
  const pixel = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(site.xyz, 1))).w.max(0.1).mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y)) as F;
  const w = size.x as F, d = size.y as F, small = w.min(d) as F, tall = small.mul(0.62).add(5) as F, real = small.mul(0.035).add(0.55) as F, tower = part.greaterThan(1.5), thin = real.max(pixel.mul(0.5)) as F, left = smoothstep(0.1, 0.25, real.div(pixel)) as F;
  const hall = p.xz.mul(vec2(w, d)) as V2, spire = vec2(p.x.sub(10).mul(thin).add(w.mul(0.45)), p.z.mul(thin).sub(d.mul(0.22))) as V2, local = select(tower, spire, hall) as V2;
  const c = cos(site.w), s = sin(site.w), turn = (v: V2): V2 => vec2(v.x.mul(c).add(v.y.mul(s)), v.y.mul(c).sub(v.x.mul(s))) as V2, xz = turn(local).add(site.xz) as V2, at = vec3(xz.x, site.y.add(p.y.mul(tall).mul(select(tower, left, float(1)))), xz.y) as V3;
  m.positionNode = Fn(() => {
    positionPrevious.assign(at);
    return at;
  })() as V3;
  const nr = turn(n.xz as V2), lead = varying(select(part.equal(1).or(part.equal(3)), float(1), float(0))) as F;
  m.normalNode = transformNormalToView(varying(vec3(nr.x, n.y, nr.y), 'vMosqueNormal').normalize()) as V3;
  m.colorNode = mix(vec3(0.62, 0.56, 0.45), vec3(0.27, 0.3, 0.33), lead) as V3;
  m.roughnessNode = mix(float(0.9), float(0.55), lead) as F;
  // Floodlit from below on every evening.
  m.emissiveNode = vec3(1, 0.72, 0.42).mul(varying(select(tower, float(1), p.y.mul(0.7).oneMinus().max(0.25)))).mul(lead.mul(0.6).oneMinus()).mul(globals.night).mul(0.16) as V3;
  m.name = 'buildings / far mosques';
  return m;
}
