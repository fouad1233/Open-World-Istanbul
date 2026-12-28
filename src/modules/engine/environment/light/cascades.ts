import {
  DepthTexture, DirectionalLight, GreaterEqualCompare, LessEqualCompare, LinearFilter, Matrix3, Matrix4, RenderTarget, ShadowBaseNode, Vector3, type Node, type NodeBuilder, type NodeFrame, type PerspectiveCamera,
  type Scene, type WebGPURenderer,
} from 'three/webgpu';
import { float, Fn, If, renderGroup, shadow, shadowPositionWorld, texture, uniform, vec2, vec4 } from 'three/tsl';
import type { QualityPreset } from '@contracts';
import { fadeOut } from '../sky/air.ts';
import { TURN } from './caster-math.ts';
import { Casters, layerOf, type CasterMap } from './casters.ts';
import { CASCADE_INTERVALS, cascadeSplits, longestDue, RIDING, RIDING_INTERVALS, sliceSphere, wholeTexels } from './cascade-math.ts';
import { facesSun } from './facing.ts';
import { boxFilter, softEdge } from './soft-edge.ts';

/** Room around each slice, so a picture that is a few frames old still covers what the camera sees. */
const MARGIN = 1.12;
/** Casters this far towards the sun still throw their shadow into the view: a 250 m tower at a low sun. */
const REACH_TO_SUN = 1600;
const DEPTH = 3200;
/** Metres the camera makes at most between two pictures; more is a cut or a teleport and no speed. */
const LEAP = 8;

/** Never part of the scene: the shadow node only needs its position, target and shadow. */
function createProxy(size: number): DirectionalLight {
  const light = new DirectionalLight();
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.autoUpdate = false;
  Object.assign(light.shadow.camera, { near: 1, far: DEPTH });
  return light;
}

/** Looks for what stands in the light, and comparisons over the width of a soft edge. */
const SOFTNESS = { low: [6, 9], medium: [6, 9], high: [9, 12], ultra: [9, 16] } as const;

/** The map belongs to the cascade and not to the shader of the first material, so that light in the air can read it as well. */
function createMap(renderer: WebGPURenderer, size: number): RenderTarget {
  const depthTexture = new DepthTexture(size, size);
  depthTexture.name = 'sun shadow';
  depthTexture.compareFunction = renderer.reversedDepthBuffer ? GreaterEqualCompare : LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
  const map = new RenderTarget(size, size, { count: 0 });
  map.depthTexture = depthTexture;
  renderer.initRenderTarget(map);
  return map;
}

interface Cascade extends CasterMap {
  map: RenderTarget;
  light: DirectionalLight;
  node: Node<'float'>;
  matrix: ReturnType<typeof createMatrix>;
  centre: number;
  radius: number;
  extent: number;
  at: Vector3;
  /** A corner of the grid of texels near `at`, in the world. */
  grid: Vector3;
  /** Where the camera looked when the map was drawn. */
  look: Vector3;
  /** When the map was drawn, seconds. */
  drawn: number;
}

const createMatrix = () => uniform(new Matrix4()).setGroup(renderGroup);

/**
 * Sun shadows in several maps, sharp near the camera and coarse far away. Compared to three's `CSMShadowNode`:
 * spheres instead of boxes (no swimming), maps are redrawn only as often as somebody sees it (saves draw calls), and a pixel
 * takes the sharpest map that covers it, with a soft change between maps.
 */
export class SunShadow extends ShadowBaseNode {
  static get type(): string {
    return 'SunShadow';
  }

  readonly #cascades: Cascade[];
  readonly #camera: PerspectiveCamera;
  readonly #splits: number[];
  readonly #casters = new Casters();
  readonly #sun = new Vector3(0, 1, 0);
  readonly #right = new Vector3();
  readonly #up = new Vector3();
  readonly #forward = new Vector3();
  readonly #centre = new Vector3();
  readonly #offset = new Vector3();
  readonly #eye = new Vector3();
  /** Metres per second of the camera, smoothed. */
  #speed = 0;
  /** The nearest map as the soft edges see it. */
  readonly #rows = new Matrix3();
  readonly #eyeAxes = new Matrix3();
  readonly #axes = uniform(new Matrix3()).setGroup(renderGroup);
  readonly #metres = uniform(1).setGroup(renderGroup);
  readonly #soft = uniform(0).setGroup(renderGroup);
  readonly #toSun = uniform(new Vector3(0, 1, 0)).setGroup(renderGroup);
  #last = 0;
  #shape = '';
  #frame = -1;
  #force = true;

