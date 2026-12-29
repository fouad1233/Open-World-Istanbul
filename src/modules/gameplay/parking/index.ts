import type { GameContext, GameModule, TileKey, TileView, Unsubscribe, VehicleManifest } from '@contracts';
import '@contracts/ext/roads.ts';
import { damp, hash2 } from '@core';
import { MARK_KINDS } from '@kit/world/index.ts';
import { CarPark, rangeFor, type Parked } from './car-park.ts';
import { choose, makePalette, type Palette } from './palette.ts';
import { within } from '@kit/world/passage.ts';
import { baySlots, kerbSlots, rankSlots, type Ground, type Slot } from './slots.ts';

/** Streets measured per frame while a tile arrives. */
const STREETS = 14;
/** Factory colours of most cars in the city, for catalogue entries without a list. */
const COLORS = ['#f2f2ee', '#1c1e21', '#8d9196', '#b9bcc0', '#7c1f24', '#24406b'];

let ctx: GameContext;
let park: CarPark;
let off: Unsubscribe[] = [];
let cost = 0;
const palettes = new Map<string, Palette>();

export default {
  init(context) {
    ctx = context;
    const { services, events, debug } = ctx, world = services.get('world');
    park = new CarPark(ctx);
    off = [
      world.addLayer({ id: 'parking', levels: ['near', 'mid'], order: 61, build }),
      events.on('vehicle:mode', ({ vehicle, mode }) => {
        if (mode !== 'parked') park.touched(vehicle);
      }),
      events.on('vehicle:entered', ({ vehicle }) => park.touched(vehicle)),
      events.on('vehicle:despawned', ({ vehicle }) => park.forget(vehicle)),
    ];
    services.get('render').scene.add(park.copies.group);
    debug.value('Traffic', 'parked: places / shown / real / moved', () => `${park.total} / ${park.shown} / ${park.real} / ${park.moved}, ${park.copies.sets} sets`);
    debug.value('Traffic', 'parked: ms per frame', () => cost.toFixed(2));
  },

  update(dt) {
    const t = performance.now(), { services } = ctx, { camera, quality } = services.get('render'), player = services.tryGet('camera')?.mode === 'scripted' ? undefined : services.tryGet('player'), at = player?.position ?? camera.position, u = player?.vehicle?.velocity;
    park.update(dt, at, u ? Math.hypot(u.x, u.z) : 0, rangeFor(quality.density));
    cost = damp(cost, performance.now() - t, 1, dt);
  },

  dispose() {
    for (const undo of off) undo();
    off = [];
    park.dispose();
    palettes.clear();
  },
} satisfies GameModule;

