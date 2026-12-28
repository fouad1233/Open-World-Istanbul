/** One person: what the game asks for, and the body that does it, in the crowd or with a skeleton of its own. */
import { Matrix4, Vector3, type Object3D } from 'three/webgpu';
import type { AnimationId, CharacterHandle, CharacterLook, ModelInstance, Point3 } from '@contracts';
import '@contracts/ext/characters.ts';
import { palettes, type PersonLod } from '@kit/person/index.ts';
import { luckOf } from '@kit/person/traits.ts';
import { boneIndex } from '@kit/person/skeleton.ts';
import { CLIPS, type ClipId } from '@kit/person/motion/index.ts';
import { actOf, carryOf, handsOf, standing, stepsOf, styleOf, upperOf, type Act, type PlayWish, type Steps } from './acts.ts';
import type { BodyClass } from './body-class.ts';
import { CrowdBody } from './crowd-body.ts';
import { GRIP_L, GRIP_R, ROW } from './format.ts';
import { fromHalf } from './half.ts';
import { LiveBody, type GroundUnder, type PoseLayer } from './live-body.ts';
import type { Motions } from './motions.ts';
import type { Shape, Shapes } from './shapes.ts';
import type { Tables } from './tables.ts';
import type { Thing, Things } from './things.ts';

/** What all people share. */
export interface Company {
  readonly tables: Tables;
  readonly shapes: Shapes;
  readonly motions: Motions;
  readonly things: Things;
  readonly scene: Object3D;
  /** World height of the ground under a point, not above `top`. */
  readonly ground: ((x: number, z: number, top: number) => number) | null;
  readonly lines: number[];
  leave(person: Person): void;
}

type Bone = Parameters<CharacterHandle['bone']>[0];
/** Seconds in which one level of detail turns into the next. */
const BLEND = 0.25;
const matrix = new Float32Array(12), figure = new Matrix4(), fist = new Matrix4(), size = new Vector3();

export class Person implements CharacterHandle {
  look: CharacterLook;
  readonly position: Point3 = { x: 0, y: 0, z: 0 };
  yaw = 0;
  visible = true;
  animation: AnimationId = 'idle';
  readonly hero: boolean;
  row: number;
  /** Body on the screen, the one it takes over from, and the share of the new one. */
  shape: Shape | null = null;
  old: Shape | null = null;
  blend = 1;
  /** Fades in when a body is there for the first time. */
  appear = 0;
  live: LiveBody | null = null;
  readonly crowd: CrowdBody;
  /** Metres from the camera; set by the picture. */
  distance = Infinity;
  /** Seconds the movement is behind. */
  owed = 0;
  /** Size of this person / size of the shape. */
  scale = 1;
  /** Metres the figure is moved up so that short and tall people touch the seat. */
  lift = 0;
  readonly things: [right: Thing | null, left: Thing | null] = [null, null];
  readonly models: [right: ModelInstance | null, left: ModelInstance | null] = [null, null];
  readonly #all: Company;
  readonly #slots: [Shape | null, Shape | null, Shape | null] = [null, null, null];
  #steps: Steps;
  #luck: (n: number) => number;
  #act: Act = standing();
  #upper: { animation: AnimationId; clip: ClipId; once: boolean } | null = null;
  /** The wish is newer than the body: a clip may still be on its way. */
  #newAct = true;
  #newUpper = true;
  #fade: number | undefined;
  #body: BodyClass | null = null;
  #target: Point3 | null = null;
  #layer: PoseLayer | null = null;
  #carrier: (() => void) | null = null;
  /** What the game has put into the hands; `things` also holds what a movement brings along. */
  readonly #held: [right: string | null, left: string | null] = [null, null];
  readonly #model = { x: 0, y: 0, z: 0 };
  #lastYaw = 0;
  #disposed = false;

