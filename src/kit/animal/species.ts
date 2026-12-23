/**
 * What exists: species, their skeleton family, clips and coats. Light enough to import anywhere; the heavy work
 * (shapes, poses, painting) happens once in `bakeAnimals`.
 */
import type { AnimalKind } from '@contracts/ext/animals.ts';

export type RigFamily = 'beast' | 'bird';

/** Four-legged clips. `lie` = chest on the ground, `side` = flat on the flank, `sleep` = curled up. */
export type BeastClip = 'stand' | 'walk' | 'trot' | 'run' | 'sit' | 'lie' | 'side' | 'sleep' | 'groom' | 'scratch' | 'stretch' | 'eat' | 'bark' | 'petted' | 'crouch' | 'leap' | 'swim';
export type BirdClip = 'stand' | 'walk' | 'peck' | 'rest' | 'preen' | 'call' | 'flap' | 'glide' | 'brake' | 'squabble';
export type ClipId = BeastClip | BirdClip;

export interface ClipDef {
  frames: number;
  /** Duration at normal speed. */
  seconds: number;
  /** False = plays once and holds the last frame. */
  loop: boolean;
}

export const BEAST_CLIPS: Record<BeastClip, ClipDef> = {
  stand: { frames: 24, seconds: 4, loop: true },
  walk: { frames: 24, seconds: 0.62, loop: true },
  trot: { frames: 20, seconds: 0.4, loop: true },
  run: { frames: 20, seconds: 0.3, loop: true },
  sit: { frames: 24, seconds: 5, loop: true },
  lie: { frames: 24, seconds: 5, loop: true },
  side: { frames: 16, seconds: 4.5, loop: true },
  sleep: { frames: 16, seconds: 4.2, loop: true },
  groom: { frames: 24, seconds: 1.5, loop: true },
  scratch: { frames: 12, seconds: 0.26, loop: true },
  stretch: { frames: 32, seconds: 3.2, loop: false },
  eat: { frames: 20, seconds: 0.9, loop: true },
  bark: { frames: 16, seconds: 0.5, loop: true },
  petted: { frames: 24, seconds: 2.2, loop: true },
  crouch: { frames: 16, seconds: 2, loop: true },
  leap: { frames: 16, seconds: 0.6, loop: false },
  swim: { frames: 24, seconds: 0.9, loop: true },
};

export const BIRD_CLIPS: Record<BirdClip, ClipDef> = {
  stand: { frames: 24, seconds: 4, loop: true },
  walk: { frames: 20, seconds: 0.5, loop: true },
  peck: { frames: 24, seconds: 1.1, loop: true },
  rest: { frames: 16, seconds: 4, loop: true },
  preen: { frames: 24, seconds: 2.4, loop: true },
  call: { frames: 20, seconds: 0.9, loop: true },
  flap: { frames: 20, seconds: 0.36, loop: true },
  glide: { frames: 24, seconds: 5, loop: true },
  brake: { frames: 16, seconds: 0.26, loop: true },
  squabble: { frames: 20, seconds: 0.4, loop: true },
};

export interface SpeciesDef {
  kind: AnimalKind;
  family: RigFamily;
  /** Row inside its family's textures. */
  row: number;
  /** Bounding radius on the ground. */
  radius: number;
  /** Eye height while standing. */
  height: number;
  /** Metres covered by one cycle of the moving clips; clip speed = ground speed / stride, so feet never slide. */
  stride: Partial<Record<ClipId, number>>;
  /** Weights decide how often a coat is born. */
  coats: ReadonlyArray<{ id: string; weight: number; /** Metres per metre of the standard animal. */ size?: readonly [number, number] }>;
}