/** Finds the places of a tile, a few streets per frame, and decides what stands there. */
async function build({ key, level, data, signal, onDispose }: TileView): Promise<void> {
  // Pictures reach some 260 m: the ring of near tiles covers that, the others only wait.
  if (level !== 'near') return;
  const { services } = ctx, roads = services.get('roads'), world = services.get('world'), jobs = services.get('jobs'), slots: Slot[] = [], fixed: Parked[] = [];
  const ground: Ground = { at: (x, z) => world.groundAt(x, z).id, height: (x, z, top) => world.surfaceHeight(x, z, top) };
  const life = world.districtAt(data.x + 256, data.z + 256)?.life, share = life?.parkedCars ?? 1, avoid: Array<{ x: number; z: number; r: number }> = [], ZEBRA = MARK_KINDS.indexOf('zebra');
  const { kind, start, xz, count } = data.marks;
  for (let i = 0; i < count; i++) {
    if (kind[i] !== ZEBRA) continue;
    for (let v = start[i]; v < start[i + 1]; v++) avoid.push({ x: data.x + xz[v * 2], z: data.z + xz[v * 2 + 1], r: 5.5 });
  }
  // Nobody parks in a street that runs through a house.
  for (const { area, line } of data.gates ?? []) {
    const rings = area.map((r) => ({ x: r.filter((_, i) => i % 2 === 0), z: r.filter((_, i) => i % 2) }));
    for (let i = 0; i + 2 < line.length; i += 2) {
      const dx = line[i + 2] - line[i], dz = line[i + 3] - line[i + 1], n = Math.ceil(Math.hypot(dx, dz) / 3) || 1;
      for (let k = 0; k <= n; k++) if (within(rings, line[i] + (dx * k) / n, line[i + 1] + (dz * k) / n)) avoid.push({ x: data.x + line[i] + (dx * k) / n, z: data.z + line[i + 1] + (dz * k) / n, r: 5 });
    }
  }
  for (const p of data.pois) if (p.type === 'highway.bus_stop') avoid.push({ x: data.x + p.x, z: data.z + p.z, r: 15 });
  for (const p of data.pois) if (p.type === 'amenity.taxi') rankSlots(roads, data.x + p.x, data.z + p.z, ground, slots);
  for (const s of slots) avoid.push({ x: s.x, z: s.z, r: 5 });
  onDispose(() => park.remove(key));

  const edges = [...roads.edgesNear(data.x + 256, data.z + 256, 370)].filter((id) => roads.allows(id, 'car'));
  for (let i = 0; i < edges.length; i += STREETS) {
    await jobs.main(() => {
      for (const id of edges.slice(i, i + STREETS)) kerbSlots(roads, roads.edge(id), ground, share, avoid, slots);
    }, { priority: -5, signal });
    if (signal.aborted) return;
  }
  await jobs.main(() => baySlots(data.marks, data.x, data.z, ground, share, slots), { priority: -5, signal });
  if (signal.aborted) return;
  const { catalogue } = services.get('vehicles'), palette = paletteAt(data.x + 256, data.z + 256);
  // Streets that meet put cars into the same corner; the first one keeps the place.
  const kept: Slot[] = [], cells = new Map<number, Slot[]>();
  for (const s of slots) {
    if (Math.floor(s.x / 512) !== data.tx || Math.floor(s.z / 512) !== data.tz || crowded(cells, s)) continue;
    kept.push(s);
  }
  for (const s of kept) {
    const car = s.kind === 'taxi' ? catalogue.get('taxi') : choose(palette, s.dice, s.room);
    if (car) fixed.push(parked(s, car));
  }
  special(key, ground, fixed);
  park.add(key, fixed);
}

function crowded(cells: Map<number, Slot[]>, s: Slot): boolean {
  const i = Math.floor(s.x / 8), k = Math.floor(s.z / 8);
  for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) for (const o of cells.get(a * 4096 + b) ?? []) {
    const d = Math.hypot(o.x - s.x, o.z - s.z);
    if (d < 2.3 || (d < 4.6 && !(o.kind === 'bay' && s.kind === 'bay'))) return true;
  }
  const list = cells.get(i * 4096 + k);
  if (list) list.push(s);
  else cells.set(i * 4096 + k, [s]);
  return false;
}

/** Vehicles the districts put somewhere by hand. */
function special(key: TileKey, ground: Ground, out: Parked[]): void {
  const world = ctx.services.get('world'), { catalogue } = ctx.services.get('vehicles'), [tx, tz] = key.split('_').map(Number);
  for (const { vehicles } of world.districts.values()) {
    for (const v of vehicles ?? []) {
      const { x, z } = world.toLocal(v.at), car = catalogue.get(v.vehicle);
      // Trams on the rails of a line run by the timetable, see `trains`: a parked one would stand in their way.
      if (!car || car.kind === 'rail' || Math.floor(x / 512) !== tx || Math.floor(z / 512) !== tz || hash2(x, z, 31) > (v.chance ?? 1)) continue;
      const base = ground.height(x, z, 1e4), slot: Slot = { x, y: car.kind === 'boat' ? 0 : base + (v.y ?? 0), z, yaw: (-v.headingDeg * Math.PI) / 180, pitch: 0, roll: 0, room: 99, kind: 'spot', dice: hash2(x, z, 17) };
      out.push({ ...parked(slot, car), ...(v.color ? { color: v.color } : {}) });
    }
  }
}

function parked(s: Slot, car: VehicleManifest): Parked {
  const colors = car.colors.length ? car.colors : COLORS;
  return { ...s, car, color: colors[Math.floor(hash2(s.x, s.z, 29) * colors.length)], state: 'copy', vehicle: null };
}

function paletteAt(x: number, z: number): Palette {
  const { services } = ctx, district = services.get('world').districtAt(x, z), id = district?.id ?? '-';
  let palette = palettes.get(id);
  if (!palette) palettes.set(id, (palette = makePalette(services.get('vehicles').catalogue.values(), district?.life.vehicles, /bebek|nisantasi|etiler|levent/.test(id) ? 1 : 0)));
  return palette;
}
