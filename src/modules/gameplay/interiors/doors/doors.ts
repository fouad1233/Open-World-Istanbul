import type { GameContext, InteriorDef, LocalText, PlayerMode, Unsubscribe } from '@contracts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/interiors.ts';
import { placeContainer } from './container.ts';
import { placeEntrance } from './entrance.ts';
import { findDoorstep, type Doorstep } from './doorstep.ts';

/** A door is looked for when the player comes closer than this, and forgotten beyond `FORGET`. */
const NEAR = 130, FORGET = 220;
/** Seconds between two looks at the doors around. */
const PACE = 0.5;
/** At this distance the room behind the door is built, in the background. */
const PREPARE = 14;

export interface DoorGuest {
  /** Second line of the prompt, for example a price. */
  detail(def: InteriorDef): LocalText | undefined;
  approach(def: InteriorDef): void;
  enter(def: InteriorDef, step: Doorstep): Promise<void>;
}

interface Door {
  id: string;
  def: InteriorDef;
  name: LocalText;
  x: number;
  z: number;
  headingDeg: number | undefined;
  step: Doorstep | null;
  off: Unsubscribe[];
}

/** The outside of all rooms: every place of a district with an `interior`, and `InteriorDef.door` where no district has one. */
export class Doors {
  readonly #ctx: GameContext;
  readonly #guest: DoorGuest;
  readonly #doors: Door[] = [];
  readonly #blips: Unsubscribe[] = [];
  #wait = 0;

  constructor(ctx: GameContext, defs: ReadonlyMap<string, InteriorDef>, guest: DoorGuest) {
    this.#ctx = ctx;
    this.#guest = guest;
    const world = ctx.services.tryGet('world');
    if (!world) return;
    const placed = new Set<string>();
    for (const district of world.districts.values()) for (const p of district.places ?? []) {
      const def = p.interior ? defs.get(p.interior) : undefined;
      if (!def) continue;
      placed.add(def.id);
      this.#add(`${district.id}/${p.id}`, def, p.name, world.toLocal(p.at), p.headingDeg);
    }
    for (const def of defs.values()) if (def.door && !placed.has(def.id)) this.#add(def.id, def, def.name, world.toLocal(def.door.at), def.door.headingDeg);
  }

  get count(): number {
    return this.#doors.length;
  }

  update(dt: number): void {
    this.#wait -= dt;
    if (this.#wait > 0) return;
    this.#wait = PACE;
    const { services } = this.#ctx, world = services.tryGet('world'), p = services.tryGet('player')?.position ?? services.get('render').camera.position;
    if (!world) return;
    for (const door of this.#doors) {
      const d = Math.hypot(door.x - p.x, door.z - p.z);
      if (door.step ? d > FORGET : false) this.#close(door);
      else if (!door.step && d < NEAR && world.isReady(door.x, door.z, 12)) this.#open(door);
      if (d < PREPARE && door.step) this.#guest.approach(door.def);
    }
  }

  /** Doorstep of the first door that leads to this room; searched with the data at hand. */
  stepOf(id: string): Doorstep | null {
    const door = this.#doors.find((d) => d.def.id === id), world = this.#ctx.services.tryGet('world');
    return door && world ? (door.step ?? findDoorstep(world, door.x, door.z, door.headingDeg)) : null;
  }

  dispose(): void {
    for (const d of this.#doors) this.#close(d);
    for (const off of this.#blips) off();
  }

  #add(id: string, def: InteriorDef, name: LocalText, { x, z }: { x: number; z: number }, headingDeg: number | undefined): void {
    this.#doors.push({ id, def, name, x, z, headingDeg, step: null, off: [] });
    const blip = this.#ctx.services.tryGet('map')?.addBlip({ position: { x, y: 0, z }, icon: def.blip ?? (def.bays ? 'garage' : 'home'), label: name });
    if (blip) this.#blips.push(blip);
  }

  #open(door: Door): void {
    const { services } = this.#ctx, world = services.tryGet('world'), step = world && findDoorstep(world, door.x, door.z, door.headingDeg);
    if (!step) return;
    door.step = step;
    const [x, y, z] = step.position, { def, name } = door, modes: PlayerMode[] = def.bays ? ['foot', 'vehicle'] : ['foot'];
    // The handle is on the wall, not where the player stands.
    const off = services.tryGet('interaction')?.add({
      id: `interiors/door/${door.id}`, position: { x: x + Math.sin(step.yaw) * 0.6, y: y + 1.1, z: z + Math.cos(step.yaw) * 0.6 }, radius: def.bays ? 5 : 1.9, priority: 1, modes,
      prompt: { tr: `${name.tr}: içeri gir`, en: `Enter: ${name.en}` },
      detail: () => this.#guest.detail(def) ?? { tr: '', en: '' },
      use: () => this.#guest.enter(def, step),
    });
    if (off) door.off.push(off);
    // Places of a district are doors of a building somebody has modelled.
    if (!door.id.includes('/')) door.off.push(placeEntrance(this.#ctx, world, step, def));
    if (def.stock) door.off.push(placeContainer(this.#ctx, world, step));
  }

  #close(door: Door): void {
    door.step = null;
    for (const off of door.off.splice(0)) off();
  }
}
