/** Additions of the `combat` module: how a weapon handles, shots for everybody, fighters for hire, holes in tyres. */
import type { AnimationId, Npc } from '../characters.ts';
import type { EntityRef } from '../entities.ts';
import type { WeaponDef } from '../life.ts';
import type { LocalText, Vec3 } from '../common.ts';
import type { Vehicle } from '../vehicles.ts';

/** `blast` explodes, `fire` burns on the ground, `noise` only frightens, `splat` and `thump` only insult. */
export type ProjectileEffect = 'blast' | 'fire' | 'noise' | 'splat' | 'thump';

export interface ProjectileDef {
  /** Metres per second. */
  speed: number;
  /** Share of gravity: 0 = flies straight. */
  gravity: number;
  effect: ProjectileEffect;
  radius: number;
  /** Seconds until it goes off by itself; absent = at the first touch. */
  fuse?: number;
}

export interface MeleeDef {
  /** One animation per blow; the row starts again after a pause. */
  combo: readonly AnimationId[];
  /** Newton-seconds of the last blow of the row; about 260 knock a person down. */
  push: number;
}

/** What one shooter does with one pull of the trigger. */
export interface Shot {
  who: EntityRef;
  weapon: string;
  /** Muzzle. */
  from: Vec3;
  /** Point the barrel looks at; the weapon adds its own spread. */
  at: Vec3;
  /** Factor for the damage: computer fighters hit softer than the player. */
  scale?: number;
  /** Degrees of spread instead of the value of the weapon. */
  spread?: number;
}

export interface FightPlan {
  target: EntityRef;
  /** Weapon id; absent = fists. */
  weapon?: string;
  /** 0 = shoots at the clouds, 1 = marksman. Default 0.45. */
  skill?: number;
  /** Metres at which this one likes to stand. */
  distance?: number;
  /** Asked before every burst: false = only aims. */
  mayShoot?(): boolean;
}

/** A person of the `npcs` module that fights until `release`. */
export interface Fighter {
  readonly npc: Npc;
  plan: FightPlan;
  /** The target was in the line of fire at the last look. */
  readonly sees: boolean;
  release(): void;
}

declare module '../life.ts' {
  interface WeaponDef {
    /** One line for the wheel. */
    about?: LocalText;
    automatic?: boolean;
    /** Pieces per shot; `damage` is that of one piece. */
    pellets?: number;
    /** Seconds. */
    reload?: number;
    /** Degrees the muzzle climbs with every shot; the way it wanders is always the same and can be learnt. */
    recoil?: number;
    /** Share of the damage left at `range`; up to a third of it nothing is lost. */
    falloff?: number;
    melee?: MeleeDef;
    projectile?: ProjectileDef;
    /** Fits through a car window. */
    oneHanded?: boolean;
    /** Thing in the hand when it is not `prop`; null = nothing to see. */
    hold?: string | null;
  }

  interface CombatService {
    /** What the player owns. Thrown things: `ammo` = pieces left. */
    readonly owned?: ReadonlyMap<string, Readonly<{ magazine: number; ammo: number }>>;
    /** The player looks over the barrel, on foot or out of a car window. */
    readonly aiming?: boolean;
    /** Takes a weapon into the hand; null = empty hands. */
    select?(weapon: string | null): void;
    /** Takes everything away, for example at the police station. Number of weapons. */
    confiscate?(): number;
    /** Fires for anybody; sound, tracer, holes and harm included. */
    shoot?(shot: Shot): void;
    /** Lets a person fight with simple tactics. */
    engage?(npc: Npc, plan: FightPlan): Fighter;
    /** Lets the air out of one tyre, or of all. */
    puncture?(vehicle: Vehicle, wheel?: number): void;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    'combat:shot': { who: EntityRef; weapon: WeaponDef; from: Vec3 };
    /** A shot, a blow or a blast did harm. People with the tag `fighter` get their damage without `source`, so this is the only place that names it. */
    'combat:hit': { entity: EntityRef; by: EntityRef | null; weapon: string; amount: number; killed: boolean };
    'combat:explosion': { at: Vec3; radius: number; cause: EntityRef | null };
  }
}