  constructor(all: Company, look: CharacterLook, hero: boolean) {
    this.#all = all;
    this.look = look;
    this.hero = hero;
    this.row = palettes.add(look);
    this.#luck = luckOf(look);
    this.#steps = stepsOf(look, hero);
    this.crowd = new CrowdBody(all.motions, this.#luck(52));
  }

  /* ---------------------------------------------------------------- what the game asks for */

  play(animation: AnimationId, o: PlayWish & { upperBody?: boolean } = {}): void {
    if (o.upperBody) {
      const ends = animation === 'idle' || animation === 'walk' || animation === 'run';
      this.#upper = ends ? null : { animation, clip: upperOf(animation, this.hero ? 0 : this.#luck(53), this.#held[0]), once: o.once ?? !CLIPS[upperOf(animation, 0, null)].loop };
      this.#newUpper = true;
      this.#fill();
    } else {
      this.animation = animation;
      this.#do(actOf(animation, o, this.hero ? 0 : this.#luck(54), this.#steps));
    }
    this.#fade = o.fade;
  }

  playClip(clip: string, o: PlayWish = {}): void {
    if (!(clip in CLIPS)) throw new Error(`Unknown clip "${clip}"; see src/kit/person/motion/clips/README.md`);
    this.#do({ ...standing(), gait: false, clip: clip as ClipId, rate: o.speed ?? 1, once: o.once ?? false });
    this.#fade = o.fade;
  }

  #do(act: Act): void {
    const { gait } = this.#act;
    this.#act = act;
    this.#newAct = true;
    // What the hands do belongs to walking and standing; sitting down or falling ends it.
    if (!act.gait && gait && this.#upper) this.#upper = null;
    this.#newUpper = true;
    this.#fill();
  }

  lookAt(target: Point3 | null): void {
    if (!target) this.#target = null;
    else this.#target = Object.assign(this.#target ?? { x: 0, y: 0, z: 0 }, { x: target.x, y: target.y, z: target.z });
  }

  adjust(layer: PoseLayer | null): void {
    this.#layer = layer;
  }

  ride(place: (() => void) | null): void {
    this.#carrier = place;
  }

  /** Every picture, also when the movement itself waits: the seat has gone on. */
  follow(): void {
    this.#carrier?.();
  }

  hold(prop: string | null, hand: 'left' | 'right' = 'right'): void {
    const i = hand === 'right' ? 0 : 1;
    if (this.#held[i] === prop) return;
    this.#held[i] = prop;
    this.#newUpper = true;
    this.#fill();
  }

  /** The things that belong into the hands now. */
  #fill(): void {
    const wanted = handsOf(this.#held[0], this.#held[1], this.#act, this.#upper?.clip ?? null);
    for (const i of [0, 1] as const) {
      const id = wanted[i];
      if ((this.things[i]?.id ?? null) === id) continue;
      this.#dropModel(i);
      this.things[i] = id ? this.#all.things.get(id) : null;
    }
  }

  setLook(look: CharacterLook): void {
    this.look = look;
    palettes.set(this.row, look);
    this.#luck = luckOf(look);
    this.#steps = stepsOf(look, this.hero);
    // The old body stays until the new one is here.
    this.#slots.forEach((s, i) => {
      if (s) this.#all.shapes.release(s);
      this.#slots[i] = null;
    });
  }

  /* ---------------------------------------------------------------- where things are */

  /** Matrix `n` of the body as it was drawn last. False = there is no body yet. */
  #matrix(n: number): boolean {
    const { tables } = this.#all;
    if (!this.#body || !this.shape) return false;
    if (this.live) {
      const o = this.live.line * ROW + n * 12;
      for (let i = 0; i < 12; i++) matrix[i] = tables.liveData[o + i]!;
    } else {
      const { rowA, rowB, share } = this.crowd, a = rowA * ROW + n * 12, b = rowB * ROW + n * 12, { data } = tables.rows;
      for (let i = 0; i < 12; i++) matrix[i] = fromHalf(data[a + i]!) * (1 - share) + fromHalf(data[b + i]!) * share;
    }
    return true;
  }

