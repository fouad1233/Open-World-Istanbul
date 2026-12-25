import { Group, Mesh, Quaternion, Vector3, type Scene } from 'three/webgpu';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { AudioService, ColliderShape, PhysicsService, Unsubscribe, VehicleService, VfxHandle, VfxService } from '@contracts';
import { classMaterial, signGeometry } from '@kit/render/index.ts';
import { filled, type NameSigns } from './name-signs.ts';
import type { LiveTile, PropField } from './prop-field.ts';

/** Colliders exist this near to the player, and until he is that far away. */
const ADD = 34, DROP = 52;
/** Knocked over things come back when the player is this far away. */
const FORGET = 120;
const MOST_LOOSE = 40;

interface Solid { tile: LiveTile; prop: number; x: number; y: number; z: number; r: number; height: number; breaksAt: number; mass: number; off: Unsubscribe }

interface Loose {
  tile: LiveTile;
  prop: number;
  group: Group;
  body: RAPIER.RigidBody | null;
  /** A post turns about its foot instead of flying. */
  bend: { axis: Vector3; angle: number; speed: number; most: number } | null;
  water: VfxHandle | null;
  age: number;
}

export interface KnockServices {
  physics: PhysicsService;
  scene: Scene;
  vehicles(): VehicleService | undefined;
  vfx(): VfxService | undefined;
  audio(): AudioService | undefined;
}

/**
 * Makes props solid around the player and lets fast cars run them over. A car that touches a fixed collider has already lost
 * its speed, so props in its way are set free a moment before the contact.
 */
export class KnockOver {
  onLoose: (tile: LiveTile, prop: number, loose: boolean) => void = () => {};
  /** A prop became solid: the player is near. */
  onNear: (tile: LiveTile, prop: number) => void = () => {};
  readonly #field: PropField;
  readonly #signs: NameSigns;
  readonly #s: KnockServices;
  readonly #solid = new Map<LiveTile, Map<number, Solid>>();
  readonly #loose: Loose[] = [];
  readonly #eye = new Vector3();
  readonly #turn = new Quaternion();
  #wait = 0;

  constructor(field: PropField, signs: NameSigns, services: KnockServices) {
    this.#field = field;
    this.#signs = signs;
    this.#s = services;
  }

