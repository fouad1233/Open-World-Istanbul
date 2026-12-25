import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DataArrayTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicNodeMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three/webgpu';
import { abs, attribute, cameraPosition, cameraProjectionMatrix, float, int, max, mix, modelViewMatrix, positionLocal, positionWorld, pow, smoothstep, texture, uniform, uv, vec3, vec4 } from 'three/tsl';
import type { GameContext, InteriorRoom, Vec3 } from '@contracts';
import '@contracts/ext/environment.ts';
import '@contracts/ext/interiors.ts';
import { globals } from '../render/globals.ts';
import { LAYERS } from './interior-skin.ts';
import type { Opening, SkinArrays } from './interior-skin.ts';
import { paintLayers, SIZE, type Palette } from './interior-paint.ts';

export interface HallLight {
  /** Colour of the daylight that has bounced through the hall, and its strength. */
  day: string; dayPower: number;
  lamp: string; lampPower: number;
  /** Air of the hall: colour towards which the far end fades. */
  haze: string;
  /** Strength of the sunbeams. */
  beams: number;
  /** Half width and length of the floor the sun can reach. */
  floor: { x: number; z0: number; z1: number };
}

/** Beams from windows down to the floor and the bright shapes they draw there. One mesh, moved by the sun in the shader. */
function beamGeometry(openings: readonly Opening[]): BufferGeometry {
  const start: number[] = [], inward: number[] = [], k: number[] = [], index: number[] = [];
  const quad = (o: Opening, corners: ReadonlyArray<readonly [number, number, number, number]>, pool: number): void => {
    const b = start.length / 3;
    for (const [a, h, t, side] of corners) {
      for (let i = 0; i < 3; i++) start.push(o.at[i]! + o.right[i]! * a * o.w * 0.5 + o.up[i]! * h * o.h * 0.5);
      inward.push(...o.inward);
      k.push(side, t, pool ? 1.5 + h * 0.5 : 0);
    }
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const o of openings) {
    if (!o.w) continue;
    for (const h of [-0.4, 0.4]) quad(o, [[-1, h, 0, 0], [1, h, 0, 1], [1, h, 1, 1], [-1, h, 1, 0]], 0);
    quad(o, [[0, -1, 0, 0], [0, 1, 0, 1], [0, 1, 1, 1], [0, -1, 1, 0]], 0);
    // In a bright shape the third number runs from 1 at the sill to 2 at the arch.
    quad(o, [[-1, -1, 1, 0], [1, -1, 1, 1], [1, 1, 1, 1], [-1, 1, 1, 0]], 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(start), 3));
  g.setAttribute('inward', new BufferAttribute(new Float32Array(inward), 3));
  g.setAttribute('k', new BufferAttribute(new Float32Array(k), 3));
  g.setIndex(index);
  return g;
}

/** Soft shine round every little lamp, always turned to the eye. */
function haloMesh(flames: readonly Vec3[]): Mesh {
  const at: number[] = [], corner: number[] = [], index: number[] = [];
  flames.forEach((f, i) => { for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { at.push(...f); corner.push(...c); } index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new BufferGeometry(), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), c = attribute<'vec2'>('corner', 'vec2');
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('corner', new BufferAttribute(new Float32Array(corner), 2));
  g.setIndex(index);
  m.vertexNode = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(positionLocal, 1)).add(vec4(c.mul(0.42), 0.05, 0)));
  const fade = float(1).sub(c.length()).max(0);
  m.colorNode = vec4(vec3(1, 0.6, 0.24).mul(fade.mul(fade).mul(fade)).mul(mix(float(0.42), float(0.7), globals.night)), 1);
  const mesh = new Mesh(g, m);
  mesh.name = 'halos';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/** Puts the painted hall into the room and lets day, night and sun move over it. Gone when the player leaves. */
