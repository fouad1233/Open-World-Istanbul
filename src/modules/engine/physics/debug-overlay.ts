import RAPIER from '@dimforge/rapier3d-compat';
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, LineBasicNodeMaterial, LineSegments, type Camera, type Scene } from 'three/webgpu';
import type { PhysicsLayer } from '@contracts';
import { LAYERS } from './layers.ts';

const COLORS: Record<PhysicsLayer | 'asleep', string> = {
  terrain: '#6fcf4a', static: '#28b8ff', tunnel: '#b06cff', vehicle: '#ff8a1f', character: '#ff3d9a', prop: '#ffe14a', sensor: '#ffffff', asleep: '#8a8f98',
};
/** Metres around the camera in which fixed shapes are drawn; a whole tile would be a million lines. */
const RADIUS = 70;
const REBUILD_DISTANCE = 12;
const REBUILD_SECONDS = 1;

/** Growing line buffer. Drawn twice: bright where it is visible, faint through walls. */
class Lines {
  readonly group = new Group();
  readonly #geometry = new BufferGeometry();
  #positions = new Float32Array(0);
  #colors = new Float32Array(0);
  #count = 0;

  constructor() {
    for (const [opacity, depthTest] of [[0.14, false], [0.95, true]] as const) {
      const material = new LineBasicNodeMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity, depthTest, toneMapped: false, fog: false });
      const lines = new LineSegments(this.#geometry, material);
      lines.frustumCulled = false;
      lines.renderOrder = 1000;
      this.group.add(lines);
    }
    this.#grow(4096);
  }

  #grow(vertices: number): void {
    const positions = new Float32Array(vertices * 3), colors = new Float32Array(vertices * 3);
    positions.set(this.#positions);
    colors.set(this.#colors);
    [this.#positions, this.#colors] = [positions, colors];
    // A resized attribute needs a new GPU buffer.
    this.#geometry.dispose();
    this.#geometry.setAttribute('position', new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage));
    this.#geometry.setAttribute('color', new BufferAttribute(colors, 3).setUsage(DynamicDrawUsage));
  }

  begin(): void {
    this.#count = 0;
  }

  /** Vertex pairs in world space; `near` drops lines that start and end outside the circle. */
  add(vertices: Float32Array, color: Color, origin: { x: number; y: number; z: number }, near?: number): void {
    if ((this.#count + vertices.length / 3) * 3 > this.#positions.length) this.#grow(this.#count + vertices.length / 3 + 4096);
    const r2 = (near ?? Infinity) ** 2;
    let k = this.#count * 3;
    for (let i = 0; i < vertices.length; i += 6) {
      const ax = vertices[i]! - origin.x, az = vertices[i + 2]! - origin.z, bx = vertices[i + 3]! - origin.x, bz = vertices[i + 5]! - origin.z;
      if (ax * ax + az * az > r2 && bx * bx + bz * bz > r2) continue;
      for (let e = 0; e < 6; e++) this.#colors[k + e] = e % 3 === 0 ? color.r : e % 3 === 1 ? color.g : color.b;
      this.#positions[k++] = ax;
      this.#positions[k++] = vertices[i + 1]! - origin.y;
      this.#positions[k++] = az;
      this.#positions[k++] = bx;
      this.#positions[k++] = vertices[i + 4]! - origin.y;
      this.#positions[k++] = bz;
    }
    this.#count = k / 3;
  }

  end(origin: { x: number; y: number; z: number }): void {
    this.group.position.copy(origin);
    this.#geometry.setDrawRange(0, this.#count);
    this.#geometry.getAttribute('position').needsUpdate = true;
    this.#geometry.getAttribute('color').needsUpdate = true;
    this.group.visible = this.#count > 0;
  }

  get count(): number {
    return this.#count / 2;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.#geometry.dispose();
    for (const child of this.group.children) ((child as LineSegments).material as LineBasicNodeMaterial).dispose();
  }
}

/** Wireframe of all colliders near the camera, coloured by layer. Costs nothing while it is off. */
export class DebugOverlay {
  readonly #scene: Scene;
  readonly #camera: Camera;
  readonly #world: RAPIER.World;
  readonly #layerOf: (c: RAPIER.Collider) => PhysicsLayer;
  readonly #colors = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, new Color(v)])) as Record<keyof typeof COLORS, Color>;
  /** Fixed shapes are rebuilt when some came or went and once a second, moving ones every frame. */
  #fixed: Lines | null = null;
  #moving: Lines | null = null;
  #built = { at: 0, colliders: -1 };

  constructor(scene: Scene, camera: Camera, world: RAPIER.World, layerOf: (c: RAPIER.Collider) => PhysicsLayer) {
    this.#scene = scene;
    this.#camera = camera;
    this.#world = world;
    this.#layerOf = layerOf;
  }

  get enabled(): boolean {
    return this.#fixed !== null;
  }

  set enabled(on: boolean) {
    if (on === this.enabled) return;
    if (on) {
      this.#fixed = new Lines();
      this.#moving = new Lines();
      this.#scene.add(this.#fixed.group, this.#moving.group);
      this.#built.colliders = -1;
    } else {
      this.#fixed?.dispose();
      this.#moving?.dispose();
      this.#fixed = this.#moving = null;
    }
  }

  get lines(): number {
    return (this.#fixed?.count ?? 0) + (this.#moving?.count ?? 0);
  }

  update(): void {
    if (!this.#fixed || !this.#moving) return;
    const { x, y, z } = this.#camera.position, eye = { x: Math.round(x), y: Math.round(y), z: Math.round(z) };
    const { EXCLUDE_FIXED, ONLY_FIXED } = RAPIER.QueryFilterFlags;
    this.#draw(this.#moving, EXCLUDE_FIXED, eye);
    const at = this.#fixed.group.position, now = performance.now() / 1000, colliders = this.#world.colliders.len();
    const moved = Math.hypot(at.x - x, at.z - z) > REBUILD_DISTANCE;
    if (!moved && colliders === this.#built.colliders && now - this.#built.at < REBUILD_SECONDS) return;
    this.#built = { at: now, colliders };
    this.#draw(this.#fixed, ONLY_FIXED, eye, RADIUS);
  }

  #draw(lines: Lines, flags: RAPIER.QueryFilterFlags, eye: { x: number; y: number; z: number }, near?: number): void {
    // Group first, then one call per colour: Rapier's own colours say nothing about our layers.
    const groups = new Map<keyof typeof COLORS, Set<number>>();
    const box = { x: near ?? 400, y: 1000, z: near ?? 400 };
    this.#world.collidersWithAabbIntersectingAabb(eye, box, (c) => {
      const body = c.parent();
      if ((!body || body.isFixed()) !== (near !== undefined)) return true;
      const key = body?.isDynamic() && body.isSleeping() ? 'asleep' : this.#layerOf(c);
      let set = groups.get(key);
      if (!set) groups.set(key, (set = new Set()));
      set.add(c.handle);
      return true;
    });
    lines.begin();
    for (const key of [...LAYERS, 'asleep' as const]) {
      const set = groups.get(key);
      if (set) lines.add(this.#world.debugRender(flags, (c) => set.has(c.handle)).vertices, this.#colors[key], eye, near);
    }
    lines.end(eye);
  }

  dispose(): void {
    this.enabled = false;
  }
}