  get counts(): string {
    let n = 0;
    for (const m of this.#solid.values()) n += m.size;
    return `${n} solid, ${this.#loose.length} loose`;
  }

  remove(tile: LiveTile): void {
    for (const s of this.#solid.get(tile)?.values() ?? []) s.off();
    this.#solid.delete(tile);
    for (const l of this.#loose.filter((x) => x.tile === tile)) this.#restore(l);
  }

  update(dt: number, eye: Vector3): void {
    this.#eye.copy(eye);
    if ((this.#wait -= dt) <= 0) {
      this.#wait = 0.12;
      this.#surround(eye);
    }
    for (let i = this.#loose.length - 1; i >= 0; i--) this.#move(this.#loose[i]!, dt);
  }

  #surround(eye: Vector3): void {
    let added = 0;
    for (const own of this.#solid.values()) for (const [i, s] of own) if (Math.hypot(s.x - eye.x, s.z - eye.z) > DROP) {
      s.off();
      own.delete(i);
    }
    for (const tile of this.#field.tiles.values()) {
      const { cells, place } = tile.props;
      const [i0, i1, j0, j1] = [Math.floor((eye.x - ADD - tile.x) / 64), Math.floor((eye.x + ADD - tile.x) / 64), Math.floor((eye.z - ADD - tile.z) / 64), Math.floor((eye.z + ADD - tile.z) / 64)];
      for (let j = Math.max(0, j0); j <= Math.min(7, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(7, i1); i++) for (let p = cells[j * 8 + i]!; p < cells[j * 8 + i + 1]! && added < 24; p++) {
        const x = place[p * 5]!, z = place[p * 5 + 2]!;
        if (tile.hidden[p] || Math.hypot(x - eye.x, z - eye.z) > ADD || this.#solid.get(tile)?.has(p)) continue;
        this.#harden(tile, p);
        added++;
      }
    }
  }

  #harden(tile: LiveTile, prop: number): void {
    const shape = this.#field.pool(tile, prop)?.shape;
    if (!shape) return;
    const o = prop * 5, { place } = tile.props, [x, y, z, yaw, scale] = [place[o]!, place[o + 1]!, place[o + 2]!, place[o + 3]!, place[o + 4]!], shapes = scaled(shape.colliders, scale);
    const r = Math.max(0.12, ...shapes.map((c) => (c.shape === 'box' ? Math.hypot(c.halfExtents[0], c.halfExtents[2]) * 0.8 : c.shape === 'cylinder' ? c.radius : 0)));
    let own = this.#solid.get(tile);
    if (!own) this.#solid.set(tile, (own = new Map()));
    own.set(prop, { tile, prop, x, y, z, r, height: shape.max[1], breaksAt: shape.breaksAt, mass: shape.mass, off: shapes.length ? this.#s.physics.addStatic(shapes, { position: [x, y, z], yaw }) : () => {} });
    this.onNear(tile, prop);
  }

  /** Before the physics step: looks into the path of every fast vehicle. */
  fixedUpdate(dt: number): void {
    for (const v of this.#s.vehicles()?.all ?? []) {
      const { x: vx, y: vy, z: vz } = v.velocity, speed = Math.hypot(vx, vz), at = v.position;
      if (speed < 2 || Math.hypot(at.x - this.#eye.x, at.z - this.#eye.z) > DROP + 20) continue;
      const { length, width } = v.def.dimensions, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), ahead = speed * dt * 2.5 + 0.15, along = Math.sign(vx * fx + vz * fz) || 1;
      for (const own of this.#solid.values()) for (const s of own.values()) {
        if (s.breaksAt > speed) continue;
        const rx = s.x - at.x, rz = s.z - at.z, front = (rx * fx + rz * fz) * along, side = Math.abs(rx * fz - rz * fx);
        if (front < -length / 2 || front > length / 2 + ahead + s.r || side > width / 2 + s.r || at.y > s.y + s.height + 0.5 || at.y < s.y - 2) continue;
        this.#free(s, vx, vy, vz);
        const lost = Math.min(0.5, (s.mass * 0.7) / Math.max(200, v.body.mass()));
        v.body.applyImpulse({ x: -vx * lost * v.body.mass(), y: 0, z: -vz * lost * v.body.mass() }, true);
      }
    }
  }

  /** An explosion throws everything away from its middle. */
  blast(x: number, y: number, z: number, radius: number): void {
    for (const own of this.#solid.values()) for (const s of [...own.values()]) {
      const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz, s.y - y);
      if (d > radius || s.breaksAt === Infinity) continue;
      const v = 14 * (1 - d / radius) + 3;
      this.#free(s, (dx / (d || 1)) * v, 4, (dz / (d || 1)) * v);
    }
  }

  #free(s: Solid, vx: number, vy: number, vz: number): void {
    const { tile, prop, x, y, z, mass } = s, pool = this.#field.pool(tile, prop);
    s.off();
    this.#solid.get(tile)?.delete(prop);
    if (!pool) return;
    if (this.#loose.length >= MOST_LOOSE) this.#restore(this.#loose[0]!);
    const { shape } = pool, o = prop * 5, { place } = tile.props, yaw = place[o + 3]!, scale = place[o + 4]!, speed = Math.hypot(vx, vz) || 1, group = new Group();
    for (const { cls, geometry } of pool.parts(0)) {
      const mesh = new Mesh(geometry, classMaterial(cls));
      mesh.castShadow = cls !== 'glass';
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    const signs = signGeometry([...filled(shape.signs, undefined), ...filled(shape.signs, this.#signs.lines(tile, prop) ?? [])]);
    if (signs) {
      const mesh = new Mesh(signs, classMaterial('sign'));
      mesh.userData.own = true;
      group.add(mesh);
    }
    group.position.set(x, y, z);
    group.rotation.y = yaw;
    group.scale.setScalar(scale);
    this.#s.scene.add(group);

    const post = s.height > 2.2 && s.r < 0.3;
    let body: RAPIER.RigidBody | null = null;
    if (!post) {
      const { physics } = this.#s, { rapier } = physics, k = 0.75, spin = Math.min(9, speed * 0.6) / Math.max(1, s.height);
      const desc = rapier.RigidBodyDesc.dynamic().setTranslation(x, y + 0.06, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
        .setLinvel(vx * k, Math.max(0, vy) + 1.2 + speed * 0.13, vz * k).setAngvel({ x: (vz / speed) * spin, y: spin * 0.3, z: (-vx / speed) * spin }).setAdditionalMass(mass);
      body = physics.createBody(desc, scaled(shape.colliders, scale), { layer: 'prop', friction: 0.6, restitution: 0.15 });
    }
    const bend = post ? { axis: new Vector3(vz / speed, 0, -vx / speed), angle: 0, speed: speed / (s.height * 0.4), most: Math.min(1.42, 0.35 + speed / 22) } : null;
    const hydrant = shape.kind.startsWith('fire-hydrant');
    this.#loose.push({ tile, prop, group, body, bend, age: 0, water: hydrant ? this.#s.vfx()?.ambient?.('fountain', { x, y, z }, { scale: 2.6 }) ?? null : null });
    tile.hidden[prop] = 1;
    this.#field.touch();
    this.#signs.redraw(tile, prop);
    this.onLoose(tile, prop, true);

    const metal = /lamp|light|sign|bollard|bin|container|arm|walk|name|stop|hydrant|bench|cabinet/.test(shape.kind), at = { x, y: y + Math.min(0.8, s.height * 0.5), z };
    this.#s.vfx()?.burst(metal && speed > 8 ? 'sparks' : 'debris', at, { direction: { x: vx / speed, y: 0.5, z: vz / speed }, scale: Math.min(1.4, 0.4 + mass / 120) });
    this.#s.audio()?.play(mass > 60 ? 'crash.medium' : metal ? 'impact.metal' : 'impact.wood', { position: at, volume: Math.min(1, 0.3 + speed / 25) });
  }

  #move(l: Loose, dt: number): void {
    const { group, body, bend } = l, home = l.prop * 5, { place } = l.tile.props;
    l.age += dt;
    if (l.water && l.age > 40) {
      l.water.stop();
      l.water = null;
    }
    if (body) {
      const p = body.translation(), q = body.rotation();
      group.position.set(p.x, p.y, p.z);
      group.quaternion.set(q.x, q.y, q.z, q.w);
    } else if (bend && (Math.abs(bend.speed) > 0.02 || bend.angle > bend.most)) {
      bend.angle += bend.speed * dt;
      bend.speed *= Math.exp(-1.6 * dt);
      if (bend.angle > bend.most) {
        bend.angle = bend.most;
        bend.speed *= -0.22;
      }
      group.quaternion.setFromAxisAngle(bend.axis, Math.max(0, bend.angle)).multiply(this.#turn.setFromAxisAngle(UP, place[home + 3]!));
    }
    const eye = this.#eye;
    if (Math.hypot(place[home]! - eye.x, place[home + 2]! - eye.z) > FORGET && Math.hypot(group.position.x - eye.x, group.position.z - eye.z) > FORGET) this.#restore(l);
  }

  #restore(l: Loose): void {
    this.#loose.splice(this.#loose.indexOf(l), 1);
    l.water?.stop();
    if (l.body) this.#s.physics.removeBody(l.body);
    for (const m of l.group.children) if (m.userData.own) (m as Mesh).geometry.dispose();
    l.group.removeFromParent();
    l.tile.hidden[l.prop] = 0;
    this.#field.touch();
    this.#signs.redraw(l.tile, l.prop);
    this.onLoose(l.tile, l.prop, false);
  }

  dispose(): void {
    for (const l of [...this.#loose]) this.#restore(l);
    for (const own of this.#solid.values()) for (const s of own.values()) s.off();
    this.#solid.clear();
  }
}

const UP = new Vector3(0, 1, 0);

function scaled(shapes: readonly ColliderShape[], k: number): ColliderShape[] {
  if (k === 1) return [...shapes];
  return shapes.map((c): ColliderShape => {
    if (c.shape === 'box') return { ...c, center: c.center.map((v) => v * k) as [number, number, number], halfExtents: c.halfExtents.map((v) => v * k) as [number, number, number] };
    if (c.shape === 'cylinder') return { ...c, center: c.center.map((v) => v * k) as [number, number, number], radius: c.radius * k, halfHeight: c.halfHeight * k };
    return c;
  });
}
