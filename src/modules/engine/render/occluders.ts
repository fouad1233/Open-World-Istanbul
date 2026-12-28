import { Mesh, NodeMaterial, type InstancedBufferGeometry, type Material, type Node, type Object3D } from 'three/webgpu';
import { vec4 } from 'three/tsl';

/** People stand in front of everything; paving and the ground under it lie behind everything but the sky, which comes at 1000. */
const TURNS: ReadonlyArray<readonly [RegExp, number]> = [[/^(people|hero)$/, -10], [/^streets ground$/, 500], [/^terrain-/, 800]];
/** House walls: few triangles, and most of the city stands behind them. */
const WALLS = /^walls$/;
/** Pictures between two searches for new tiles while nothing seems to have arrived. */
const EVERY = 60;

/** Turn of a thing in the picture, 0 = as three.js sorts it. */
export const turnOf = (name: string): number => TURNS.find(([names]) => names.test(name))?.[1] ?? 0;

/**
 * Keeps the card from painting what is covered a moment later. Near things come first, the ground last. And it
 * draws the walls of the houses first, depth only. A tile is one mesh, so sorting by distance cannot keep the card from painting a
 * street and then covering it with a house; with the depth of the walls in place everything behind them costs nothing.
 * Two triangles per piece of wall and one draw call per tile. Cards of Apple find hidden surfaces themselves and go without.
 */
export class Occluders {
  readonly #scene: Object3D;
  readonly #materials = new Map<Material, NodeMaterial>();
  readonly #seen = new WeakSet<Object3D>();
  #wait = 0;
  #known = -1;

  constructor(scene: Object3D) {
    this.#scene = scene;
  }

  /** `geometries` = how many the card knows; another number means that a tile has come or gone. */
  update(geometries: number): void {
    if (this.#wait-- > 0 && geometries === this.#known) return;
    this.#known = geometries;
    this.#wait = EVERY;
    const found: Mesh[] = [];
    this.#scene.traverseVisible((o) => {
      if (this.#seen.has(o)) return;
      this.#seen.add(o);
      if (WALLS.test(o.name) && (o as Mesh).isMesh) found.push(o as Mesh);
      const turn = turnOf(o.name);
      // The number of a group would put all of it before or after the rest of the city.
      if (turn) o.traverse((part) => void ((part as Mesh).isMesh && (part.renderOrder ||= turn)));
    });
    for (const wall of found) this.#double(wall);
  }

  #double(wall: Mesh): void {
    if (Array.isArray(wall.material)) return;
    const twin = new Mesh(wall.geometry as InstancedBufferGeometry, this.#material(wall.material));
    twin.name = 'occluder';
    twin.renderOrder = -1000;
    // The child of the wall leaves together with its tile and stands exactly where the wall stands.
    twin.matrixAutoUpdate = twin.matrixWorldAutoUpdate = false;
    twin.matrixWorld = wall.matrixWorld;
    twin.raycast = () => {};
    wall.add(twin);
  }

  #material(of: Material): NodeMaterial {
    let m = this.#materials.get(of);
    if (!m) {
      m = new NodeMaterial();
      m.name = 'render / occluder';
      m.positionNode = (of as NodeMaterial).positionNode;
      m.fragmentNode = vec4(0) as unknown as Node;
      m.side = of.side;
      m.lights = m.fog = m.colorWrite = false;
      // A hair behind the wall: two shaders may round the same corner differently.
      m.polygonOffset = true;
      m.polygonOffsetFactor = 1;
      m.polygonOffsetUnits = 4;
      this.#materials.set(of, m);
    }
    return m;
  }

  dispose(): void {
    for (const m of this.#materials.values()) m.dispose();
  }
}
