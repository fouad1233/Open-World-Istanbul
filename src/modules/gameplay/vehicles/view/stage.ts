import { Color, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { GameContext, Lod, PhysicsService, Point3, RenderService } from '@contracts';
import type { VehicleActor } from '../actor.ts';
import type { Dent } from '../crashes.ts';
import { LAMP_COUNT, shine } from '../lamps.ts';
import { glassOf, type Pane } from '../model-parts.ts';
import { VehicleModels } from '../models.ts';
import { turn, unturn } from '../quat.ts';
import { Beams } from './beams.ts';
import { Debris } from './debris.ts';
import { FarBatch } from './far.ts';
import { Fumes } from './fumes.ts';
import { lampState, type LampState } from './lamp-material.ts';
import { NearView } from './near.ts';
import { ContactShade } from '@kit/vehicle/contact.ts';

/** Metres up to which a car of 4.5 m is drawn with all details, in simple form, and as a silhouette. Longer vehicles reach further. */
const DETAILED = 25, SIMPLE = 190, SILHOUETTE = 1400;
/** Metres up to which paint has a clear coat of its own. */
const LACQUER = 15;
/** A level is only left when the distance is this much beyond its border. */
const STICKY = 1.12;
/** Metres up to which lamps are registered as lights, and up to which smoke rises. */
const LAMPS = 650, SMOKE = 260;
const SOOT = new Color('#0c0b0a');
/** Vertical field of view (as a tangent of half of it) the distances are meant for. */
const NORMAL_VIEW = Math.tan((55 / 2) * (Math.PI / 180));

type Level = Lod | 3;

interface Prop {
  view: NearView | null;
  fumes: Fumes;
  beams: Beams | null;
  level: Level;
  power: Float32Array;
  lamps: LampState;
  color: Color;
  colorOf: string;
  /** Velocity of the last frame, for swinging doors. */
  before: Point3;
  size: number;
  moved: boolean;
  /** Close enough for the clear coat. */
  fine: boolean;
  /** Names of the simpler forms. */
  keys: string[];
}
/** Dark strips under vehicles: how many, and metres up to which they are drawn. */
const SHADES = 160, SHADED = 200;

/** Everything one sees of the vehicles: which level of detail, lamps, fumes, dents, loose parts. */
export class Stage {
  /** Copies per level in this frame. */
  readonly counts: [number, number, number, number] = [0, 0, 0, 0];
  readonly #ctx: GameContext;
  readonly #render: RenderService;
  readonly #models: VehicleModels;
  readonly #props = new Map<VehicleActor, Prop>();
  readonly #batches = new Map<string, FarBatch>();
  /** Levels that are being built, so that they are asked for once. */
  readonly #asked = new Set<string>();
  readonly #debris: Debris;
  readonly #contact: ContactShade;
  readonly #m = new Matrix4();
  readonly #q = new Quaternion();
  readonly #p = new Vector3();
  readonly #one = new Vector3(1, 1, 1);
  readonly #a: Point3 = { x: 0, y: 0, z: 0 };
  #night = 0;

  constructor(ctx: GameContext, render: RenderService, physics: PhysicsService, models: VehicleModels) {
    this.#ctx = ctx;
    this.#render = render;
    this.#models = models;
    this.#debris = new Debris(render.scene, physics);
    this.#contact = new ContactShade(render.scene, SHADES, SHADED);
  }

  add(v: VehicleActor): void {
    const model = this.#models.peek(v.def, 0, v.livery);
    v.model.root.visible = true;
    this.#props.set(v, {
      view: model ? new NearView(v, model) : null, fumes: new Fumes(v), beams: null, level: 3, power: new Float32Array(LAMP_COUNT), lamps: lampState(), color: new Color(), colorOf: '',
      before: { x: 0, y: 0, z: 0 }, size: Math.max(0.75, v.def.dimensions.length / 4.5) ** 0.7, moved: true, fine: false, keys: [],
    });
  }

  remove(v: VehicleActor): void {
    const p = this.#props.get(v);
    if (!p) return;
    this.#props.delete(v);
    p.view?.dispose();
    p.fumes.dispose();
    p.beams?.dispose();
    v.model.root.removeFromParent();
  }

  /** The lamps go along as soon as a vehicle has its place for the picture: `lights` looks at them before `update` below, which would be one picture late. */
  carry(v: VehicleActor): void {
    const p = this.#props.get(v);
    p?.beams?.update(v.position, v.turn, p.power, v.lights === 'high', this.#night, true);
  }

  /** Once per frame, after everything has moved. */
  update(dt: number, all: Iterable<VehicleActor>): void {
    const { camera, quality } = this.#render, { services, time } = this.#ctx, eye = camera.position, vfx = services.tryGet('vfx'), lights = services.tryGet('lights'), night = (this.#night = services.tryGet('environment')?.night ?? 0);
    // A telephoto lens sees details from further away.
    const zoom = Math.max(1, NORMAL_VIEW / Math.tan((camera.fov / 2) * (Math.PI / 180))), end = Math.min(SILHOUETTE, quality.farRadius);
    let turn = 0;
    this.counts.fill(0);
    for (const b of this.#batches.values()) b.begin();
    this.#contact.begin();
    for (const v of all) {
      const p = this.#props.get(v);
      if (!p) continue;
      const at = v.position, d = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z), seen = d / (p.size * zoom);
      const level = this.#level(v, p, seen, end);
      this.counts[level]++;
      const moved = this.#moved(v, p);

      // Lamps of far cars blink just as well 15 times a second.
      if (d < 40 || dt > 0.03 || !((time.frame + turn++) & 3)) shine(v, time.elapsed, v.salt, power(v, time.elapsed), p.power);
      if (d < LAMPS && lights) (p.beams ??= new Beams(lights, this.#models.peek(v.def, 0, v.livery)?.lamps ?? [])).update(at, v.turn, p.power, v.lights === 'high', night, moved && v.mode === 'parked');
      else if (p.beams) {
        p.beams.dispose();
        p.beams = null;
      }
      p.fumes.update(vfx, d < SMOKE);
      if (level < 3) {
        const q = v.turn, m = this.#m.compose(this.#p.set(at.x, at.y, at.z), this.#q.set(q.x, q.y, q.z, q.w), this.#one);
        // None under a car that has left the ground, a boat or an aircraft.
        if (d < SHADED && v.flood && !(v.wheels && !v.wheels.some(touches))) this.#contact.add(m, v.def.dimensions.width, v.def.dimensions.length);
        if (level === 0) this.#near(v, p, dt, moved, seen < LACQUER * (p.fine ? STICKY : 1));
        else this.#far(v, p, level as 1 | 2, m);
      }
      v.motion.rolled = 0;
    }
    for (const [key, b] of this.#batches) {
      if (b.end()) {
        if (!b.root.parent) this.#render.scene.add(b.root);
      } else if (this.#batches.size > 80) {
        b.dispose();
        this.#batches.delete(key);
      }
    }
    this.#contact.end();
    this.#debris.update(dt);
  }

  #level(v: VehicleActor, p: Prop, seen: number, end: number): Level {
    const past = (border: number, now: Level): boolean => seen > border * (p.level <= now ? STICKY : 1);
    let level: Level = !past(DETAILED, 0) ? 0 : !past(SIMPLE, 1) ? 1 : !past(end, 2) ? 2 : 3;
    // Until the simpler form is built the detailed one stands in; that is short.
    if ((level === 1 || level === 2) && level !== p.level && !this.#models.peek(v.def, level, v.livery)) {
      this.#ask(v, level);
      level = level === 2 && this.#models.peek(v.def, 1, v.livery) ? 1 : seen < SIMPLE * 1.5 ? 0 : 3;
    }
    if (level !== p.level) {
      if (level === 0) this.#render.scene.add(v.model.root);
      else if (p.level === 0) v.model.root.removeFromParent();
      p.level = level;
      p.moved = true;
    }
    return level;
  }

  #ask(v: VehicleActor, level: Lod): void {
    const key = VehicleModels.key(v.def.id, level, v.livery);
    if (this.#asked.has(key)) return;
    this.#asked.add(key);
    this.#models.get(v.def, level, v.livery).catch((error: unknown) => this.#ctx.log('vehicles').warn(`level ${level} of ${v.def.id}:`, error));
  }

  #moved(v: VehicleActor, p: Prop): boolean {
    const was = p.moved;
    p.moved = v.mode !== 'parked';
    return was || p.moved;
  }

  #near(v: VehicleActor, p: Prop, dt: number, moved: boolean, fine: boolean): void {
    const { root } = v.model, at = v.position, q = v.turn;
    if (moved) {
      root.position.set(at.x, at.y, at.z);
      root.quaternion.set(q.x, q.y, q.z, q.w);
    }
    if (!p.view) return;
    p.view.refine((p.fine = fine));
    copyLamps(p.power, p.view.lamps);
    const a = this.#a, u = v.velocity, b = p.before;
    if (v.mode === 'parked' || dt <= 0) a.x = a.y = a.z = 0;
    else unturn(q, (u.x - b.x) / dt, (u.y - b.y) / dt, (u.z - b.z) / dt, a);
    Object.assign(b, u);
    p.view.update(dt, a.x, -a.z);
  }

  #far(v: VehicleActor, p: Prop, level: 1 | 2, at: Matrix4): void {
    const key = (p.keys[level] ??= VehicleModels.key(v.def.id, level, v.livery));
    let batch = this.#batches.get(key);
    if (!batch) this.#batches.set(key, (batch = new FarBatch(key, this.#models.peek(v.def, level, v.livery)!, level === 1)));
    const paint = v.wreck >= 0 ? '' : v.colors[0];
    if (p.colorOf !== paint || !paint) {
      p.colorOf = paint;
      if (paint) p.color.set(paint);
      else p.color.copy(SOOT);
    }
    copyLamps(p.power, p.lamps);
    batch.add(at, p.color, p.lamps);
  }

  /* ---------------------------------------------------------------- damage */

  dent(v: VehicleActor, d: Dent): void {
    const p = this.#props.get(v), vfx = this.#ctx.services.tryGet('vfx');
    if (!p?.view) return;
    p.view.dent(d);
    const part = this.#partAt(v, d);
    if (d.force > 6 && part && v.doors.strike(part, d.force > 13)) this.#tear(v, p, part, d);
    if (d.force < 5) return;
    // The pane of the door that was hit; a hard blow takes the fixed panes of that side as well.
    const pane: Pane = Math.abs(d.way.z) > 0.5 ? (d.way.z > 0 ? 'glass.front' : 'glass.rear') : d.way.x > 0 ? 'glass.left' : 'glass.right';
    const door = part !== null && p.view.breakGlass(glassOf(part)), broken = (d.force > 9 && p.view.breakGlass(pane)) || door;
    if (broken) vfx?.burst('glass', this.#world(v, d.at.x, v.def.dimensions.height * 0.75, d.at.z), { scale: 1 });
    if (d.force > 8) vfx?.burst('debris', this.#world(v, d.at.x, d.at.y, d.at.z), { scale: Math.min(1.5, d.force / 14), color: v.colors[0] });
  }

  /** Hinged part under a blow: bonnet in front, boot behind, the door that was hit at the side. */
  #partAt(v: VehicleActor, d: Dent): string | null {
    const parts = [...v.doors.parts].filter((n) => !v.doors.isGone(n));
    if (d.way.z > 0) return parts.includes('bonnet') ? 'bonnet' : null;
    if (d.way.z < 0) return parts.includes('boot') ? 'boot' : null;
    let best: string | null = null, least = 1.2;
    for (const n of parts) {
      const at = n === 'bonnet' || n === 'boot' ? null : v.model.node(n)?.position;
      // Doors hang at their front edge, half a metre before their middle.
      const away = at && Math.sign(at.x) === Math.sign(d.at.x) ? Math.abs(at.z + 0.5 - d.at.z) : 9;
      if (away < least) [best, least] = [n, away];
    }
    return best;
  }

  #tear(v: VehicleActor, p: Prop, part: string, d: Dent): void {
    const model = this.#models.peek(v.def, 0, v.livery);
    if (!model || !p.view) return;
    const push = turn(v.turn, -d.way.x * 3, 3.5, -d.way.z * 2.5, { x: 0, y: 0, z: 0 });
    this.#debris.throw(v, model, part, push);
    p.view.hide(part);
  }

  breakGlass(v: VehicleActor, node: string | null): void {
    const p = this.#props.get(v), at = node ? v.model.node(node)?.position : undefined;
    if (!p?.view?.breakGlass(node ? glassOf(node) : 'glass.left') && !p?.view?.breakGlass('glass.left')) return;
    this.#ctx.services.tryGet('vfx')?.burst('glass', this.#world(v, at?.x ?? 0, v.def.dimensions.height * 0.72, (at?.z ?? 0) + 0.4), { scale: 0.7 });
  }

  /** The explosion: soot, no glass, doors and lids off. */
  burn(v: VehicleActor): void {
    const p = this.#props.get(v);
    v.model.setPaint('#0c0b0a', '#0c0b0a');
    if (!p?.view) return;
    const side = Math.sign(v.salt - 0.5) || 1, { length, width, height } = v.def.dimensions;
    for (const part of [...v.doors.parts]) {
      if (v.doors.isGone(part) || (part !== 'bonnet' && part !== 'boot' && !part.startsWith('door.f'))) continue;
      const at = v.model.node(part)?.position;
      const way = { x: part.startsWith('door') ? -Math.sign(at?.x ?? 1) * 1.6 : 0, y: 0, z: part === 'boot' ? -1 : part === 'bonnet' ? 0.6 : 0 };
      if (v.doors.strike(part, true)) this.#tear(v, p, part, { at: { x: 0, y: 0, z: 0 }, way, force: 20 });
    }
    // Blown out from inside.
    p.view.dent({ at: { x: side * width * 0.5, y: height * 0.5, z: -length * 0.2 }, way: { x: side, y: 0.4, z: 0 }, force: 14 });
    p.view.dent({ at: { x: 0, y: height, z: 0 }, way: { x: 0, y: -1, z: 0.2 }, force: 12 });
    p.view.char();
    p.moved = true;
  }

  mend(v: VehicleActor): void {
    const p = this.#props.get(v);
    p?.view?.mend();
    this.#debris.collect(v);
    v.model.setPaint(...v.colors);
    if (p) p.moved = true;
  }

  #world(v: VehicleActor, x: number, y: number, z: number): Point3 {
    const p = turn(v.turn, x, y, z, { x: 0, y: 0, z: 0 });
    return { x: p.x + v.position.x, y: p.y + v.position.y, z: p.z + v.position.z };
  }

  dispose(): void {
    for (const v of [...this.#props.keys()]) this.remove(v);
    for (const b of this.#batches.values()) b.dispose();
    this.#batches.clear();
    this.#debris.dispose();
    this.#contact.dispose();
  }
}

/** Share of the electric power that is left: none in a wreck, flickering in a drowning car. */
function power(v: VehicleActor, time: number): number {
  if (v.wreck >= 0) return 0;
  const f = v.flood?.filled ?? 0;
  return f < 0.3 ? 1 : f > 0.95 ? 0 : (Math.sin(time * 23) + Math.sin(time * 7.3) > f * 1.6 - 0.8 ? 1 - f * 0.6 : 0.05);
}

function copyLamps(from: Float32Array, [a, b]: LampState): void {
  a.set(from[0]!, from[1]!, from[2]!, from[3]!);
  b.set(from[4]!, from[5]!, from[6]!, 0);
}

const touches = (w: { grounded: boolean }): boolean => w.grounded;
