import type { LightHandle, LightService, RoadGraphService, TileKey, Unsubscribe, Vec3, WorldService } from '@contracts';
import type { AuthoredProp } from '@contracts/ext/street-props.ts';
import type { SignalService } from '@contracts/ext/roads.ts';
import type { SpotService, WorldSpot } from '@contracts/ext/spots.ts';
import { headingToYaw } from '@core';
import { TILE_SIZE } from '@kit/world/index.ts';
import type { LiveTile, PropField } from './prop-field.ts';

/** Props of the district files, by tile. */
export function authoredProps(world: WorldService): Map<TileKey, AuthoredProp[]> {
  const out = new Map<TileKey, AuthoredProp[]>();
  for (const d of world.districts.values()) for (const p of d.props ?? []) {
    const { x, z } = world.toLocal(p.at), yaw = headingToYaw(p.headingDeg ?? 0), { count, spacing } = p.row ?? { count: 1, spacing: 0 };
    for (let i = 0; i < count; i++) {
      const px = x + Math.cos(yaw) * spacing * i, pz = z - Math.sin(yaw) * spacing * i, key: TileKey = `${Math.floor(px / TILE_SIZE)}_${Math.floor(pz / TILE_SIZE)}`;
      out.set(key, [...(out.get(key) ?? []), { prop: p.prop, x: px, z: pz, yaw, y: p.y ?? 0, scale: p.scale ?? 1 }]);
    }
  }
  return out;
}

/** A point of a prop in the world. */
function toWorld({ props: { place } }: LiveTile, prop: number, [u, y, v]: Vec3): Vec3 {
  const o = prop * 5, k = place[o + 4]!, c = Math.cos(place[o + 3]!) * k, s = Math.sin(place[o + 3]!) * k;
  return [place[o]! + u * c + v * s, place[o + 1]! + y * k, place[o + 2]! - u * s + v * c];
}

/** Tells the `lights` service about every lamp of a tile. */
export class TileLights {
  readonly #of = new Map<LiveTile, Map<number, LightHandle[]>>();

  add(tile: LiveTile, field: PropField, lights: LightService, from: number, to: number): void {
    let own = this.#of.get(tile);
    if (!own) this.#of.set(tile, (own = new Map()));
    for (let i = from; i < Math.min(to, tile.props.count); i++) {
      const list = field.pool(tile, i)?.shape.lights;
      if (!list?.length) continue;
      const yaw = tile.props.place[i * 5 + 3]!, c = Math.cos(yaw), s = Math.sin(yaw);
      own.set(i, list.map((l) => lights.add({ ...l, position: toWorld(tile, i, l.position), direction: l.direction && [l.direction[0] * c + l.direction[2] * s, l.direction[1], l.direction[2] * c - l.direction[0] * s] })));
    }
  }

  /** The lamp of a fallen post goes out. */
  switch(tile: LiveTile, prop: number, on: boolean): void {
    for (const l of this.#of.get(tile)?.get(prop) ?? []) l.visible = on;
  }

  remove(tile: LiveTile): void {
    for (const list of this.#of.get(tile)?.values() ?? []) for (const l of list) l.remove();
    this.#of.delete(tile);
  }
}

/** Seats, bins, cash machines of a tile for everybody who looks for one. */
export function announce(tile: LiveTile, field: PropField, spots: SpotService): Unsubscribe {
  const out: WorldSpot[] = [];
  for (let i = 0; i < tile.props.count; i++) {
    const shape = field.pool(tile, i)?.shape;
    for (const s of shape?.spots ?? []) {
      const kind = shape!.kind.replace(/[#:].*$/, '').replace('@', '');
      out.push({ kind: s.kind ?? 'seat', position: toWorld(tile, i, s.position), yaw: tile.props.place[i * 5 + 3]! + s.yaw, pose: s.pose, tags: [/cafe|restaurant|tea-house/.test(kind) ? 'cafe' : /bench/.test(kind) ? 'bench' : kind] });
    }
  }
  return out.length ? spots.add(out) : () => {};
}

/** Reads the state of the junctions; true when a light of the tile changed. Without `roads` the lights change by the clock. */
export function readSignals(tile: LiveTile, roads: RoadGraphService | undefined, service: SignalService | undefined, seconds: number): boolean {
  const { signals, place } = tile.props;
  let changed = false;
  for (let i = 0; i < signals.length; i += 4) {
    const prop = signals[i]!, edge = signals[i + 1]!, state = roads?.signal(edge, signals[i + 2] ? 1 : -1) ?? clock(edge, seconds);
    const walk = signals[i + 3] ? service?.crossing(place[prop * 5]!, place[prop * 5 + 2]!) ?? 'none' : 'none';
    // 0 red, 1 yellow, 2 green, as in `LIT`. People walk while the cars stand.
    const next = signals[i + 3] ? (walk === 'none' ? state === 'red' : walk !== 'wait') ? 2 : 0 : state === 'green' ? 2 : state === 'yellow' ? 1 : state === 'red' ? 0 : 1;
    if (tile.state[prop] === next) continue;
    tile.state[prop] = next;
    changed = true;
  }
  return changed;
}

function clock(edge: number, seconds: number): 'red' | 'yellow' | 'green' {
  const t = (seconds + (edge % 2) * 22) % 44;
  return t < 19 ? 'green' : t < 22 ? 'yellow' : 'red';
}
