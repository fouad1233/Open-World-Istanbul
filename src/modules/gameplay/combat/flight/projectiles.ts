import type { EntityRef, GameContext, ModelInstance, Npc, PhysicsLayer, Point3, Vehicle, VfxHandle, WeaponDef } from '@contracts';
import type { ProjectileDef } from '@contracts/ext/combat.ts';
import { buildModel } from '@kit/model/index.ts';
import { bodyHit } from '../shots/bodies.ts';
import type { Harm } from '../shots/gunshot.ts';
import type { Fires } from './fires.ts';
import { SHAPES } from './shapes.ts';

const G = 9.81, SOLID: readonly PhysicsLayer[] = ['terrain', 'static', 'vehicle', 'prop', 'tunnel'];
const GRUMBLE = [
  { tr: 'Domatesin kilosu kaç lira, haberin var mı senin?', en: 'Do you know what a kilo of tomatoes costs?' },
  { tr: 'Gömlek yeniydi be!', en: 'That shirt was new!' },
  { tr: 'Bari ekmek de at, menemen yapalım.', en: 'Throw some bread as well and we will have breakfast.' },
];
const OUCH = [
  { tr: 'Annem misin sen?', en: 'Are you my mother?' },
  { tr: 'Öbür tekini de at bari, giyeyim.', en: 'Throw the other one too and I will wear them.' },
];

interface Flying { def: WeaponDef; how: ProjectileDef; p: Point3; v: Point3; age: number; spin: number; who: EntityRef; own: Vehicle | null; model: ModelInstance | null; smoke: VfxHandle | null; lies: boolean; bangs: number }
export type Explode = (at: Point3, radius: number, damage: number, who: EntityRef, weapon: string) => void;

/** Things on their way: rockets, bottles, firecrackers, tomatoes, a shoe. */
export class Projectiles {
  readonly #ctx: GameContext;
  readonly #harm: Harm;
  readonly #explode: Explode;
  readonly #fires: Fires;
  readonly #all: Flying[] = [];
  readonly #rng;

  constructor(ctx: GameContext, harm: Harm, explode: Explode, fires: Fires) {
    this.#ctx = ctx;
    this.#harm = harm;
    this.#explode = explode;
    this.#fires = fires;
    this.#rng = ctx.rng('combat/flight');
  }

  get count(): number {
    return this.#all.length;
  }

