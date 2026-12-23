/** Grass and wild flowers round the camera: patches of 4 x 4 m that the shader plants itself. */
import { Color, Mesh, type InstancedBufferAttribute, type InstancedBufferGeometry, type DataTexture } from 'three/webgpu';
import { attribute, cos, float, floor, Fn, fwidth, hash, int, ivec2, mix, normalLocal, normalViewGeometry, select, sin, smoothstep, textureLoad, uint, uniform, uniformArray, varyingProperty, vec2, vec3, vertexIndex } from 'three/tsl';
import { globals, sampleSurface, textureLayer, weather } from '@kit/render/index.ts';
import { GROUND } from '@kit/world/index.ts';
import { WINDOW } from './ground-window.ts';
import { LeafMaterial } from './leaf-light.ts';
import { leafCut, type F, type I, type PlantScene, type V2, type V3, type V4 } from './plant-nodes.ts';
import { numberedQuads, send } from './quad-geometry.ts';
import type { ViewCone } from './view-cone.ts';

const PATCH = 4;
/** Tufts per patch, two crossed cards each. */
const TUFTS = 92;

type Out<T> = T & { assign(v: T): void };
const out = <T>(type: string, name: string): Out<T> => varyingProperty(type as 'float', name) as unknown as Out<T>;

export class Grass {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  readonly #list: InstancedBufferAttribute;
  readonly #radius = uniform(40);
  readonly #density = uniform(1);
  #n = 0;

