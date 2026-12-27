/** Grass and wild flowers round the camera: patches of 4 x 4 m that the shader plants itself. */
import { Color, Mesh, type InstancedBufferAttribute, type InstancedBufferGeometry, type DataTexture } from 'three/webgpu';
import { attribute, cos, float, floor, Fn, hash, int, ivec2, mix, normalLocal, normalViewGeometry, select, sin, smoothstep, textureLoad, uint, uniform, uniformArray, varyingProperty, vec2, vec3, vertexIndex } from 'three/tsl';
import { LeafMaterial } from '@kit/render/foliage.ts';
import { globals, sampleSurface, textureLayer, weather } from '@kit/render/index.ts';
import { GROUND } from '@kit/world/index.ts';
import { WINDOW } from './ground-window.ts';
import type { F, I, PlantScene, V2, V3, V4 } from './plant-nodes.ts';
import { numberedQuads, send } from './quad-geometry.ts';
import { GRASS_PASSES, grassShare } from './reach.ts';
import type { ViewCone } from './view-cone.ts';

const PATCH = 4;
/** Tufts per patch and pass, one card each. */
export const TUFTS = 200;

type Out<T> = T & { assign(v: T): void };
const out = <T>(type: string, name: string): Out<T> => varyingProperty(type as 'float', name) as unknown as Out<T>;

export class Grass {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  readonly #list: InstancedBufferAttribute;
  readonly #radius = uniform(40);
  readonly #density = uniform(1);
  #n = 0;

