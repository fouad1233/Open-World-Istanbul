/** Everybody on the screen in one draw call, and once more in every shadow map. */
import { BufferAttribute, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type PerspectiveCamera } from 'three/webgpu';
import { crowdMaterial } from './crowd-material.ts';
import { layout, PIECE } from './format.ts';
import type { HeroFigure } from './hero-figure.ts';
import type { Person } from './person.ts';
import type { Room, Tables } from './tables.ts';
import { ViewCone } from './view-cone.ts';

/** Metres at which bodies change: 6500 -> 1500 -> 300 triangles, the end, and the last shadow with 1500. */
export const REACH = { near: 10, middle: 36, end: 260, shadow: 12, shadowEnd: 75 };

/** A list of pieces to draw: three numbers each. */
class Pieces {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  readonly #list: InstancedBufferAttribute;
  readonly #data: Float32Array;
  readonly #most: number;
  count = 0;
  triangles = 0;

  constructor(name: string, most: number, tables: Tables, shadow: boolean) {
    const g = new InstancedBufferGeometry(), list = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    // The renderer needs these two to build its layout; the shader never reads them.
    g.setAttribute('position', new BufferAttribute(new Float32Array(PIECE * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(PIECE * 3), 3));
    list.setUsage(DynamicDrawUsage);
    g.setAttribute('piece', list);
    g.instanceCount = 0;
    this.#list = list;
    this.#data = list.array as Float32Array;
    this.#most = most;
    this.mesh = new Mesh(g, crowdMaterial(tables, shadow));
    this.mesh.name = name;
    // Culled person by person in `draw`.
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = !shadow;
    this.mesh.visible = false;
  }

  begin(): void {
    this.count = this.triangles = 0;
  }

  add(room: Room, triangles: number, line: number, share: number): void {
    const n = Math.min(room.pieces, this.#most - this.count), d = this.#data;
    for (let i = 0, o = this.count * 3; i < n; i++) {
      d[o++] = room.piece + i;
      d[o++] = line;
      d[o++] = share;
    }
    this.count += n;
    this.triangles += triangles;
  }

  end(): void {
    const { geometry } = this.mesh;
    geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.#list.clearUpdateRanges();
    this.#list.addUpdateRange(0, this.count * 3);
    this.#list.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as { dispose(): void }).dispose();
  }
}

export class Picture {
  readonly root = new Group();
  /** People on the screen, and near enough for a shadow. */
  seen = 0;
  shaded = 0;
  readonly #tables: Tables;
  readonly #bodies: Pieces;
  readonly #shadows: Pieces;
  readonly #cone = new ViewCone();

  readonly #hero: HeroFigure;

  constructor(tables: Tables, most: number, hero: HeroFigure) {
    this.#tables = tables;
    this.#hero = hero;
    this.root.name = 'characters';
    this.#bodies = new Pieces('people', most, tables, false);
    this.#shadows = new Pieces('people-shadow', most, tables, true);
    this.root.add(this.#bodies.mesh, this.#shadows.mesh, hero.root);
  }

  get triangles(): number {
    return this.#bodies.triangles;
  }

  get shadowTriangles(): number {
    return this.#shadows.triangles;
  }

  /** `shadows` = metres up to which the sun draws shadows. */
  draw(people: Iterable<Person>, camera: PerspectiveCamera, dt: number, shadows: number): void {
    const cone = this.#cone, d = this.#tables.peopleData, bodies = this.#bodies, shade = this.#shadows, most = layout.people.height;
    cone.set(camera);
    const e = camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14], ax = Math.round(x / 256) * 256, az = Math.round(z / 256) * 256, dark = Math.min(shadows, REACH.shadowEnd);
    this.root.position.set(ax, 0, az);
    bodies.begin();
    shade.begin();
    this.#hero.begin();
    this.seen = this.shaded = 0;
    let line = 0;
    for (const p of people) {
      const at = p.position, away = Math.hypot(at.x - x, at.y + 0.9 - y, at.z - z), far = away * cone.zoom;
      p.distance = far;
      if (!p.visible || far > REACH.end || line >= most || !p.view(dt, REACH.near, REACH.middle)) continue;
      const seen = cone.sees(at.x, at.y + 0.9, at.z, 1.15), room = p.shape!.room!, casts = away < dark;
      if (!seen && !casts) continue;
      const o = line * 12, { live, crowd } = p;
      d[o] = at.x - ax;
      d[o + 1] = at.y + p.lift;
      d[o + 2] = at.z - az;
      d[o + 3] = p.scale;
      d[o + 4] = Math.sin(p.yaw);
      d[o + 5] = Math.cos(p.yaw);
      d[o + 6] = p.row;
      d[o + 8] = live ? -1 - live.line : crowd.rowA;
      d[o + 9] = crowd.rowB;
      d[o + 10] = crowd.share;
      if (seen) {
        this.seen++;
        const old = p.old?.room;
        // 1 = all of it; both halves of the pattern together cover every pixel once.
        const share = old ? p.blend : p.appear < 1 ? p.appear : 1.5;
        // The player close by has a fine body of their own; the shadow stays the common one.
        if (!(p.hero && live && far < REACH.near && this.#hero.show(p, live, at.x - ax, at.y + p.lift, at.z - az))) bodies.add(room, p.shape!.triangles, line, share);
        if (old) bodies.add(old, p.old!.triangles, line, -Math.max(p.blend, 1e-3));
        for (const i of [0, 1] as const) {
          const thing = p.things[i]?.far;
          if (thing && !p.models[i] && far < 90) bodies.add(thing[i], 0, line, share);
        }
      }
      if (casts && p.appear > 0.5) {
        const s = p.shadow(away < REACH.shadow ? 1 : 2)?.room;
        if (s) {
          this.shaded++;
          shade.add(s, p.shadow(away < REACH.shadow ? 1 : 2)!.triangles, line, 1);
        }
      }
      line++;
    }
    bodies.end();
    shade.end();
    this.#tables.people.needsUpdate = line > 0;
    this.#tables.live.needsUpdate = line > 0;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.#hero.dispose();
    this.#bodies.dispose();
    this.#shadows.dispose();
  }
}
