/**
 * Every sound the `audio` module knows by itself: `ctx.services.tryGet('audio')?.play('animal.gull', { position })`.
 *
 * Played automatically, do NOT play these yourself: everything of a running `Vehicle` (engine, tyres, wind, skid, horn, siren,
 * alarm, indicators, reversing beeper, doors, gear changes, crash, explosion), `player:footstep`, jumping, landing, diving in,
 * rain, wind, thunder, underwater, waves at a shore outdoors, money, mission results, wanted stars, collectibles. The module listens to events and services.
 *
 * Play these yourself: animals, people, cooking, fountains, weapons, interface clicks, activities.
 *
 * "loop" sounds are endless: keep the handle and call `stop(fade)`. The others end by themselves.
 * Every loop understands `setParam('intensity', 0..1)`.
 */
import type { SurfaceType } from '../world.ts';
import type { VehicleSound } from '../vehicles.ts';

/** loop; parameters `rpm` (crank, rotor or shaft), `load` 0..1, `speed` m/s; `loud` = dB more at full load. */
export type EngineSoundId = `engine.${Exclude<VehicleSound['engine'], 'none'> | 'metro'}`;
/** loop: sounds as long as the button is held. */
export type HornSoundId = `horn.${Exclude<VehicleSound['horn'], 'none'>}`;
/** loop */
export type SirenSoundId = `siren.${NonNullable<VehicleSound['siren']>}`;
/** `tile` and `carpet` are floors of rooms. `.run` = takes of a run; not every ground has some, ask `has`. */
export type StepSoundId = `step.${SurfaceType | 'snow' | 'tile' | 'carpet'}` | `step.${SurfaceType | 'snow' | 'tile' | 'carpet'}.run`;

export type VehicleSoundId =
  /** loop; `speed` m/s, `surface` = index in `SURFACE_SOUND_ORDER`, `wet` 0..1. */
  | 'tyre.roll'
  /** loop; `slip` 0..1, `surface`. */
  | 'tyre.skid'
  /** loop; `speed` m/s of the air. */
  | 'wind.speed'
  /** loop; `speed` m/s of the two surfaces. */
  | 'crash.scrape'
  /** loop */
  | 'vehicle.reverse-beep' | 'vehicle.indicator' | 'vehicle.alarm'
  /** loop; the straight-cut gear, `speed` m/s. */
  | 'vehicle.reverse-whine'
  | 'vehicle.starter' | 'vehicle.door-open' | 'vehicle.door-close' | 'vehicle.door-heavy' | 'vehicle.bus-door' | 'vehicle.air-brake'
  /** Gear changes: by hand, by an automatic box, by a racing box, by a truck with compressed air. */
  | 'vehicle.gear' | 'vehicle.gear-soft' | 'vehicle.gear-race' | 'vehicle.gear-air'
  | 'vehicle.handbrake' | 'vehicle.backfire' | 'vehicle.blowoff' | 'vehicle.bicycle-bell'
  | 'crash.light' | 'crash.medium' | 'crash.heavy' | 'crash.glass'
  /** `rail.squeal` is a loop. */
  | 'rail.tram-bell' | 'rail.door-chime' | 'rail.squeal';

export type BodySoundId = 'body.cloth' | 'body.jump' | 'body.land' | 'body.fall' | 'body.splash' | 'body.swim' | 'body.punch' | 'body.parachute';

/** The first six are loops. `weather.thunder`: give a position, the distance makes it late and dull. */
export type NatureSoundId =
  | 'weather.rain' | 'weather.rain-roof' | 'weather.wind' | 'water.quay' | 'water.fountain' | 'water.under' | 'weather.thunder'
  /** Something small drops into water (a coin); one drop from a vault. */
  | 'water.splash' | 'water.drip'
  /** `animal.crickets`, `animal.cicadas` and `animal.cat-purr` are loops. */
  | 'animal.gull' | 'animal.gull-laugh' | 'animal.pigeon' | 'animal.pigeon-wings' | 'animal.sparrow' | 'animal.crow'
  /** `animal.dove`: the small laughing dove of the courtyards. `animal.dog-far`: some seconds of several dogs, streets away. */
  | 'animal.dove' | 'animal.dog-far'
  | 'animal.cat' | 'animal.cat-purr' | 'animal.dog' | 'animal.crickets' | 'animal.cicadas';

/** loop */
export type PeopleSoundId = 'people.crowd' | 'people.market' | 'people.cafe' | 'people.construction';

export type WeaponSoundId =
  | 'weapon.pistol' | 'weapon.smg' | 'weapon.shotgun' | 'weapon.rifle' | 'weapon.launcher' | 'weapon.thrown' | 'weapon.melee'
  | 'weapon.reload' | 'weapon.empty' | 'weapon.explosion' | 'weapon.whizz'
  | 'impact.stone' | 'impact.metal' | 'impact.wood' | 'impact.dirt' | 'impact.glass' | 'impact.water' | 'impact.body';

export type UiSoundId =
  | 'ui.click' | 'ui.hover' | 'ui.back' | 'ui.open' | 'ui.close' | 'ui.error' | 'ui.notify' | 'ui.money' | 'ui.spend' | 'ui.pickup'
  | 'ui.mission-passed' | 'ui.mission-failed' | 'ui.district' | 'ui.wanted' | 'ui.camera' | 'ui.phone' | 'ui.cheat';

export type HomeSoundId =
  /** loop */
  | 'home.fry' | 'home.boil' | 'home.tap' | 'home.shower' | 'home.tv' | 'home.fridge'
  | 'home.oven-ping' | 'home.garbage-bag' | 'home.bin' | 'home.door-open' | 'home.door-close' | 'home.switch' | 'home.pour'
  | 'home.tea-spoon' | 'home.eat' | 'home.drink';

export type SoundId =
  | EngineSoundId | HornSoundId | SirenSoundId | StepSoundId | VehicleSoundId | BodySoundId | NatureSoundId | PeopleSoundId
  | WeaponSoundId | UiSoundId | HomeSoundId;

/** Sound parameters are numbers: `setParam('surface', SURFACE_SOUND_ORDER.indexOf(type))`. */
export const SURFACE_SOUND_ORDER: readonly SurfaceType[] = ['asphalt', 'cobble', 'concrete', 'grass', 'sand', 'dirt', 'rock', 'rail', 'wood', 'metal', 'water'];

declare module '../jobs.ts' {
  interface JobMap {
    /** Renders one variant of a sound recipe. */
    'audio/bake': { in: { id: string; variant: number }; out: { channels: Float32Array[]; sampleRate: number } };
    /** The echo of a kind of space, left and right. */
    'audio/echo': { in: { space: 'water' | 'street' | 'tunnel' | 'room' | 'hall'; rate: number }; out: [Float32Array, Float32Array] };
  }
}

declare module '../audio.ts' {
  interface AudioService {
    /** Somebody speaks outside of Web Audio (the voice of the browser): everything else steps back until `false`. */
    speaking?(on: boolean): void;
  }
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** Murmur of the city: traffic, people, sea, weather and animals. Default 0.7. */
    cityVolume?: number;
  }
}