  constructor(scene: PlantScene, ground: DataTexture) {
    const { geometry, list } = numberedQuads(TUFTS, 'plot', 3, 700);
    this.#list = list;
    this.mesh = new Mesh(geometry, this.#material(scene, ground));
    this.mesh.name = 'grass';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  get patches(): number {
    return this.#n;
  }

  configure(radius: number, density: number): void {
    this.#radius.value = radius;
    this.#density.value = density;
  }

  #material(scene: PlantScene, ground: DataTexture): LeafMaterial {
    const uv = out<V2>('vec2', 'vGrassUv'), tint = out<V3>('vec3', 'vGrassTint'), look = out<V2>('vec2', 'vGrassLook'), m = new LeafMaterial(look.y.mul(0.35) as F);
    const colors = uniformArray(GROUND.map((g) => new Color(g.color)), 'color');
    m.positionNode = Fn(() => {
      const plot = attribute<'vec3'>('plot', 'vec3'), patch = plot.xy, v = int(vertexIndex), k = v.mod(int(4)), tuft = v.div(int(4)).add(int(plot.z).mul(int(TUFTS))).toVar();
      // Whole patch numbers of the world: the same tuft stands in the same place whatever the anchor is.
      const grid = patch.add(scene.anchor.xz.div(PATCH)), seed = uint(grid.x.add(4096)).mod(uint(512)).mul(uint(1 << 19)).add(uint(grid.y.add(4096)).mod(uint(512)).mul(uint(1024))).add(uint(tuft)).toVar();
      const r = (n: number): F => hash(seed.mul(uint(7)).add(uint(n))) as unknown as F;
      const at = patch.add(vec2(r(0), r(1))).mul(PATCH).toVar(), cell = floor(at).toVar(), f = at.sub(cell).toVar();
      const read = (dx: number, dz: number): V4 => textureLoad(ground, ivec2(cell.add(vec2(dx, dz)).add(WINDOW * 64)).mod(int(WINDOW))) as unknown as V4;
      const here = read(0, 0).toVar(), y = mix(mix(here.x, read(1, 0).x, f.x), mix(read(0, 1).x, read(1, 1).x, f.x), f.y);
      // Lush, dry and trodden places. The waves fit into the 512 m by which the anchor moves.
      const wave = (kx: number, kz: number): F => sin(at.x.mul((kx * Math.PI * 2) / 512).add(at.y.mul((kz * Math.PI * 2) / 512))) as F;
      const dry = wave(17, 9).add(wave(-8, 21)).add(wave(47, -31).mul(0.7)).add(wave(26, 63).mul(0.6)).mul(0.3).add(0.42).clamp().toVar(), worn = smoothstep(0.72, 1, dry).toVar();
      const eye = at.sub(scene.eye.xz).length().toVar(), order = float(tuft).add(0.5).div(TUFTS * GRASS_PASSES), far = eye.div(this.#radius);
      const left = far.mul(far).mul(far).mul(far).oneMinus().max(0).div(eye.div(9).mul(eye.div(9)).add(1)).mul(here.y).mul(this.#density).mul(worn.mul(-0.6).add(1));
      // The last tufts sink into the ground; the few that stand far away are wider.
      const grow = smoothstep(0, 0.07, left.sub(order.mul(0.98))).toVar(), size = r(4).mul(0.7).add(0.65).mul(grow).toVar();
      const flower = r(3).mul(float(tuft).lessThan(TUFTS).select(1, 9)).lessThan(here.w.fract().mul(2)).toVar(), high = here.z.greaterThan(0.2).toVar();
      const width = here.z.mul(0.8).add(0.17).mul(eye.div(40).add(1)).mul(size), tall = here.z.mul(1.55).mul(worn.mul(-0.4).add(1)).add(select(flower, 0.13, 0)).mul(size).toVar();
      const a = r(5).mul(Math.PI * 2), side = select(k.equal(int(0)).or(k.equal(int(3))), -0.5, 0.5), up = select(k.lessThan(int(2)), 0, 1);
      const gust = sin(globals.time.mul(1.9).add(at.x.mul(0.35)).add(at.y.mul(0.27))).mul(0.5).add(sin(globals.time.mul(4.7).add(at.x.mul(1.9)).sub(at.y.mul(1.3))).mul(0.22)).add(0.6);
      const bend = globals.wind.xz.mul(0.012).mul(gust).add(vec2(r(6), r(7)).sub(0.5).mul(0.7)).mul(up).mul(tall).toVar();
      // Quarter of the picture: lawn, clover, tall grass, flowers.
      const column = select(flower, 0.5, select(high, 0, select(r(8).lessThan(0.3), 0.5, 0))), row = select(flower.or(high), 0.5, 0);
      uv.assign(vec2(float(side).add(0.5).mul(0.496).add(0.002).add(column), float(up).mul(0.49).add(row).add(0.002)) as V2);
      // Blades look up into the sun and shine more than the soil: darker, and darker still where they stand alone.
      const quiet = this.#density.mul(0.26).add(0.6);
      const base = colors.element(int(here.w)) as unknown as V3, own = r(10);
      const fresh = base.mul(mix(vec3(0.86, 0.84, 0.7), vec3(1.08, 0.98, 0.86), own)).mul(mix(vec3(0.9, 1.02, 0.86), vec3(1.26, 1.06, 0.84), dry.mul(dry)));
      // A tuft comes out of the ground in the colour of the ground and turns green on the way to the eye.
      const green = mix(fresh, base.mul(vec3(1.1, 0.98, 0.84)), smoothstep(0.25, 0.8, far));
      const bloom = select(own.lessThan(0.55), vec3(0.62, 0.61, 0.56), select(own.lessThan(0.82), vec3(0.62, 0.46, 0.05), select(own.lessThan(0.92), vec3(0.5, 0.05, 0.03), vec3(0.3, 0.22, 0.5))));
      tint.assign(select(flower.and(float(up).greaterThan(0.5)), bloom, green.mul(mix(0.92, 1.04, float(up)).mul(quiet))) as V3);
      look.assign(vec2(0, up) as V2);
      (normalLocal as unknown as Out<V3>).assign(vec3(bend.x, 1, bend.y).normalize() as unknown as V3);
      return vec3(at.x.add(cos(a).mul(side).mul(width)).add(bend.x), y.add(float(up).mul(tall)).sub(0.01), at.y.add(sin(a).mul(side).mul(width)).add(bend.y));
    })();
    const blade = sampleSurface(int(textureLayer('grass-blades')) as I, uv);
    m.maskNode = blade.height.greaterThan(0.42);
    const w = weather({ color: tint.mul(blade.color) as V3, roughness: float(0.85), metalness: float(0), normal: vec3(0, 0, 1) }, { height: look.y, open: float(1) });
    m.colorNode = w.color;
    m.roughnessNode = w.roughness;
    m.metalnessNode = float(0);
    m.normalNode = normalViewGeometry;
    m.aoNode = look.y.mul(0.2).add(0.8);
    return m;
  }

  /** Patches in view, relative to the anchor; those at the feet several times with other tufts. */
  list(cone: ViewCone, anchorX: number, anchorZ: number, groundY: number): void {
    const radius = this.#radius.value, density = this.#density.value, data = this.#list.array as Float32Array, reach = Math.ceil(radius / PATCH), cx = Math.floor(cone.x / PATCH), cz = Math.floor(cone.z / PATCH);
    this.#n = 0;
    if (cone.y - groundY < radius) {
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
        const x = (cx + i + 0.5) * PATCH, z = (cz + j + 0.5) * PATCH, d = Math.max(0, Math.hypot(x - cone.x, z - cone.z) - PATCH * 0.71);
        if (d > radius || !cone.sees(x, groundY, z, 9)) continue;
        const passes = Math.ceil(grassShare(d, radius) * density * GRASS_PASSES);
        for (let pass = 0; pass < Math.min(GRASS_PASSES, passes) && this.#n * 3 < data.length; pass++) {
          data[this.#n * 3] = cx + i - anchorX / PATCH;
          data[this.#n * 3 + 1] = cz + j - anchorZ / PATCH;
          data[this.#n * 3 + 2] = pass;
          this.#n++;
        }
      }
    }
    this.mesh.visible = this.#n > 0;
    send(this.mesh.geometry, this.#list, this.#n);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as LeafMaterial).dispose();
  }
}