  launch(def: WeaponDef, who: EntityRef, from: Point3, d: Point3, own: Vehicle | null): void {
    const how = def.projectile;
    if (!how) return;
    const { services } = this.#ctx, shape = def.kind === 'launcher' ? 'rocket' : def.id, draw = SHAPES[shape], render = services.tryGet('render');
    const model = draw && render ? (services.tryGet('models')?.instantiate(`combat/${shape}`, () => buildModel(draw, { seed: shape })) ?? null) : null;
    if (model) render!.scene.add(model.root);
    // Thrown things leave the hand upwards.
    const lift = def.kind === 'thrown' ? 0.16 : 0, u = own?.velocity;
    this.#all.push({
      def, how, p: { ...from }, v: { x: d.x * how.speed + (u?.x ?? 0), y: (d.y + lift) * how.speed + (u?.y ?? 0), z: d.z * how.speed + (u?.z ?? 0) }, age: 0, spin: 0, who, own, model, lies: false, bangs: 0,
      smoke: def.kind === 'launcher' ? (services.tryGet('vfx')?.emitter('smoke', from, { rate: 2, scale: 0.5 }) ?? null) : how.effect === 'fire' ? (services.tryGet('vfx')?.emitter('fire', from, { rate: 0.5, scale: 0.12 }) ?? null) : null,
    });
  }

  update(dt: number): void {
    for (let i = this.#all.length - 1; i >= 0; i--) {
      const f = this.#all[i]!;
      if (this.#fly(f, dt)) {
        f.smoke?.move(f.p);
        if (f.model) {
          f.model.root.position.set(f.p.x, f.p.y, f.p.z);
          f.model.root.rotation.set(f.def.kind === 'launcher' ? Math.atan2(f.v.y, Math.hypot(f.v.x, f.v.z)) : f.spin, Math.atan2(-f.v.x, -f.v.z), 0, 'YXZ');
        }
        continue;
      }
      f.smoke?.stop();
      f.model?.root.removeFromParent();
      f.model?.dispose();
      this.#all.splice(i, 1);
    }
  }

  /** False when it is over. */
  #fly(f: Flying, dt: number): boolean {
    const { p, v, how } = f, { services } = this.#ctx;
    f.age += dt;
    if (how.fuse !== undefined && f.age > how.fuse) return this.#crackle(f);
    if (f.lies) return true;
    if (f.age > 9) return false;
    v.y -= G * how.gravity * dt;
    if (f.def.kind === 'thrown') f.spin -= dt * 11;
    const speed = Math.hypot(v.x, v.y, v.z), step = speed * dt, d = { x: v.x / speed, y: v.y / speed, z: v.z / speed };
    const wall = services.get('physics').raycast(p, d, step + 0.05, { layers: SOLID, ignore: f.own ?? f.who }), body = bodyHit(this.#ctx, p, d, wall?.distance ?? step, f.who);
    const far = body?.distance ?? wall?.distance;
    const wet = p.y <= 0 && services.tryGet('world')?.isWater(p.x, p.z);
    if (wet) {
      services.tryGet('vfx')?.burst('splash', { x: p.x, y: 0, z: p.z }, { scale: 0.35 });
      services.tryGet('audio')?.play('water.splash', { position: p });
      if (how.effect === 'blast') this.#explode(p, how.radius, f.def.damage, f.who, f.def.id);
      return false;
    }
    if (far === undefined) {
      p.x += d.x * step;
      p.y += d.y * step;
      p.z += d.z * step;
      return true;
    }
    p.x += d.x * Math.max(0, far - 0.04);
    p.y += d.y * Math.max(0, far - 0.04);
    p.z += d.z * Math.max(0, far - 0.04);
    if (how.fuse !== undefined) {
      const n = wall?.normal;
      if (!n || speed < 2.4) {
        f.lies = !body;
        v.x = v.z = 0;
        return true;
      }
      // Bounces and loses most of its way.
      const k = 1.45 * (v.x * n[0] + v.y * n[1] + v.z * n[2]);
      v.x = (v.x - k * n[0]) * 0.55;
      v.y = (v.y - k * n[1]) * 0.55;
      v.z = (v.z - k * n[2]) * 0.55;
      return true;
    }
    this.#arrive(f, body?.entity ?? wall?.entity ?? null, wall && !body ? { x: wall.normal[0], y: wall.normal[1], z: wall.normal[2] } : null, d);
    return false;
  }

  #arrive(f: Flying, e: EntityRef | null, n: Point3 | null, d: Point3): void {
    const { services } = this.#ctx, { p, def, how } = f, vfx = services.tryGet('vfx'), audio = services.tryGet('audio');
    if (how.effect === 'blast') return this.#explode(p, how.radius, def.damage, f.who, def.id);
    if (how.effect === 'fire') {
      audio?.play('impact.glass', { position: p });
      vfx?.burst('glass', p, { scale: 0.7 });
      return this.#fires.light(p, how.radius, def, f.who);
    }
    const splat = how.effect === 'splat';
    vfx?.burst(splat ? 'splash' : 'dust', p, { scale: splat ? 0.25 : 0.3, ...(splat ? { color: '#c9281c' } : {}) });
    if (splat && n) vfx?.decal('blood', p, n, 0.34);
    audio?.play(splat ? 'impact.water' : 'impact.wood', { position: p, rate: splat ? 0.7 : 1.2, volume: 0.8 });
    if (!e) return;
    this.#harm(e, { amount: def.damage, type: 'melee', point: [p.x, p.y, p.z], impulse: [d.x * 30, 5, d.z * 30] }, f.who, def.id);
    if (e.kind === 'npc' && e.alive) (e as Npc).say(this.#rng.pick(splat ? GRUMBLE : OUCH), 3.2);
  }

  /** Six bangs in a second and a half. */
  #crackle(f: Flying): boolean {
    const { services } = this.#ctx, { p } = f, due = (f.age - f.how.fuse!) / 0.24;
    if (due < f.bangs) return true;
    if (f.bangs === 0) {
      services.tryGet('npcs')?.panic(p, 20, f.who);
      for (const e of [...services.get('entities').near(p, f.how.radius, ['npc', 'player', 'animal'])]) if (e.alive && !e.tags.has('child')) this.#harm(e, { amount: f.def.damage, type: 'fire', point: [p.x, p.y, p.z] }, f.who, f.def.id);
    }
    f.bangs++;
    services.tryGet('audio')?.play('weapon.pistol', { position: p, rate: this.#rng.range(1.35, 1.8), volume: 0.8 });
    services.tryGet('vfx')?.burst('sparks', p, { direction: { x: 0, y: 1, z: 0 }, scale: 0.8 });
    services.tryGet('vfx')?.burst('smoke', p, { scale: 0.35 });
    p.x += this.#rng.range(-0.15, 0.15);
    p.z += this.#rng.range(-0.15, 0.15);
    return f.bangs < 7;
  }

  dispose(): void {
    for (const f of this.#all) {
      f.smoke?.stop();
      f.model?.root.removeFromParent();
      f.model?.dispose();
    }
    this.#all.length = 0;
  }
}
