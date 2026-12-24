/** Additions of the `wanted` module: what the police know, and how to lose them. */
import type { EntityRef } from '../entities.ts';
import type { Vec3 } from '../common.ts';

export type CrimeKind = 'theft' | 'assault' | 'murder' | 'reckless' | 'weapon' | 'explosion' | 'police-attack';

/** `clean`: nobody is after the player. `chase`: they see the player. `search`: they lost sight, the stars blink. */
export type PolicePhase = 'clean' | 'chase' | 'search';

declare module '../life.ts' {
  interface WantedService {
    readonly phase?: PolicePhase;
    /** Where the police look, metres; null while they see the player or do not care. */
    readonly searchArea?: { x: number; z: number; radius: number } | null;
    /** 0..1 how much of the search has passed without a sighting. */
    readonly escape?: number;
    /** Hands up: whoever is near makes the arrest. */
    surrender?(): void;
    /** The player looks different now (clothes, colour of the car). Only counts while nobody sees it. */
    disguise?(): boolean;
  }
}

declare module '../ui.ts' {
  interface Blip {
    /** Metres of a coloured circle around it, for example a search area. */
    radius?: number;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    'wanted:phase': { phase: PolicePhase; previous: PolicePhase };
    /** A crime reached the police: somebody saw it or telephoned. */
    'wanted:reported': { kind: CrimeKind; at: Vec3; by: EntityRef | null };
    'player:arrested': { level: number; fine: number; weapons: number };
  }
}