  constructor(light: DirectionalLight, camera: PerspectiveCamera, renderer: WebGPURenderer, quality: QualityPreset) {
    super(light);
    this.#camera = camera;
    this.#splits = cascadeSplits(quality.shadowCascades, quality.shadowDistance);
    const wide = quality.level === 'high' || quality.level === 'ultra';
    const [looks, reads] = SOFTNESS[quality.level];
    // WebGL2 cannot read the depth of a map that it compares with.
    const near = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend && quality.shadowCascades > 1
      ? softEdge({ axes: this.#axes, metres: this.#metres, depth: DEPTH - 1, size: quality.shadowMapSize, reversed: renderer.reversedDepthBuffer, on: this.#soft }, looks, reads, wide ? SOFT : PLAIN)
      : wide ? SOFT : PLAIN;
    this.#cascades = this.#splits.map((_, i) => {
      const proxy = createProxy(quality.shadowMapSize);
      // Nine comparisons only where the edge of a shadow is wide enough on the screen to see them.
      proxy.shadow.filterNode = i === 0 ? near : PLAIN;
      proxy.shadow.camera.layers.mask = layerOf(i);
      const node = shadow(proxy, proxy.shadow), map = createMap(renderer, quality.shadowMapSize);
      Object.assign(node, { setupRenderTarget: () => ({ shadowMap: map, depthTexture: map.depthTexture }) });
      return {
        map, light: proxy, node: node as unknown as Node<'float'>, matrix: createMatrix(),
        centre: 0, radius: 1, extent: 1, texel: 1,
        at: new Vector3(), grid: new Vector3(), look: new Vector3(), drawn: -Infinity, due: true,
        // Nearer than this the sharper map covers everything.
        near: i ? this.#splits[i - 1]! * 0.95 : 0,
      };
    });
  }

  /** Edges that grow softer with the distance to what throws the shadow; otherwise they all have the same width. */
  set soft(on: boolean) {
    this.#soft.value = on ? 1 : 0;
  }

  /** Metres from the eye up to which there are maps. */
  get reach(): number {
    return this.#splits.at(-1)!;
  }