export const SPECIES: Record<AnimalKind, SpeciesDef> = {
  cat: {
    kind: 'cat', family: 'beast', row: 0, radius: 0.2, height: 0.28, stride: { walk: 0.36, trot: 0.54, run: 1.15 },
    coats: [
      { id: 'tabby', weight: 5, size: [0.92, 1.1] }, { id: 'ginger', weight: 3.5, size: [0.95, 1.14] }, { id: 'tuxedo', weight: 3, size: [0.92, 1.1] },
      { id: 'tortoiseshell', weight: 2.4, size: [0.88, 1.02] }, { id: 'white', weight: 1.1, size: [0.92, 1.06] }, { id: 'grey', weight: 1.8, size: [0.92, 1.1] },
      { id: 'tabby-white', weight: 3.4, size: [0.92, 1.1] }, { id: 'black', weight: 1.8, size: [0.92, 1.1] },
    ],
  },
  dog: {
    kind: 'dog', family: 'beast', row: 1, radius: 0.42, height: 0.72, stride: { walk: 0.9, trot: 1.35, run: 2.6 },
    coats: [
      { id: 'sandy', weight: 5, size: [0.92, 1.1] }, { id: 'sandy-white', weight: 3, size: [0.88, 1.05] },
      { id: 'black-tan', weight: 1.8, size: [0.84, 1] }, { id: 'brindle', weight: 1.4, size: [0.88, 1.02] },
    ],
  },
  horse: {
    kind: 'horse', family: 'beast', row: 2, radius: 0.9, height: 1.75, stride: { walk: 1.75, trot: 2.7, run: 5.2 },
    coats: [{ id: 'bay', weight: 3 }, { id: 'dapple-grey', weight: 1 }],
  },
  dolphin: { kind: 'dolphin', family: 'beast', row: 3, radius: 0.8, height: 0.2, stride: { swim: 2.2 }, coats: [{ id: 'dolphin', weight: 1, size: [0.88, 1.12] }] },
  gull: {
    kind: 'gull', family: 'bird', row: 0, radius: 0.24, height: 0.36, stride: { walk: 0.3 },
    coats: [{ id: 'gull', weight: 5, size: [0.94, 1.08] }, { id: 'gull-young', weight: 1.4, size: [0.92, 1.04] }],
  },
  pigeon: {
    kind: 'pigeon', family: 'bird', row: 1, radius: 0.13, height: 0.22, stride: { walk: 0.17 },
    coats: [
      { id: 'pigeon-blue', weight: 6, size: [0.94, 1.06] }, { id: 'pigeon-chequer', weight: 4, size: [0.94, 1.06] },
      { id: 'pigeon-white', weight: 0.7, size: [0.94, 1.04] }, { id: 'pigeon-red', weight: 0.9, size: [0.94, 1.05] },
    ],
  },
  crow: { kind: 'crow', family: 'bird', row: 2, radius: 0.2, height: 0.34, stride: { walk: 0.28 }, coats: [{ id: 'crow', weight: 1, size: [0.94, 1.05] }] },
};

export const ANIMAL_KINDS = Object.keys(SPECIES) as AnimalKind[];
export const speciesOf = (family: RigFamily): SpeciesDef[] => Object.values(SPECIES).filter((s) => s.family === family).sort((a, b) => a.row - b.row);

/** Every coat in one list; the position is the layer of the coat texture. */
export const COATS: ReadonlyArray<{ kind: AnimalKind; id: string }> = ANIMAL_KINDS.flatMap((kind) => SPECIES[kind].coats.map((c) => ({ kind, id: c.id })));
export const coatLayer = (kind: AnimalKind, coat: number): number => COATS.findIndex((c) => c.kind === kind) + coat;

/** First texture row of a clip. A clip owns `frames + 1` rows: the last one repeats the first (loop) or holds the end. */
export interface ClipRows { start: number; frames: number; seconds: number; loop: boolean }

function layout<K extends string>(clips: Record<K, ClipDef>): { rows: Record<K, ClipRows>; perSpecies: number } {
  const rows = {} as Record<K, ClipRows>;
  let start = 0;
  for (const [id, c] of Object.entries(clips) as Array<[K, ClipDef]>) {
    rows[id] = { start, frames: c.frames, seconds: c.seconds, loop: c.loop };
    start += c.frames + 1;
  }
  return { rows, perSpecies: start };
}

const LAYOUT = { beast: layout(BEAST_CLIPS), bird: layout(BIRD_CLIPS) };
export const rowsPerSpecies = (family: RigFamily): number => LAYOUT[family].perSpecies;

/** Rows of a clip relative to the first row of its species. */
export function clipRows(family: RigFamily, clip: ClipId): ClipRows {
  const c = (LAYOUT[family].rows as Partial<Record<ClipId, ClipRows>>)[clip];
  if (!c) throw new Error(`A ${family} has no clip "${clip}"`);
  return c;
}

/** Texture row of `clip` at `phase` 0..1 for one species: what an instance hands to the shader. */
export function motionRow(kind: AnimalKind, clip: ClipId, phase: number): number {
  const s = SPECIES[kind], c = clipRows(s.family, clip);
  return s.row * rowsPerSpecies(s.family) + c.start + Math.min(Math.max(phase, 0), 1) * c.frames;
}
