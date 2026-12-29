import type { Scene, WebGPURenderer } from 'three/webgpu';
import type { Part } from './rehearsal.ts';
import { QuickDraw, type Insides as DrawInsides } from './quick-draw.ts';

interface RenderObject { readonly scene: Scene }
type Draw = (object: unknown, material: unknown, scene: unknown, camera: unknown, lights: unknown, group: unknown, clipping: unknown, pass?: string) => void;

/** What this file needs of the insides of three.js 0.188. Another version without them simply compiles the usual way. */
interface Insides {
  _pipelines?: { getForRender(object: RenderObject, promises?: Promise<unknown>[] | null): unknown };
  _nodes?: {
    getForRender(object: RenderObject): unknown;
    get(object: RenderObject): { nodeBuilderState?: unknown };
    nodeBuilderCache?: Map<unknown, unknown>;
    getForRenderCacheKey?(object: RenderObject): unknown;
  };
  _objects?: { get(object: unknown, material: unknown, scene: unknown, camera: unknown, lights: unknown, context: unknown, clipping: unknown, pass?: string): RenderObject };
  backend: { draw(...about: unknown[]): void };
  _currentRenderContext: unknown;
  _renderObjectDirect?: Draw;
  _handleObjectFunction?: Draw;
}

/** Milliseconds of shader building per frame while somebody plays, and behind a cover. One shader takes 5 to 40 ms and cannot be split. */
const PLAYING = 4, COVERED = 40, PAUSED = 14;
const nothing = (): void => {};

/**
 * New shaders without a standstill. The renderer builds a shader the moment it first draws a thing, and the browser waits for the graphics
 * card: with a hundred new shaders at once the whole browser freezes for seconds. Between `open` and `close` it works differently:
 * the card compiles in the background, the building of the source text gets a budget per frame, and whatever is not ready yet is left out of the picture.
 * Pictures that other modules draw once into a texture are drawn outside and wait as usual, because they have only this one chance.
 */
export class ShaderGate {
  /** A cover hides the picture: more work per frame is welcome. */
  covered: () => boolean = () => false;
  /** Things that go through the passes only for their shaders, see `rehearsal.ts`. */
  rehearsed: Map<object, Part> = new Map();
  #open = false;
  #budget = PLAYING;
  #spent = 0;
  /** Pipelines the card works on. */
  #pending = 0;
  /** Things left out for lack of time, in this frame and in the last one. */
  #skipped = 0;
  #left = 0;
  constructor(renderer: WebGPURenderer) {
    const inside = renderer as unknown as Insides, { _pipelines: pipelines, _nodes: nodes, _objects: objects } = inside;
    const draw = inside._renderObjectDirect;
    if (!pipelines || !nodes?.nodeBuilderCache || !nodes.getForRenderCacheKey || !objects || !draw || inside._handleObjectFunction !== draw) return;

    const find = pipelines.getForRender, started: Promise<unknown>[] = [];
    pipelines.getForRender = (object, promises = null) => {
      if (promises || !this.#open) return find.call(pipelines, object, promises);
      const pipeline = find.call(pipelines, object, started);
      if (started.length) {
        for (const p of started) {
          this.#pending++;
          void p.finally(() => this.#pending--);
        }
        started.length = 0;
      }
      return pipeline;
    };

    const build = nodes.getForRender;
    nodes.getForRender = (object) => {
      const t = performance.now(), state = build.call(nodes, object);
      this.#spent += performance.now() - t;
      return state;
    };

    const quick = QuickDraw.of(renderer as unknown as DrawInsides);
    // Tools switch it off there to compare.
    Object.assign(renderer, { quickDraw: quick });
    type Of<N extends 'draw' | 'drawn'> = Parameters<QuickDraw[N]>;
    const gated: Draw = (object, material, scene, camera, lights, group, clipping, pass) => {
      const part = this.rehearsed.size ? this.rehearsed.get(object as object) : undefined;
      if (!part && quick?.draw(object as Of<'draw'>[0], material as Of<'draw'>[1], camera, lights, group, pass)) return;
      // The look-up costs time, so it is made only in frames that have already built something. The passes that make the picture come after the scene and
      // would wait for the last house of the city; until then the canvas is black.
      if (this.#open && this.#spent >= this.#budget && !(object as { isQuadMesh?: boolean }).isQuadMesh) {
        const o = objects.get(object, material, scene, camera, lights, inside._currentRenderContext, clipping, pass);
        if (nodes.get(o).nodeBuilderState === undefined && !nodes.nodeBuilderCache!.has(nodes.getForRenderCacheKey!(o))) {
          if (!part) this.#skipped++;
          return;
        }
      }
      if (part) {
        const { backend } = inside, real = backend.draw;
        backend.draw = nothing;
        try {
          draw.call(renderer, object, material, scene, camera, lights, group, clipping, pass);
        } finally {
          backend.draw = real;
        }
        if ((scene as Scene).overrideMaterial) part.shadow = false;
        else part.picture = false;
        return;
      }
      draw.call(renderer, object, material, scene, camera, lights, group, clipping, pass);
      quick?.drawn(object as Of<'drawn'>[0], material as Of<'drawn'>[1], lights, pass);
    };
    inside._renderObjectDirect = inside._handleObjectFunction = gated;
  }

  /** Pipelines the card works on right now. */
  get pending(): number {
    return this.#pending;
  }

  /** Things that are missing in the picture because their shader is not there yet. */
  get compiling(): number {
    return this.#pending + this.#left;
  }

  /** The picture had to wait for new shaders. */
  get built(): boolean {
    return this.#spent > 1;
  }

  open(paused = false): void {
    this.#open = true;
    this.#budget = this.covered() ? COVERED : paused ? PAUSED : PLAYING;
    this.#spent = this.#skipped = 0;
  }

  close(): void {
    this.#open = false;
    this.#left = this.#skipped;
  }
}
