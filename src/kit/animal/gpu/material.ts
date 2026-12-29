import { MeshStandardNodeMaterial, Vector3, type DataArrayTexture, type DataTexture, type Node } from 'three/webgpu';
import { attribute, cos, Fn, float, int, ivec2, mix, normalView, positionViewDirection, sin, texture, textureLoad, transformNormalToView, uniform, uniformArray, uv, varyingProperty, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { fleeting } from '../../render/fleeting.ts';
import { globals } from '../../render/globals.ts';
import { BEAST, BIRD, boneCount } from '../rig/bones.ts';
import { birdJoints, BIRDS } from '../shape/bird.ts';
import { beastJoints, BEASTS } from '../shape/beast.ts';
import { speciesOf, type RigFamily } from '../species.ts';

type Vec3Node = Node<'vec3'>;
type Vec4Node = Node<'vec4'>;
type FloatNode = Node<'float'>;

/** Numbers of one instance, in this order in the buffer; see `AnimalHerd.add`. */
export const INSTANCE_FLOATS = 16;

/** Where the head turns, per species of the family. */
function necks(family: RigFamily): Vector3[] {
  return speciesOf(family).map((s) => new Vector3(...(family === 'beast' ? beastJoints(BEASTS[s.kind]!)[BEAST.neck]! : birdJoints(BIRDS[s.kind]!)[BIRD.neck]!)));
}

/**
 * One material draws every animal of a family: bones, two blended clips, head turning after something, closing eyes.
 * All the CPU sends per animal are 16 numbers.
 */
export function animalMaterial(family: RigFamily, shape: DataTexture, motion: DataTexture, coats: DataArrayTexture): MeshStandardNodeMaterial {
  const place = attribute<'vec4'>('place', 'vec4'), pose = attribute<'vec4'>('pose', 'vec4'), clip = attribute<'vec4'>('clip', 'vec4'), look = attribute<'vec4'>('look', 'vec4');
  const width = boneCount[family] * 3, height = uniform(motion.image.height), pivots = uniformArray(necks(family), 'vec3');
  const turned = varyingProperty('vec3', 'vAnimalNormal') as unknown as Vec3Node & { assign(v: Vec3Node): void };
  // Light in the folds, eye or not, coat layer, tint. Packed: with sun shadows the 16 slots between the stages are nearly used up.
  const packed = varyingProperty('vec4', 'vAnimalLook') as unknown as Vec4Node & { assign(v: Vec4Node): void };

  /** One row of a bone matrix, both clips blended. */
  const row = (bone: FloatNode, k: number): Vec4Node => {
    const x = bone.mul(3).add(k + 0.5).div(width);
    const at = (r: FloatNode): Vec4Node => texture(motion, vec2(x, r.add(0.5).div(height))).level(float(0)) as unknown as Vec4Node;
    return mix(at(clip.x), at(clip.y), clip.z) as unknown as Vec4Node;
  };

  const m = new MeshStandardNodeMaterial();
  m.positionNode = Fn(() => {
    const species = int(clip.w), base = species.mul(3), v = int(vertexIndex);
    const a = textureLoad(shape, ivec2(v, base)).toVar(), b = textureLoad(shape, ivec2(v, base.add(1))).toVar(), c = textureLoad(shape, ivec2(v, base.add(2))).toVar();
    const p = a.xyz.toVar(), n = b.xyz.toVar();
    p.subAssign(n.mul(b.w).mul(pose.w).mul(1.15));

    // The head looks around: yaw, then pitch, about the root of the neck.
    const neck = pivots.element(species) as unknown as Vec3Node, yaw = look.x.mul(a.w), tilt = look.y.mul(a.w);
    const cy = cos(yaw), sy = sin(yaw), cx = cos(tilt), sx = sin(tilt);
    const turnHead = (q: Vec3Node): Vec3Node => {
      const y = q.y.mul(cx).sub(q.z.mul(sx)), z = q.y.mul(sx).add(q.z.mul(cx));
      return vec3(q.x.mul(cy).add(z.mul(sy)), y, z.mul(cy).sub(q.x.mul(sy)));
    };
    p.assign(turnHead(p.sub(neck)).add(neck));
    n.assign(turnHead(n));

    const r0 = mix(row(c.x, 0), row(c.y, 0), c.z).toVar(), r1 = mix(row(c.x, 1), row(c.y, 1), c.z).toVar(), r2 = mix(row(c.x, 2), row(c.y, 2), c.z).toVar();
    const p4 = vec4(p, 1);
    const q = vec3(r0.dot(p4), r1.dot(p4), r2.dot(p4)).mul(pose.z).toVar(), k = vec3(r0.xyz.dot(n), r1.xyz.dot(n), r2.xyz.dot(n)).toVar();

    // The whole body: roll, pitch, yaw.
    const [cr, sr, cp, sp, cw, sw] = [cos(pose.y), sin(pose.y), cos(pose.x), sin(pose.x), cos(place.w), sin(place.w)];
    const turnBody = (s: Vec3Node): Vec3Node => {
      const x = s.x.mul(cr).sub(s.y.mul(sr)), y1 = s.x.mul(sr).add(s.y.mul(cr)), y = y1.mul(cp).sub(s.z.mul(sp)), z = y1.mul(sp).add(s.z.mul(cp));
      return vec3(x.mul(cw).add(z.mul(sw)), y, z.mul(cw).sub(x.mul(sw)));
    };
    turned.assign(turnBody(k));
    packed.assign(vec4(c.w, b.w.greaterThan(0).select(float(1), float(0)), look.z.floor(), look.z.fract()));
    return turnBody(q).add(place.xyz);
  })();
  m.normalNode = transformNormalToView(turned).normalize();

  const tint = packed.w, coat = texture(coats, uv()).depth(int(packed.z.add(0.5)));
  // Fur catches light at the edge, like velvet.
  const edge = float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1)).pow(3), fur = coat.a.smoothstep(0.7, 0.9);
  const soaked = mix(float(1), float(0.72), globals.wetness.mul(fur));
  m.colorNode = coat.rgb.mul(tint.mul(0.44).add(0.89)).mul(edge.mul(fur).mul(0.55).add(1)).mul(soaked);
  m.roughnessNode = coat.a;
  m.metalnessNode = float(0);
  m.aoNode = packed.x;
  // The mirror behind a cat's eye.
  m.emissiveNode = vec3(0.55, 0.85, 0.35).mul(packed.y).mul(globals.night).mul(normalView.z.clamp(0, 1).pow(6)).mul(family === 'beast' ? 0.5 : 0.05);
  // A gull crosses its own width in two or three pictures.
  return family === 'bird' ? fleeting(m) : m;
}