  constructor(scene: PlantScene, ground: DataTexture) {
    const { geometry, list } = numberedQuads(TUFTS * 2, 'patch', 2, 700);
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
    const m = new LeafMaterial(float(0.7)), uv = out<V2>('vec2', 'vGrassUv'), tint = out<V3>('vec3', 'vGrassTint'), kind = out<V2>('vec2', 'vGrassKind');
    const colors = uniformArray(GROUND.map((g) => new Color(g.color)), 'color');
    m.positionNode = Fn(() => {
      const patch = attribute<'vec2'>('patch', 'vec2'), v = int(vertexIndex), tuft = v.div(int(8)), k = v.mod(int(4)), card = v.div(int(4)).mod(int(2));
      // Whole patch numbers of the world: the same tuft stands in the same place whatever the anchor is.
      const grid = patch.add(scene.anchor.xz.div(PATCH)), seed = uint(grid.x.add(4096)).mod(uint(1024)).mul(uint(262144)).add(uint(grid.y.add(4096)).mod(uint(1024)).mul(uint(256))).add(uint(tuft)).toVar();
      const r = (n: number): F => hash(seed.mul(uint(7)).add(uint(n))) as unknown as F;
      const at = patch.add(vec2(r(0), r(1))).mul(PATCH).toVar(), cell = floor(at).toVar(), f = at.sub(cell).toVar();
      const read = (dx: number, dz: number): V4 => textureLoad(ground, ivec2(cell.add(vec2(dx, dz)).add(WINDOW * 64)).mod(int(WINDOW))) as unknown as V4;
      const here = read(0, 0).toVar(), y = mix(mix(here.x, read(1, 0).x, f.x), mix(read(0, 1).x, read(1, 1).x, f.x), f.y);
      const eye = at.sub(scene.eye.xz).length().toVar(), order = float(tuft).add(0.5).div(TUFTS);
      // Fewer tufts farther away, and the last ones sink into the ground.
      const left = smoothstep(float(0.35).mul(this.#radius), this.#radius, eye).oneMinus().mul(here.y).mul(this.#density), grow = smoothstep(0, 0.12, left.sub(order.mul(0.98))).toVar();
      const flower = r(3).lessThan(here.w.fract()).toVar(), size = r(4).mul(0.6).add(0.7).mul(grow).toVar();
      const width = select(flower, 0.2, here.z.mul(0.9).add(0.34)).mul(size), tall = select(flower, here.z.mul(1.25).add(0.05), here.z.mul(1.5)).mul(size).toVar();
      const a = r(5).mul(Math.PI).add(float(card).mul(1.45)), side = select(k.equal(int(0)).or(k.equal(int(3))), -0.5, 0.5), up = select(k.lessThan(int(2)), 0, 1);
      const gust = sin(globals.time.mul(1.9).add(at.x.mul(0.35)).add(at.y.mul(0.27))).mul(0.5).add(sin(globals.time.mul(4.7).add(at.x.mul(1.9)).sub(at.y.mul(1.3))).mul(0.22)).add(0.6);
      const bend = globals.wind.xz.mul(0.011).mul(gust).add(vec2(r(6), r(7)).sub(0.5).mul(0.3)).mul(up).mul(tall).toVar();
      const start = r(8);
      uv.assign(select(flower, vec2(start.add(float(side).mul(0.22)), r(9).add(float(up).mul(0.24))), vec2(start.add(float(side).mul(width.mul(1.7))), float(up).mul(0.93))) as V2);
      const base = (colors.element(int(here.w)) as unknown as V3), dry = r(10);
      const green = base.mul(mix(vec3(0.82, 0.92, 0.74), vec3(1.22, 1.14, 0.95), dry)), bloom = select(dry.lessThan(0.42), vec3(0.95, 0.93, 0.86), select(dry.lessThan(0.75), vec3(0.95, 0.72, 0.08), select(dry.lessThan(0.9), vec3(0.78, 0.07, 0.04), vec3(0.45, 0.32, 0.72))));
      tint.assign(select(flower, bloom, green.mul(mix(0.5, 1.18, float(up)))) as V3);
      kind.assign(vec2(select(flower, 1, 0), up) as V2);
      (normalLocal as unknown as Out<V3>).assign(vec3(bend.x, 1, bend.y).normalize() as unknown as V3);
      return vec3(at.x.add(cos(a).mul(side).mul(width)).add(bend.x), y.add(float(up).mul(tall)).sub(0.02), at.y.add(sin(a).mul(side).mul(width)).add(bend.y));
    })();
    const blade = sampleSurface(int(textureLayer('grass-blades')) as I, uv), petal = sampleSurface(int(textureLayer('leaf-blossom')) as I, uv), flower = kind.x.greaterThan(0.5);
    const height = select(flower, petal.height.mul(smoothstep(0.45, 0.6, kind.y)), blade.height);
    m.maskNode = height.greaterThan(leafCut(fwidth(uv).length().mul(512) as F));
    const w = weather({ color: tint.mul(select(flower, petal.color, blade.color)) as V3, roughness: float(0.85), metalness: float(0), normal: vec3(0, 0, 1) }, { height: kind.y, open: float(1) });
    m.colorNode = w.color;
    m.roughnessNode = w.roughness;
    m.metalnessNode = float(0);
    m.normalNode = normalViewGeometry;
    m.aoNode = kind.y.mul(0.5).add(0.5);
    return m;
  }

  /** Patches in view, relative to the anchor. */
  list(cone: ViewCone, anchorX: number, anchorZ: number, groundY: number): void {
    const radius = this.#radius.value, data = this.#list.array as Float32Array, reach = Math.ceil(radius / PATCH), cx = Math.floor(cone.x / PATCH), cz = Math.floor(cone.z / PATCH);
    this.#n = 0;
    if (cone.y - groundY < radius) {
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
        const x = (cx + i + 0.5) * PATCH, z = (cz + j + 0.5) * PATCH;
        if (Math.hypot(x - cone.x, z - cone.z) > radius + PATCH * 0.7 || this.#n * 2 >= data.length || !cone.sees(x, groundY, z, 9)) continue;
        data[this.#n * 2] = cx + i - anchorX / PATCH;
        data[this.#n * 2 + 1] = cz + j - anchorZ / PATCH;
        this.#n++;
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
