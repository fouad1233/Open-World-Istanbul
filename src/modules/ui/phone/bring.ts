/** Lets a vehicle come to the player by road: taxi, food courier. */
import type { GameContext, LanePosition, RoadGraphService, Vec3, Vehicle } from '@contracts';
import '@contracts/ext/drivers.ts';
import '@contracts/ext/vehicles.ts';
import type { DriverHandle, DriverService, DrivingStyle } from '@contracts/ext/drivers.ts';

/** Metres: not so near that it appears out of thin air, not so far that nobody waits for it. */
const NEAREST = 95, FARTHEST = 300;
/** Metres by road: about half a minute, and more than anybody waits for. */
const SHORT = 330, LONGEST = 2600;
const DRIVEABLE = new Set(['primary', 'secondary', 'tertiary', 'residential', 'trunk', 'living', 'service']);
/** Seconds after which it is put on the last corner instead of standing in the jam for ever. */
const PATIENCE = 40;

export interface Start { lane: LanePosition; at: Vec3; yaw: number; distance: number }

/** Lanes around a place where something could come from, the best first: about 170 m away and on a real street. */
export function starts(roads: RoadGraphService, x: number, z: number, near = NEAREST, far = FARTHEST): Start[] {
  const out: Array<Start & { rank: number }> = [];
  for (const id of roads.edgesNear(x, z, far)) {
    const e = roads.edge(id);
    if (!DRIVEABLE.has(e.class) || e.tunnel || e.bridge || e.length < 14) continue;
    for (const direction of [1, -1] as const) {
      if ((direction === 1 ? e.lanesForward : e.lanesBackward) < 1) continue;
      const lane: LanePosition = { edge: id, direction, lane: 0, s: e.length / 2 }, p = roads.sample(lane), distance = Math.hypot(p.x - x, p.z - z);
      if (distance < near || distance > far) continue;
      out.push({ lane, at: [p.x, p.y + 0.05, p.z], yaw: p.yaw, distance, rank: Math.abs(distance - 170) + (e.class === 'service' || e.class === 'living' ? 120 : 0) });
    }
  }
  return out.sort((a, b) => a.rank - b.rank);
}

export class Bring {
  readonly vehicle: Vehicle;
  handle: DriverHandle;
  /** Where it will stop. */
  readonly kerb: Vec3;
  /** We put it into the world, so we take it out again. */
  readonly ours: boolean;
  readonly #ctx: GameContext;
  readonly #style: DrivingStyle;
  readonly #drivers: DriverService;
  #time = 0;
  #helped = 0;

  constructor(ctx: GameContext, drivers: DriverService, vehicle: Vehicle, kerb: Vec3, ours: boolean, style: DrivingStyle, archetype?: string) {
    this.#ctx = ctx;
    this.vehicle = vehicle;
    this.kerb = kerb;
    this.ours = ours;
    this.#style = style;
    this.#drivers = drivers;
    this.handle = drivers.drive(vehicle, { to: kerb, style }, archetype ? { archetype } : undefined);
  }

  /** Null when no road leads to the player. `wanted` = a vehicle that is already on the street. */
  static async call(ctx: GameContext, id: string, o: { style: DrivingStyle; archetype?: string; wanted?: Vehicle | null }): Promise<Bring | null> {
    const { services } = ctx, player = services.tryGet('player'), roads = services.tryGet('roads'), vehicles = services.tryGet('vehicles'), drivers = services.tryGet('drivers');
    if (!player || !roads || !vehicles || !drivers) return null;
    const { x, z } = player.position, hit = roads.nearest(x, z, { mode: 'car', maxDistance: 160 });
    if (!hit) return null;
    const kerb: Vec3 = [hit.point[0], hit.point[1], hit.point[2]];
    if (o.wanted) return new Bring(ctx, drivers, o.wanted, kerb, false, o.style);
    const free = starts(roads, x, z).filter((s) => !vehicles.nearest(s.at[0], s.at[2], 7)).slice(0, 14), first = free[0];
    if (!first) return null;
    const vehicle = await vehicles.spawn(id, { position: first.at, yaw: first.yaw, mode: 'kinematic', tags: ['mission'] }), bring = new Bring(ctx, drivers, vehicle, kerb, true, o.style, o.archetype);
    if (bring.#way > SHORT && bring.#shortest(free, SHORT) > LONGEST) {
      bring.handle.release();
      vehicles.despawn(vehicle);
      return null;
    }
    return bring;
  }

