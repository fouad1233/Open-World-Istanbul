import { Color, Mesh, MeshStandardNodeMaterial, Vector2, type Node, type NodeMaterial, type Object3D } from 'three/webgpu';
import { attribute, float, Fn, mix, modelWorldMatrix, normalLocal, normalWorldGeometry, positionLocal, positionPrevious, positionWorld, select, smoothstep, sRGBTransferEOTF, uniform, uv, varying, vec3, vec4 } from 'three/tsl';
import { classMaterial, globals } from '@kit/render/index.ts';
import { THREAD } from '@kit/bridges/thread.ts';
import { glow } from '@kit/render/glow.ts';
import { vertexSurface } from '@kit/render/material-table.ts';
import { THIN_SPAN } from '../bake/threads.ts';
import { thickness } from './thin.ts';

/** Light on the walls, relative to white paper in the evening. The exposure follows the dark around them: with more than this pale stone is white and loses its drawing. */
const STRENGTH = 0.36;
const DARK = { color: new Color(0), span: new Vector2(0, 1) };

/**
 * Light of floodlights on a surface: real lamps cannot do it, a mosque needs dozens of them, and from the other shore the
 * whole old town glows. `light` = colour, and height on the building 0..1.
 */
function flood(color: Node<'vec3'>, open: Node<'float'>, light: Node<'vec4'>): Node<'vec3'> {
  // The lamps stand below: roofs and domes get less, the upper end of a wall as well.
  const facing = smoothstep(1.15, -0.1, normalWorldGeometry.y), height = light.w.mul(0.5).oneMinus();
  return color.mul(light.rgb).mul(facing).mul(height).mul(open).mul(globals.night).mul(STRENGTH) as Node<'vec3'>;
}

/** Moves the corner to `at` in this picture and in the last one, or it would seem to move. */
const placed = (at: Node<'vec3'>): Node<'vec3'> => Fn(() => {
  positionPrevious.assign(at);
  return at;
})() as Node<'vec3'>;

/** The common wall material plus floodlights; marked bars shrink where a line stands in for them (`threads.ts`); colour and place come from `mesh.userData.flood`. */
function modelMaterial(): NodeMaterial {
  const base = classMaterial('solid') as MeshStandardNodeMaterial, m = base.clone();
  const own = (object: Object3D | null | undefined): typeof DARK => (object?.userData.flood as typeof DARK | undefined) ?? DARK;
  const span = uniform(new Vector2(0, 1)).onObjectUpdate(({ object }) => own(object).span);
  const color = uniform(new Color(0)).onObjectUpdate(({ object }) => own(object).color);
  const mark = uv().x.negate().sub(THREAD), bar = select(mark.greaterThanEqual(0), mark, 0) as Node<'float'>;
  m.positionNode = placed(positionLocal.sub(normalLocal.mul(bar.mul(thickness(bar, modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz as Node<'vec3'>).oneMinus()))) as Node<'vec3'>);
  const light = vec4(color, positionWorld.y.sub(span.x).mul(span.y).clamp()) as Node<'vec4'>;
  m.emissiveNode = (base.emissiveNode as Node<'vec3'>).add(flood(m.colorNode as Node<'vec3'>, m.aoNode as Node<'float'>, light)) as Node<'vec3'>;
  return m;
}

/**
 * Walls and roofs a few pixels wide: colours, snow, lit windows and floodlights, no textures. Attribute `flood` = see above.
 * WebGPU allows 16 values between vertex and fragment stage and the common material needs them all, so colour and occlusion share one.
 */
function farMaterial(): NodeMaterial {
  const m = new MeshStandardNodeMaterial(), s = vertexSurface(), raw = attribute<'vec4'>('color', 'vec4');
  const paint = varying(vec4(sRGBTransferEOTF(raw.rgb) as Node<'vec3'>, raw.a)), tint = paint.rgb as Node<'vec3'>, ao = paint.a as Node<'float'>;
  const snow = smoothstep(0.35, 0.8, normalWorldGeometry.y).mul(globals.snow).mul(smoothstep(0.3, 0.75, ao));
  const color = mix(tint.mul(s.shade), vec3(0.8, 0.83, 0.88), snow) as Node<'vec3'>;
  const thin = attribute<'vec4'>('thin', 'vec4').mul(THIN_SPAN);
  m.positionNode = placed(positionLocal.sub(thin.xyz.mul(thickness(thin.w as Node<'float'>, positionLocal).oneMinus())) as Node<'vec3'>);
  m.colorNode = color;
  m.roughnessNode = mix(s.roughness, 0.8, snow);
  m.metalnessNode = s.metalness.mul(snow.oneMinus());
  m.aoNode = ao;
  m.emissiveNode = glow({ ...s, tint, ao }, float(0.8)).mul(snow.oneMinus()).add(flood(color, ao, attribute<'vec4'>('flood', 'vec4'))) as Node<'vec3'>;
  return m;
}

let far: NodeMaterial | null = null;
let model: NodeMaterial | null = null;

export const skylineMaterial = (): NodeMaterial => (far ??= farMaterial());

/** Puts the material with floodlights and shrinking bars on the walls of a model that stands with its foot at `y`; without a colour it stays dark. */
export function floodlit(root: Object3D, color: string | null, y: number, height: number): void {
  const own = { color: new Color(color ?? 0), span: new Vector2(y, 1 / height) }, walls = classMaterial('solid');
  root.traverse((o) => {
    if (!(o instanceof Mesh) || o.material !== walls) return;
    o.material = model ??= modelMaterial();
    o.userData.flood = own;
  });
}
