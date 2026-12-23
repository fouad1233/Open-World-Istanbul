import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, dot, float, Fn, fract, length, mix, normalView, normalWorldGeometry, positionViewDirection, sin, smoothstep, sRGBTransferEOTF, step, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { globals } from '@kit/render/globals.ts';

/** 0..1 how hard it rains against the windows. One for all rooms: only one is ever open. */
export const rainOnGlass = uniform(0);

const noise = (p: Node<'vec2'>): Node<'float'> => fract(sin(dot(p, vec2(41.3, 289.1))).mul(43758.5)) as Node<'float'>;

/** Drops that stick and drops that run down; returns a slope that bends light, and how much water is there. */
const drops = Fn(([at]: [Node<'vec2'>]) => {
  const slope = vec2(0).toVar(), water = float(0).toVar();
  // Sticking drops, two sizes.
  for (const [size, salt] of [[46, 0], [90, 7]] as const) {
    const g = at.mul(size), cell = g.floor(), n = noise(cell.add(salt)), r = vec2(noise(cell.add(3.1 + salt)), noise(cell.add(9.7 + salt))).mul(0.5).add(0.25);
    const q = fract(g).sub(r), here = smoothstep(n.mul(0.24).add(0.06), 0, length(q)).mul(step(n, rainOnGlass.mul(0.62)));
    slope.addAssign(q.mul(here).mul(5));
    water.addAssign(here);
  }
  // Running drops with a wet trail.
  const lane = at.x.mul(17), column = lane.floor(), pace = noise(vec2(column, 1)).mul(0.5).add(0.25);
  const y = at.y.mul(1.4).add(globals.time.mul(pace)).add(noise(vec2(column, 5)).mul(9)), k = y.floor(), on = step(noise(vec2(column, k)), rainOnGlass.mul(0.5));
  const x = fract(lane).sub(0.5).add(sin(y.mul(9).add(column)).mul(0.12)), down = fract(y);
  const head = smoothstep(0.16, 0, length(vec2(x, down.sub(0.1).mul(3)))), trail = smoothstep(0.1, 0, x.abs()).mul(smoothstep(0.05, 0.2, down)).mul(down.oneMinus()).mul(0.5);
  slope.addAssign(vec2(x.mul(6), 0.6).mul(head.add(trail)).mul(on));
  water.addAssign(head.add(trail).mul(on));
  return vec3(slope, water.clamp());
}) as unknown as (at: Node<'vec2'>) => Node<'vec3'>;

let shared: MeshStandardNodeMaterial | null = null;

/**
 * Glass seen from indoors: clear, with a faint reflection. Upright panes with the tint `#ffffff` are windows, and rain
 * runs down them; a warm near-white (`#faf5ea`) is net curtain; every other tint is a vessel or a cabinet.
 */
export function roomGlass(): MeshStandardNodeMaterial {
  if (shared) return shared;
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.name = 'interiors / glass';
  m.forceSinglePass = true;
  const tint = varying(sRGBTransferEOTF(attribute<'vec4'>('color', 'vec4').rgb) as Node<'vec3'>);
  const pane = step(0.985, tint.r.min(tint.g).min(tint.b)).mul(step(normalWorldGeometry.y.abs(), 0.2));
  const net = step(0.93, tint.r).mul(pane.oneMinus());
  const wet = drops(uv() as Node<'vec2'>).mul(pane).toVar();
  const mirror = normalView.dot(positionViewDirection).abs().oneMinus().pow(4);
  m.colorNode = mix(mix(tint.mul(0.4), tint, net), vec3(0.6, 0.66, 0.7), wet.z);
  m.roughnessNode = mix(mix(0.05, 0.25, wet.z), 0.95, net);
  m.metalnessNode = float(0);
  m.normalNode = normalView.add(vec3(wet.xy, 0)).normalize();
  m.opacityNode = mix(mix(float(0.3), float(0.5), net), float(0.035), pane).add(mirror.mul(0.4).mul(net.oneMinus())).add(wet.z.mul(0.42)).clamp();
  return (shared = m);
}
