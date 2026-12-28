import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, float, fract, frontFacing, fwidth, max, mix, normalView, select, smoothstep, step, uv, varying, vec3 } from 'three/tsl';
import { RAIL } from './relief/rails.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** Share of a pixel covered by bars of half width `r` every `gap` metres; melts into an even veil from afar. */
function bars(x: F, gap: number, r: number): F {
  const w = fwidth(x).max(0.0005) as F, d = fract(x.div(gap)).sub(0.5).abs().mul(gap) as F;
  return mix(float(r).sub(d).div(w).add(0.5).clamp(0, 1), float((2 * r) / gap), smoothstep(gap * 0.3, gap * 0.9, w)) as F;
}

const line = (x: F, at: number, r: number): F => float(r).sub(x.sub(at).abs()).div(fwidth(x).max(0.0005)).add(0.5).clamp(0, 1) as F;

/** Iron bars, bulging baroque railings, glass panes: thin things that are drawn, not modelled. */
export function railMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), data = attribute<'vec4'>('color', 'vec4'), kind = varying(data.w.mul(255)).add(0.5).floor() as F, u = uv().x as F, v = uv().y as F;
  const is = (k: keyof typeof RAIL): F => step(kind.sub(RAIL[k]).abs(), 0.5) as F;
  const plain = max(bars(u, 0.115, 0.0085), max(line(v, 0.07, 0.014), line(v, 0.82, 0.012))) as F;
  // Bars that swing out and back, with a scroll in every second gap.
  const swing = v.mul(6.6).sin().mul(0.018) as F, scroll = fract(u.div(0.23)).sub(0.5).mul(0.23).toVar(), ring = scroll.mul(scroll).add(v.sub(0.42).mul(v.sub(0.42))).sqrt() as F;
  const belly = max(max(bars(u.add(swing) as F, 0.115, 0.009), line(ring, 0.075, 0.009)), max(line(v, 0.06, 0.016), line(v, 0.72, 0.012))) as F;
  const grille = max(bars(u, 0.13, 0.009), bars(v.add(0.12) as F, 0.42, 0.011)) as F;
  const frame = max(bars(u.add(0.3) as F, 0.62, 0.028), max(line(v, 0.02, 0.05), line(v, 0.95, 0.02))) as F;
  const metal = plain.mul(is('bars')).add(belly.mul(is('belly'))).add(grille.mul(is('grille'))).add(frame.mul(is('glazing'))) as F, glass = is('glass').mul(0.3).add(is('glazing').mul(0.42)).mul(metal.oneMinus()) as F;
  const color = varying(data.rgb.pow(2.2)) as V3;
  m.colorNode = mix(vec3(0.16, 0.2, 0.21), color, select(glass.greaterThan(0.01), float(0), float(1))) as V3;
  // A grille is flat on its wall and the wall has no back: seen from inside the house it would hang in the air.
  m.opacityNode = metal.add(glass).clamp(0, 1).mul(select(frontFacing, float(1), is('grille').oneMinus())) as F;
  m.roughnessNode = mix(float(0.55), float(0.06), is('glass').add(is('glazing')).mul(metal.oneMinus())) as F;
  m.metalnessNode = float(0);
  m.normalNode = normalView as unknown as V3;
  m.transparent = true;
  m.depthWrite = false;
  m.side = DoubleSide;
  m.name = 'buildings / railings';
  return m;
}
