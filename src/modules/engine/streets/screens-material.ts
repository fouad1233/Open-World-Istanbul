import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, float, fwidth, max, select, smoothstep, sRGBTransferEOTF, uv, varying, vec2 } from 'three/tsl';
import { SCREEN } from './build/screen-kinds.ts';
import { bands } from './marks-material.ts';

type F = Node<'float'>;
type V4 = Node<'vec4'>;

/** Railings, wire mesh and ornate ironwork on flat sheets. Vertex data: kind and height, colour. */
export function screensMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.forceSinglePass = true;
  const data = varying(attribute<'vec4'>('data', 'vec4')) as unknown as V4, code = data.x.mul(255).round(), kind = code.div(64).floor(), high = code.mod(64).mul(0.08) as F;
  const s = uv().x as F, h = uv().y as F, fs = fwidth(s).max(1e-4) as F, fh = fwidth(h).max(1e-4) as F;
  const rail = (at: F | number, half: number): F => h.sub(at).add(half).div(fh).add(0.5).clamp().sub(h.sub(at).sub(half).div(fh).add(0.5).clamp()) as F;
  const post = bands(s, 2.4, 0.028, fs), frame = max(post, rail(0.05, 0.016), rail(high.sub(0.03) as F, 0.018)) as F;

  const bars = max(frame, bands(s, 0.115, 0.0085, fs)) as F;
  const p = s.add(h).mul(Math.SQRT1_2) as F, q = s.sub(h).mul(Math.SQRT1_2) as F, f = max(fs, fh) as F;
  const mesh = max(frame, bands(p, 0.06, 0.0022, f), bands(q, 0.06, 0.0022, f)) as F;
  // Rings between the bars in the upper third.
  const ring = vec2(s.div(0.115).fract().sub(0.5).mul(0.115), h.sub(high.mul(0.72))).length().sub(0.045).abs() as F, ornate = max(bars, rail(high.mul(0.72).add(0.055) as F, 0.008), smoothstep(f.add(0.006), 0.004, ring).mul(smoothstep(0.06, 0.02, f))) as F;
  m.colorNode = sRGBTransferEOTF(data.yzw as unknown as Node<'vec3'>) as Node<'vec3'>;
  m.roughnessNode = float(0.55);
  m.metalnessNode = float(0.3);
  m.opacityNode = select(kind.equal(SCREEN.bars), bars, select(kind.equal(SCREEN.mesh), mesh, select(kind.equal(SCREEN.ornate), ornate, post)));
  return m;
}