  #toWorld(x: number, y: number, z: number, out: Point3): Point3 {
    const c = Math.cos(this.yaw) * this.scale, s = Math.sin(this.yaw) * this.scale;
    out.x = this.position.x + x * c + z * s;
    out.y = this.position.y + y * this.scale + this.lift;
    out.z = this.position.z + z * c - x * s;
    return out;
  }

  bone(name: Bone, out: Point3): Point3 {
    const b = boneIndex[name];
    if (!this.#matrix(b)) {
      const side = name.endsWith('.l') ? -0.2 : name.endsWith('.r') ? 0.2 : 0, share = { head: 0.92, chest: 0.72, hips: 0.55, 'hand.l': 0.48, 'hand.r': 0.48, 'foot.l': 0.05, 'foot.r': 0.05 }[name];
      out.x = this.position.x + Math.cos(this.yaw) * side;
      out.y = this.position.y + this.look.height * share;
      out.z = this.position.z - Math.sin(this.yaw) * side;
      return out;
    }
    const o = this.#body!.origins, x = o[b * 3]!, y = o[b * 3 + 1]!, z = o[b * 3 + 2]!, m = matrix;
    return this.#toWorld(m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, m[4]! * x + m[5]! * y + m[6]! * z + m[7]!, m[8]! * x + m[9]! * y + m[10]! * z + m[11]!, out);
  }

  speechPoint(out: Point3): Point3 {
    this.bone('head', out);
    out.y += this.look.hat && this.look.hat.style !== 'none' ? 0.45 : 0.36;
    return out;
  }

  /* ---------------------------------------------------------------- every frame */

  /** The best body for this level that is ready; asks for the right one. */
  #shape(lod: PersonLod): Shape | null {
    const wanted = (this.#slots[lod] ??= this.#all.shapes.hold(this.look, lod));
    if (wanted.room) return wanted;
    return this.shape?.room ? this.shape : (this.#slots.find((s) => s?.room) ?? null);
  }

  /** Body for the shadow; null = none ready. */
  shadow(lod: PersonLod): Shape | null {
    return this.#shape(lod);
  }

  /** Chooses the level of detail. False = nothing to draw yet. */
  view(dt: number, near: number, middle: number): boolean {
    const { shape: now } = this, d = this.distance, keep = 1.12;
    const lod: PersonLod = this.live && d < near * (now?.lod === 0 ? keep : 1) ? 0 : d < middle * (now && now.lod < 2 ? keep : 1) ? 1 : 2;
    const best = this.#shape(lod);
    if (!best) return false;
    if (best !== now) {
      if (this.old) this.#all.shapes.release(this.old);
      this.old = now;
      this.blend = now ? 0 : 1;
      this.shape = best;
      best.users++;
      this.scale = this.look.height / best.height;
      if (best.body !== this.#body) this.#embody(best.body!);
    }
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / BLEND);
      if (this.blend === 1 && this.old) {
        this.#all.shapes.release(this.old);
        this.old = null;
      }
    }
    // Bodies that are too good or too coarse for this distance go back.
    if (d > near * 2 && lod > 0) this.#release(0);
    if (lod === 2 && d > middle * 1.5) this.#release(1);
    if (!this.live && !this.crowd.clip) return false;
    this.appear = Math.min(1, this.appear + dt / 0.35);
    return true;
  }

  #release(lod: PersonLod): void {
    const s = this.#slots[lod];
    if (s) this.#all.shapes.release(s);
    this.#slots[lod] = null;
  }

  #embody(body: BodyClass): void {
    this.#body = body;
    if (this.live) this.#all.lines.push(this.live.line);
    this.live = null;
    this.crowd.clip = null;
    this.#newAct = this.#newUpper = true;
  }

  /** Out of the crowd: false = the clips are not ready or there is no line left. */
  promote(): boolean {
    const { motions, lines, tables } = this.#all, body = this.#body, s = this.#steps;
    if (this.live || !body || !lines.length) return false;
    const upper = this.#upperNow();
    if (![s.idle, s.walk, s.run, s.sprint, this.#act.clip, ...(upper ? [upper] : [])].map((id) => motions.near(body, id)).every(Boolean)) return false;
    const live = new LiveBody(lines.pop()!, body, s, tables.liveData), { crowd } = this;
    live.act(this.#act, 0, crowd.clip ? (this.#act.gait ? crowd.step : crowd.phase) : undefined);
    if (upper) live.upper(upper, false, 0, crowd.clip && crowd.clip.id.includes('+') ? crowd.phase : 0);
    this.live = live;
    this.#newAct = this.#newUpper = false;
    this.#lastYaw = this.yaw;
    // Its rows may be given to others while this skeleton moves by itself.
    crowd.clip = null;
    return true;
  }

  /** Back into the crowd, at the same moment of the same movement. */
  demote(): void {
    const { live, crowd } = this, body = this.#body!;
    if (!live) return;
    const { animator } = live, gait = this.#act.gait, upper = this.#upperNow();
    if (!crowd.wear(body, this.#act, upper, this.#steps, 0, 0)) return;
    const { clip } = crowd;
    crowd.phase = gait ? (clip!.speed > 0 ? animator.stride.phase / clip!.cycles : crowd.phase) : animator.phase % 1;
    crowd.advance(0, this.#act);
    this.live = null;
    this.#newAct = this.#newUpper = false;
    this.#all.lines.push(live.line);
    this.#dropModel(0);
    this.#dropModel(1);
  }

  #upperNow(): ClipId | null {
    return this.#upper?.clip ?? carryOf(this.#act, this.#held[0]);
  }

  tick(dt: number): void {
    const body = this.#body;
    if (!body) return;
    if (this.live) this.#tickLive(dt, body, this.live);
    else this.#tickCrowd(dt, body);
    const clip = this.live ? this.live.animator.playing : this.crowd.clip && this.#act.gait ? null : this.#act.clip, seat = clip ? (CLIPS[clip].seat ?? 0) : 0;
    const lift = seat ? seat * (1 - body.rig.scale * this.scale) : 0;
    this.lift += (lift - this.lift) * Math.min(1, dt * 8);
  }

  #tickCrowd(dt: number, body: BodyClass): void {
    const { crowd } = this;
    if (this.#newAct || this.#newUpper) {
      // A wave after a wave starts again; a bag in the other hand does not.
      const again = this.#newAct && !this.#act.gait && !CLIPS[this.#act.clip].loop ? 0 : undefined;
      if (crowd.wear(body, this.#act, this.#upperNow(), this.#steps, this.#fade ?? 0.22, again)) this.#newAct = this.#newUpper = false;
      // Better standing about than missing, until the movement is here.
      else if (!crowd.clip) crowd.wear(body, standing(), null, this.#steps, 0);
    }
    if (!crowd.advance(dt, this.#act)) return;
    // Not over yet if it is still on its way.
    if (this.#newAct || this.#newUpper) return;
    if (this.#upper?.once) {
      this.#upper = null;
      this.#newUpper = true;
      this.#fill();
    }
    if (this.#act.gait || this.#act.hold || !crowd.clip) return;
    const { next, loop } = crowd.clip;
    if (loop ? this.#act.once : next === 'idle') this.#stand();
    else if (!loop && next) this.#follow(next as ClipId);
  }

  #tickLive(dt: number, body: BodyClass, live: LiveBody): void {
    const { animator } = live, { motions } = this.#all;
    if (this.#newAct && motions.near(body, this.#act.clip, 90)) {
      live.act(this.#act, this.#fade);
      this.#newAct = false;
    }
    if (this.#newUpper) {
      const clip = this.#upperNow();
      if (!clip || motions.near(body, clip, 90)) {
        if (clip !== animator.playingUpper || this.#upper) live.upper(clip, this.#upper?.once ?? false, this.#fade);
        this.#newUpper = false;
      }
    }
    const turn = dt > 0 ? Math.atan2(Math.sin(this.yaw - this.#lastYaw), Math.cos(this.yaw - this.#lastYaw)) / dt : 0, { ground } = this.#all;
    this.#lastYaw = this.yaw;
    const aims = this.#upper?.animation === 'aim' || this.#upper?.animation === 'shoot' || this.animation === 'aim' || this.animation === 'shoot';
    live.frame.scale = this.scale;
    live.frame.lift = this.lift;
    live.update(dt, this.#act, turn, this.#look(), aims, ground && this.distance < 12 ? this.#under : null, this.hero, this.#layer);
    // Clips that ended have a follower: the wish is fulfilled.
    if (!this.#newAct && !this.#act.gait && animator.playing !== this.#act.clip) {
      if (animator.playing) this.#act = { ...this.#act, clip: animator.playing, once: false };
      else this.#stand(false);
    }
    if (!this.#newUpper && this.#upper && !animator.playingUpper) {
      this.#upper = null;
      this.#newUpper = true;
      this.#fill();
    }
  }

  #stand(tell = true): void {
    this.#act = standing();
    this.animation = 'idle';
    this.#newAct ||= tell;
    this.#newUpper = true;
    this.#fill();
  }

  #follow(clip: ClipId): void {
    this.#act = { ...this.#act, clip, once: false };
    this.#newAct = true;
  }

  readonly #under: GroundUnder = (x, z) => {
    const p = this.position, c = Math.cos(this.yaw) * this.scale, s = Math.sin(this.yaw) * this.scale;
    return (this.#all.ground!(p.x + x * c + z * s, p.z + z * c - x * s, p.y + 0.55) - p.y) / this.scale;
  };

  /** The target seen from the figure. */
  #look(): { x: number; y: number; z: number } | null {
    const t = this.#target, p = this.position;
    if (!t) return null;
    const x = t.x - p.x, z = t.z - p.z, c = Math.cos(this.yaw) / this.scale, s = Math.sin(this.yaw) / this.scale, m = this.#model;
    m.x = x * c - z * s;
    m.y = (t.y - p.y - this.lift) / this.scale;
    m.z = x * s + z * c;
    return m;
  }

  /** Real models in the hands of those close by; `show` = close enough. */
  carry(show: boolean): void {
    for (const i of [0, 1] as const) {
      const thing = this.things[i];
      if (!thing?.asset || !show || !this.live) {
        if (this.models[i]) this.#dropModel(i);
        continue;
      }
      let model = this.models[i];
      if (!model) this.#all.scene.add((model = this.models[i] = this.#all.things.model(thing)).root);
      this.#matrix(i ? GRIP_L : GRIP_R);
      const m = matrix, p = this.position;
      figure.makeRotationY(this.yaw).scale(size.setScalar(this.scale)).setPosition(p.x, p.y + this.lift, p.z);
      fist.set(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!, m[9]!, m[10]!, m[11]!, 0, 0, 0, 1).premultiply(figure);
      // A bag hangs straight down, whatever the hand does.
      if (styleOf(thing.id) === 'hang') {
        const e = fist.elements;
        figure.makeRotationY(this.yaw).setPosition(e[12], e[13], e[14]);
        fist.copy(figure);
      }
      model.root.matrix.copy(fist);
      model.root.matrixWorldNeedsUpdate = true;
    }
  }

  #dropModel(i: 0 | 1): void {
    const model = this.models[i];
    if (!model) return;
    model.root.removeFromParent();
    model.dispose();
    this.models[i] = null;
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#carrier = null;
    this.#dropModel(0);
    this.#dropModel(1);
    if (this.live) this.#all.lines.push(this.live.line);
    this.live = null;
    for (const s of [this.shape, this.old, ...this.#slots]) if (s) this.#all.shapes.release(s);
    this.shape = this.old = null;
    this.#slots.fill(null);
    palettes.remove(this.row);
    this.#all.leave(this);
  }
}