export function showHall(ctx: GameContext, room: InteriorRoom, skin: SkinArrays, openings: readonly Opening[], flames: readonly Vec3[], palette: Palette, look: HallLight): { update(): void } {
  const pictures = new DataArrayTexture(paintLayers(palette), SIZE, SIZE, LAYERS.length);
  pictures.colorSpace = SRGBColorSpace;
  pictures.wrapS = pictures.wrapT = RepeatWrapping;
  pictures.magFilter = LinearFilter;
  pictures.minFilter = LinearMipmapLinearFilter;
  pictures.generateMipmaps = true;
  pictures.anisotropy = 8;
  pictures.needsUpdate = true;

  const day = uniform(1), sun = uniform(new Vector3(0, 1, 0)), shine = uniform(0), dayColor = uniform(new Color(look.day)), lampColor = uniform(new Color(look.lamp)), haze = uniform(new Color(look.haze));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(skin.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(skin.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(skin.uv, 2));
  geometry.setAttribute('color', new BufferAttribute(skin.color, 3));
  geometry.setAttribute('skin', new BufferAttribute(skin.skin, 4));
  geometry.setIndex(new BufferAttribute(skin.index, 1));

  const material = new MeshBasicNodeMaterial(), s = attribute<'vec4'>('skin', 'vec4');
  // Every corner of a face has the same layer; the half keeps rounding on the right side.
  const picture = texture(pictures, uv()).depth(int(s.x.add(0.5))).rgb, paint = picture.mul(attribute<'vec3'>('color', 'vec3'));
  const lit = dayColor.mul(s.y.mul(day).mul(look.dayPower)).add(lampColor.mul(s.z.mul(mix(float(0.75), float(1.25), globals.night)).mul(look.lampPower)));
  const sky = mix(vec3(0.02, 0.035, 0.075), vec3(1.55, 1.75, 1.95), day), far = positionWorld.sub(cameraPosition).length();
  // Panes are brightest in the middle, where one looks straight at the sky.
  const seen = mix(mix(paint.mul(lit), picture.mul(sky), s.w.min(1)), vec3(3.4, 2.2, 1.05), s.w.sub(1).clamp(0, 1)), air = float(1).sub(far.mul(-0.0055).exp());
  material.colorNode = mix(seen, haze.mul(day.mul(0.5).add(0.1)), air.mul(0.26));
  const mesh = new Mesh(geometry, material);
  mesh.name = 'painted hall';
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  const rays = beamGeometry(openings), light = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }), k = attribute<'vec3'>('k', 'vec3'), inward = attribute<'vec3'>('inward', 'vec3');
  const down = max(sun.y, 0.1), reach = positionLocal.y.sub(0.035).div(down).mul(k.y);
  light.positionNode = positionLocal.sub(sun.mul(reach));
  const through = smoothstep(0.03, 0.4, inward.dot(sun).negate()), across = float(1).sub(abs(k.x.mul(2).sub(1))), { x, z0, z1 } = look.floor;
  const on = float(1).sub(smoothstep(x - 0.6, x, abs(positionLocal.x))).mul(smoothstep(z0, z0 + 0.6, positionLocal.z)).mul(float(1).sub(smoothstep(z1 - 0.6, z1, positionLocal.z)));
  const beam = pow(across, 1.3).mul(smoothstep(0, 0.03, k.y)).mul(float(1).sub(k.y.mul(0.8))).mul(0.085), rise = k.z.sub(1), pool = smoothstep(0.02, 0.3, across.mul(float(1.15).sub(rise.mul(rise).mul(rise)))).mul(smoothstep(0, 0.12, rise)).mul(0.5);
  const strength = mix(beam, pool, k.z.min(1)).mul(through).mul(on).mul(shine).mul(look.beams);
  light.colorNode = vec4(vec3(1, 0.86, 0.62).mul(globals.sunColor).mul(strength), 1);
  const beams = new Mesh(rays, light);
  beams.name = 'sunbeams';
  beams.frustumCulled = false;
  beams.renderOrder = 5;

  const halos = haloMesh(flames);
  room.model.root.add(mesh, beams, halos);
  room.own(() => {
    for (const m of [mesh, beams, halos]) { m.removeFromParent(); m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    pictures.dispose();
  });
  const [ox, , oz] = room.toWorld([0, 0, 0]), [ax, , az] = room.toWorld([1, 0, 0]), cos = ax - ox, sin = oz - az;
  const update = (): void => {
    const d = globals.sunDirection.value, env = ctx.services.tryGet('environment'), grey = env?.weather === 'clear' || !env ? 1 : 0.35;
    // World to room: turned back about +Y.
    sun.value.set(d.x * cos - d.z * sin, d.y, d.x * sin + d.z * cos);
    const up = Math.max(0, Math.min(1, (d.y - 0.02) * 7)) * (1 - globals.night.value);
    shine.value = up * grey;
    day.value = (1 - globals.night.value) * (0.45 + 0.55 * Math.min(1, Math.max(0, d.y) * 2.4)) * (0.72 + 0.28 * grey);
  };
  update();
  return { update };
}
