import { Color, DepthTexture, HalfFloatType, Matrix4, NodeMaterial, PerspectiveCamera, QuadMesh, RenderTarget, Vector3, Vector4, WebGPUCoordinateSystem, type Node, type Scene, type WebGPURenderer } from 'three/webgpu';
import { Fn, If, int, max, min, step, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import type { QualityLevel, WorldService } from '@contracts';
import { mirror, SMEAR } from '@kit/render/mirror.ts';
import { globals } from '@kit/render/globals.ts';
import { layNearPlane, mirrorCamera, planeInView, planeThrough } from './mirror-math.ts';
import { MIRROR_LAYER, MirrorThings } from './mirror-things.ts';

/** Share of the width of the scene, and pictures from one mirror image to the next. */
const LEVELS: Record<QualityLevel, { share: number; every: number } | null> = {
  low: null, medium: { share: 1 / 3, every: 3 }, high: { share: 1 / 2, every: 2 }, ultra: { share: 1 / 2, every: 2 },
};
/** The mirror sees a little more than the camera: waves lean outwards. */
const WIDER = 1.12;
/** Metres: from higher up the water shows nothing but sky; so close above it the picture would be a line. */
const HIGHEST = 200, LOWEST = 0.3;
/** The near plane lies this deep, so that no gap opens at the foot of a quay. */
const DEEPER = 0.12;
/** Seconds in which the image comes and goes. */
const FADE = 0.35;
/** From this wetness on streets mirror; metres between the heights that give the plane of a street. */
const WET = 0.3, REACH = 7;
/** Brighter than this a single pixel would flash in the waves. */
const BRIGHTEST = 10;

/** The world upside down below the sea or a wet street, drawn after the picture for the next ones. Off = no pass, no picture, no shader reads. */
export class Mirror {
  on = true;
  readonly things = new MirrorThings();
  readonly #renderer: WebGPURenderer;
  readonly #scene: Scene;
  readonly #eye: PerspectiveCamera;
  readonly #camera = new PerspectiveCamera();
  readonly #target: RenderTarget;
  readonly #inverse = uniform(new Matrix4());
  readonly #copies: ReadonlyArray<readonly [QuadMesh, RenderTarget]>;
  readonly #plane = new Vector4(0, 1, 0, 0);
  readonly #ahead = new Vector3();
  readonly #turn = new Matrix4();
  readonly #clear = new Color();
  #wait = 0;
  /** Nothing is painted, the targets hold one pixel. */
  #empty = false;
  /** What the last image shows. */
  #shows: 'sea' | 'ground' | null = null;

  constructor(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera) {
    this.#renderer = renderer;
    this.#scene = scene;
    this.#eye = camera;
    this.#camera.matrixAutoUpdate = this.#camera.matrixWorldAutoUpdate = false;
    this.#camera.layers.set(MIRROR_LAYER);
    // The same kind of target as the scene pass: every shader that is there already fits.
    const depth = new DepthTexture(1, 1);
    (depth as { isRenderTargetTexture: boolean }).isRenderTargetTexture = true;
    this.#target = new RenderTarget(1, 1, { type: HalfFloatType, depthTexture: depth });
    this.#target.texture.name = 'mirror / drawing';
    const drawing = texture(this.#target.texture), depths = texture(depth), size = mirror.size;
    const safe = (at: Node<'vec2'>): Node<'vec4'> => min(max(drawing.sample(at), 0), vec4(BRIGHTEST, BRIGHTEST, BRIGHTEST, 1)) as unknown as Node<'vec4'>;
    /** Mean of `rows` rows and `columns` columns around a place. */
    const mean = (at: Node<'vec2'>, columns: number, rows: number): Node<'vec4'> => {
      let sum: Node<'vec4'> = vec4(0) as unknown as Node<'vec4'>;
      const across = Math.max(1, columns / 2), down = rows / 2;
      // One read between two rows sees both.
      for (let x = 0; x < across; x++) for (let y = 0; y < down; y++) sum = sum.add(safe(at.add(vec2((x + 0.5) * 2 - across, (y + 0.5) * 2 - down).div(size)) as unknown as Node<'vec2'>)) as unknown as Node<'vec4'>;
      return sum.div(across * down) as unknown as Node<'vec4'>;
    };
    const far = renderer.reversedDepthBuffer ? 0 : 1;
    const nearness = (at: Node<'vec2'>): Node<'vec4'> => {
      const z = depths.sample(at).level(int(0)).x.toConst(), onScreen = vec2(at.x, at.y.oneMinus()).mul(2).sub(1);
      const view = this.#inverse.mul(vec4(onScreen, renderer.coordinateSystem === WebGPUCoordinateSystem ? z : z.mul(2).sub(1), 1)).toConst();
      return vec4(view.w.div(view.xyz.length()).abs().mul(step(1e-9, z.sub(far).abs())), 0, 0, 1) as unknown as Node<'vec4'>;
    };
    const copy = (name: string, node: Node<'vec4'>, to: RenderTarget): readonly [QuadMesh, RenderTarget] => {
      const m = new NodeMaterial();
      m.name = `render / mirror ${name}`;
      m.fragmentNode = node;
      m.depthTest = m.depthWrite = m.fog = m.lights = false;
      return [new QuadMesh(m), to];
    };
    this.#copies = [
      // Surfaces read copies: a wet street in the drawing itself must not read what is being drawn.
      copy('sheet', Fn(() => {
        const at = uv().mul(vec2(1, 1.5)).toConst(), low = at.sub(vec2(0, 1)).toConst(), right = low.sub(vec2(0.5, 0)).toConst(), out = vec4(0).toVar();
        const v2 = (n: unknown): Node<'vec2'> => n as Node<'vec2'>;
        If(low.y.lessThan(0), () => {
          out.assign(safe(v2(at)));
        }).ElseIf(right.x.lessThan(0), () => {
          out.assign(nearness(v2(low.mul(2))));
        }).ElseIf(right.y.lessThan(1 / 8), () => {
          out.assign(mean(v2(right.mul(vec2(2, 8))), 2, 8));
        }).ElseIf(right.x.lessThan(0.25).and(right.y.lessThan(1 / 8 + 1 / 32)), () => {
          out.assign(mean(v2(right.sub(vec2(0, 1 / 8)).mul(vec2(4, 32))), 4, 32));
        });
        return out;
      })() as unknown as Node<'vec4'>, mirror.sheet),
      copy('smeared', Fn(() => mean(uv() as unknown as Node<'vec2'>, 1, SMEAR))() as unknown as Node<'vec4'>, mirror.smeared),
    ];
    this.#leave();
  }

  /** After the picture. `still` = a test picture, which waits for nothing. */
  update(dt: number, level: QualityLevel, scene: readonly [number, number], world: WorldService | undefined, still: boolean): void {
    const rules = this.on ? LEVELS[level] : null, wish = rules ? this.#wish(world) : null;
    if (!rules) return this.#leave();
    if (wish !== this.#shows && this.#shows) {
      // The old image fades out before another plane takes over.
      if (this.#fade(this.#shows, -dt, still)) return;
      this.#shows = null;
      if (!wish) return;
    }
    if (!wish) return;
    if (this.#shows && --this.#wait > 0) return void this.#fade(wish, dt, still);
    this.#wait = rules.every;
    this.#draw(whole(scene[0] * rules.share, 4), whole(scene[1] * rules.share, 32), wish === 'ground');
    this.#shows = wish;
    this.#fade(wish, dt, still);
  }

  /** Strength of the image; true = still to be seen. */
  #fade(of: 'sea' | 'ground', by: number, still: boolean): boolean {
    const u = mirror[of];
    u.value = still ? (by >= 0 ? 1 : 0) : Math.min(1, Math.max(0, u.value + by / FADE));
    return u.value > 0;
  }

  #wish(world: WorldService | undefined): 'sea' | 'ground' | null {
    const p = this.#eye.position;
    if (mirror.seaInSight && p.y > LOWEST && p.y < HIGHEST) {
      this.#plane.set(0, 1, 0, 0);
      return 'sea';
    }
    if (!world || globals.wetness.value < WET) return null;
    const f = this.#eye.getWorldDirection(this.#ahead).setY(0).normalize(), x = p.x + f.x * REACH, z = p.z + f.z * REACH;
    const middle = world.groundHeight(x, z), ahead = world.groundHeight(x + f.x * REACH, z + f.z * REACH), right = world.groundHeight(x - f.z * REACH, z + f.x * REACH);
    // Steps and cliffs have no plane.
    if (Math.abs(ahead - middle) > REACH * 0.2 || Math.abs(right - middle) > REACH * 0.2) return null;
    planeThrough(x, z, f.x, f.z, REACH, middle, ahead, right, this.#plane);
    const above = this.#plane.x * p.x + this.#plane.y * p.y + this.#plane.z * p.z - this.#plane.w;
    return above > LOWEST && above < 12 ? 'ground' : null;
  }

  #draw(width: number, height: number, street: boolean): void {
    const { matrixWorld, fov, aspect, near, far, coordinateSystem } = this.#eye, camera = this.#camera, plane = this.#plane, renderer = this.#renderer;
    this.#empty = false;
    this.#target.setSize(width, height);
    mirror.sheet.setSize(width, height * 1.5);
    mirror.smeared.setSize(width, height / SMEAR);
    mirror.size.value.set(width, height);

    mirrorCamera(matrixWorld, plane, camera.matrixWorld);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.matrix.copy(camera.matrixWorld).decompose(camera.position, camera.quaternion, camera.scale);
    const half = Math.tan((fov * Math.PI) / 360) * WIDER, reversed = renderer.reversedDepthBuffer;
    // three.js asks for both before it draws and would otherwise make the projection anew.
    camera.coordinateSystem = coordinateSystem;
    (camera as unknown as { _reversedDepth: boolean })._reversedDepth = reversed;
    camera.near = near;
    camera.far = far;
    camera.projectionMatrix.makePerspective(-half * aspect * near, half * aspect * near, half * near, -half * near, near, far, coordinateSystem, reversed);
    const deeper = planeInView(camera.matrixWorld, plane, view);
    deeper.w += DEEPER;
    layNearPlane(camera.projectionMatrix, deeper, reversed ? 'reversed' : coordinateSystem === WebGPUCoordinateSystem ? 'zero-to-one' : 'minus-one-to-one');
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.#inverse.value.copy(camera.projectionMatrixInverse);

    const pixels = height / (2 * half);
    this.things.choose(this.#scene, camera, camera.position, pixels, street);
    const { autoClear } = renderer, target = renderer.getRenderTarget(), mrt = renderer.getMRT(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.#clear as never);
    renderer.autoClear = true;
    renderer.setMRT(null);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.#target);
    renderer.render(this.#scene, camera);
    for (const [quad, to] of this.#copies) {
      renderer.setRenderTarget(to);
      quad.render(renderer);
    }
    renderer.setRenderTarget(target);
    renderer.setMRT(mrt);
    renderer.setClearColor(this.#clear, alpha);
    renderer.autoClear = autoClear;

    mirror.eye.value.copy(camera.position);
    mirror.plane.value.copy(plane);
    mirror.pixels.value = pixels;
    this.#turn.copy(camera.matrixWorld).setPosition(0, 0, 0).invert();
    mirror.matrix.value.multiplyMatrices(camera.projectionMatrix, this.#turn);
  }

  /** Switched off: gives the memory back. */
  #leave(): void {
    if (this.#empty) return;
    this.#empty = true;
    this.#shows = null;
    mirror.sea.value = mirror.ground.value = 0;
    this.things.count = this.things.found = 0;
    for (const t of [this.#target, mirror.sheet, mirror.smeared]) t.setSize(1, 1);
  }

  dispose(): void {
    this.#leave();
    this.#target.dispose();
    for (const [quad] of this.#copies) (quad.material as NodeMaterial).dispose();
  }
}
const view = new Vector4();
/** The sheet of `kit/render/mirror.ts` divides the height by 32. */
const whole = (x: number, by: number): number => Math.max(2, Math.round(x / by)) * by;