  /** Metres by road, one-way streets and forbidden turns included. */
  get #way(): number {
    return this.handle.remaining;
  }

  /**
   * One-way streets can make the nearest lane the longest way, and only the driver knows. So he tries the places one after
   * the other until one is `enough` metres away or less, and starts from the best. Returns its way.
   */
  #shortest(places: readonly Start[], enough: number): number {
    let best: Start | null = null, way = Infinity, at: Start | null = null;
    const from = (s: Start): void => {
      this.handle.release();
      this.vehicle.place(s.at, s.yaw);
      this.handle = this.#drivers.drive(this.vehicle, { to: this.kerb, style: this.#style });
      at = s;
    };
    for (const s of places) {
      from(s);
      if (this.#way >= way) continue;
      best = s;
      way = this.#way;
      if (way <= enough) break;
    }
    if (best && best !== at) from(best);
    return way;
  }

  get distance(): number {
    const p = this.#ctx.services.tryGet('player')?.position, v = this.vehicle.position;
    return p ? Math.hypot(p.x - v.x, p.z - v.z) : Infinity;
  }

  /** Seconds until it is here, about. */
  get eta(): number {
    const way = Number.isFinite(this.handle.remaining) ? this.handle.remaining : this.distance * 1.4;
    return Math.max(4, way / 8);
  }

  /** `here` = it stands at the kerb, `lost` = it does not exist any more. */
  update(dt: number): 'coming' | 'here' | 'lost' {
    const { vehicle: v, handle, kerb } = this;
    this.#time += dt;
    if (!v.alive || !this.#ctx.services.tryGet('vehicles')?.all.has(v)) return 'lost';
    const left = Math.hypot(v.position.x - kerb[0], v.position.z - kerb[2]);
    if (Math.abs(v.speed) < 0.8 && (handle.state === 'arrived' || left < 14 || this.distance < 11)) return 'here';
    if (handle.state === 'stuck' || this.#time > PATIENCE * (this.#helped + 1)) this.#help();
    return 'coming';
  }

  /** Stuck behind a delivery van: goes on from the last corner before the player. */
  #help(): void {
    const { services } = this.#ctx, roads = services.tryGet('roads'), p = services.tryGet('player')?.position;
    this.#helped++;
    this.#time = Math.max(this.#time, PATIENCE * this.#helped);
    if (!roads || !p) return;
    const near = starts(roads, p.x, p.z, 28, 120).slice(0, 14);
    // Close enough to come by itself, or in plain sight.
    if (this.#way > 120 && this.distance > 45) this.#shortest(near, 90);
    else if (this.handle.state === 'stuck' && near[0]) this.#shortest([near[0]], 0);
  }

  /** Joins the traffic; the world forgets it when it is far away. */
  leave(): void {
    const { services } = this.#ctx, { vehicle, handle, ours } = this;
    if (!vehicle.alive) return void handle.release();
    handle.setTask({ style: 'normal' });
    const timer = setInterval(() => {
      const vehicles = services.tryGet('vehicles');
      if (vehicles?.all.has(vehicle) && this.distance < 240 && vehicle.alive) return;
      clearInterval(timer);
      handle.release();
      if (ours && vehicles?.all.has(vehicle) && services.tryGet('player')?.vehicle !== vehicle) vehicles.despawn(vehicle);
    }, 2000);
  }
}