  /** TSL for light in the air: `t` metres from the eye along `direction` the sun shines (1) or not (0). Straight lines stay straight in every map. */
  ray(direction: Node<'vec3'>): (t: Node<'float'>) => Node<'float'> {
    const maps = this.#cascades.map((c) => {
      const fromEye = uniform(new Matrix4()).onRenderUpdate((_: unknown, self: { value: Matrix4 }) => {
        const { x, y, z } = this.#camera.position;
        self.value.makeTranslation(x, y, z).premultiply(c.matrix.value);
      }) as unknown as Node<'mat4'>;
      return { texture: c.map.depthTexture!, from: fromEye.mul(vec4(0, 0, 0, 1)).xyz.toConst(), way: fromEye.mul(vec4(direction, 0)).xyz.toConst() };
    });
    return (t) => {
      const lit = float(1).toVar();
      const look = (i: number): void => {
        const m = maps[i];
        if (!m) return;
        const p = m.from.add(m.way.mul(t)).toConst(), off = p.xy.sub(0.5).abs().toConst();
        If(off.x.max(off.y).lessThan(0.49), () => {
          lit.assign((texture(m.texture, vec2(p.x, p.y.oneMinus())) as unknown as { compare(z: Node<'float'>): Node<'float'> }).compare(p.z as Node<'float'>));
        }).Else(() => look(i + 1));
      };
      look(0);
      return lit;
    };
  }

  /** Redraws all maps in the next picture: after a jump in time or a teleport. */
  invalidate(): void {
    this.#force = true;
  }

  /** Runs before the maps are drawn, with the final camera of the frame. */
  override updateBefore(frame: NodeFrame): boolean | undefined {
    const { frameId, scene } = frame as unknown as { frameId: number; scene: Scene };
    if (frameId === this.#frame) return undefined;
    this.#frame = frameId;
    if (this.#fit()) this.#casters.choose(scene, this.#camera, this.#sun, this.#cascades);
    this.#axes.value.multiplyMatrices(this.#rows, this.#eyeAxes.setFromMatrix4(this.#camera.matrixWorld));
    return undefined;
  }

  /** Places the maps that are due; false = none. */
  #fit(): boolean {
    const camera = this.#camera, shape = `${camera.fov} ${camera.aspect}`;
    if (shape !== this.#shape) {
      this.#shape = shape;
      this.#cascades.forEach((c, i) => {
        const { centre, radius } = sliceSphere(i ? this.#splits[i - 1]! : camera.near, this.#splits[i]!, (camera.fov * Math.PI) / 180, camera.aspect);
        const size = c.light.shadow.mapSize.width;
        c.centre = centre;
        c.radius = radius;
        c.extent = radius * MARGIN;
        c.texel = (2 * c.extent) / size;
        Object.assign(c.light.shadow.camera, { left: -c.extent, right: c.extent, top: c.extent, bottom: -c.extent });
        c.light.shadow.camera.updateProjectionMatrix();
        c.light.shadow.normalBias = c.texel * 1.4 + 0.012;
        c.light.shadow.bias = (camera as { reversedDepth?: boolean }).reversedDepth ? 0.00003 : -0.00003;
        c.drawn = -Infinity;
      });
    }
    const light = this.light as DirectionalLight;
    // Every map takes the light as it is when it is drawn. In steps, however small, all shadows of the city would twitch together.
    this.#sun.subVectors(light.position, light.target.position).normalize();
    this.#toSun.value.copy(this.#sun);
    this.#right.set(this.#sun.z, 0, -this.#sun.x);
    if (this.#right.lengthSq() < 1e-6) this.#right.set(1, 0, 0);
    this.#right.normalize();
    this.#up.crossVectors(this.#sun, this.#right);
    camera.getWorldDirection(this.#forward);

    let any = false;
    const now = performance.now() / 1000, intervals = this.#pace(now) ? RIDING_INTERVALS : CASCADE_INTERVALS, turn = longestDue(this.#cascades.map((c) => now - c.drawn), intervals);
    for (const [i, c] of this.#cascades.entries()) {
      this.#centre.copy(camera.position).addScaledVector(this.#forward, c.centre);
      const moved = this.#centre.distanceTo(c.at) > c.radius * (MARGIN - 1) * 0.8;
      const looked = c.look.dot(this.#forward) < Math.cos(TURN);
      c.due = this.#force || moved || looked || i === turn || intervals[i] === 0 || c.drawn === -Infinity;
      if (!c.due) continue;
      any = true;
      // Whole texels only: the grid of the map stands still in the world. It is counted from its last place, not from the middle of the
      // world: seen from there the smallest turn of the sun would shift it by metres and draw every edge anew.
      if (c.drawn === -Infinity) c.grid.copy(this.#centre);
      const way = this.#offset.subVectors(this.#centre, c.grid), x = way.dot(this.#right), y = way.dot(this.#up), z = way.dot(this.#sun);
      c.grid.addScaledVector(this.#right, wholeTexels(x, c.texel)).addScaledVector(this.#up, wholeTexels(y, c.texel)).addScaledVector(this.#sun, z);
      c.look.copy(this.#forward);
      c.drawn = now;
      c.at.copy(this.#centre);
      c.light.position.copy(c.grid).addScaledVector(this.#sun, REACH_TO_SUN);
      c.light.target.position.copy(c.light.position).sub(this.#sun);
      c.light.updateMatrixWorld(true);
      c.light.target.updateMatrixWorld(true);
      c.light.shadow.needsUpdate = true;
      c.light.shadow.updateMatrices(c.light);
      c.matrix.value.copy(c.light.shadow.matrix);
      if (i > 0) continue;
      const r = this.#right, u = this.#up, s = this.#sun;
      this.#rows.set(r.x, r.y, r.z, u.x, u.y, u.z, s.x, s.y, s.z);
      this.#metres.value = 2 * c.extent;
    }
    this.#force = false;
    return any;
  }

  /** Does the camera ride? */
  #pace(now: number): boolean {
    const { position } = this.#camera, way = this.#eye.distanceTo(position), dt = now - this.#last;
    if (dt > 0 && way < LEAP) this.#speed += (way / dt - this.#speed) * Math.min(1, dt * 6);
    this.#eye.copy(position);
    this.#last = now;
    return this.#speed > RIDING;
  }

  override build(builder: NodeBuilder, output?: string | Node | null): string | Node | null {
    // This node must run before the maps are drawn.
    (builder as unknown as { addSequentialNode(node: unknown): void }).addSequentialNode(this);
    return super.build(builder, output);
  }

  override setup(): Node {
    return Fn((_: unknown, builder: NodeBuilder) => {
      this.setupShadowPosition(builder);
      const faces = facesSun(builder, this.#toSun as unknown as Node<'vec3'>), lit = float(1).toVar();
      const look = (): void => {
        const position = vec4(shadowPositionWorld as Node<'vec3'>, 1);
        const light = float(0).toVar(), open = float(1).toVar();
        this.#cascades.forEach((c, i) => {
          If(open.greaterThan(0.002), () => {
            const p = c.matrix.mul(position).xy.sub(0.5).abs().mul(2);
            const share = fadeOut(i === this.#cascades.length - 1 ? 0.9 : 0.93, 1, p.x.max(p.y)).toVar();
            If(share.greaterThan(0), () => {
              light.addAssign(c.node.mul(share).mul(open));
              open.mulAssign(share.oneMinus());
            });
          });
        });
        lit.assign(light.add(open));
      };
      if (faces) If(faces, look);
      else look();
      return lit;
    })() as unknown as Node;
  }

  override dispose(): void {
    for (const c of this.#cascades) {
      (c.node as unknown as { dispose(): void }).dispose();
      c.map.dispose();
    }
    super.dispose();
  }
}

const SOFT = boxFilter(3, 1.15);
const PLAIN = boxFilter(2, 1.1);
