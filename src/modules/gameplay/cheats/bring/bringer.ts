import type { GameContext, LocalText, RailKind, Vehicle, VehicleManifest, VehicleService, Vec3 } from '@contracts';
import type { VehicleWish } from '@contracts/ext/cheats.ts';
import { cityGround } from './ground.ts';
import { placeOnLand, placeOnWater, whereabouts } from './places.ts';

/** Vehicles that came out of nowhere and are still there; the oldest one far away leaves for a new one. */
const MOST = 10, FAR = 60;
const FLIGHT_HEIGHT = 260;

const excuse = (tr: string, en: string): { excuse: LocalText } => ({ excuse: { tr, en } });

/** The best entry of the catalogue; every further wish brings the next one that fits. */
export function choose(catalogue: Iterable<VehicleManifest>, wish: VehicleWish, turn: number): VehicleManifest | null {
  const all = [...catalogue];
  for (const id of wish.ids ?? []) {
    const exact = all.find((v) => v.id === id);
    if (exact) return exact;
  }
  const fits = [
    all.filter((v) => wish.tags?.some((t) => v.tags?.includes(t))), all.filter((v) => wish.classes?.includes(v.class)), all.filter((v) => wish.kinds?.includes(v.kind)),
  ].find((l) => l.length);
  return fits ? fits[turn % fits.length]! : null;
}

export class Bringer {
  readonly #ctx: GameContext;
  readonly #brought: Vehicle[] = [];
  readonly #turns = new Map<string, number>();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  async bring(wish: VehicleWish): Promise<void> {
    const { services, events } = this.#ctx, vehicles = services.tryGet('vehicles'), player = services.tryGet('player');
    if (!vehicles || !player) throw excuse('Araçlar henüz şehre gelmedi.', 'There are no vehicles in town yet.');
    const key = JSON.stringify(wish), turn = this.#turns.get(key) ?? 0, v = choose(vehicles.catalogue.values(), wish, turn);
    if (!v) throw excuse('Bu araç daha galeriye gelmedi, yolda.', 'This vehicle is not in the showroom yet. It is on its way.');
    this.#turns.set(key, turn + 1);
    if (services.tryGet('interiors')?.current) throw excuse('İçeride olmaz, önce dışarı çık.', 'Not indoors. Step outside first.');
    if (v.kind === 'plane') await this.#inTheAir(vehicles, v);
    else if (v.kind === 'rail') await this.#onRails(vehicles, v);
    else {
      const p = player.position, look = services.tryGet('camera')?.yaw ?? player.yaw, size = v.dimensions, ground = cityGround(this.#ctx, p.y);
      const place = v.kind === 'boat' ? placeOnWater(ground, p, look, size, await this.#draft(vehicles, v)) : placeOnLand(ground, p, look, size);
      if (!place) {
        throw v.kind === 'boat' ? excuse('Yakında ona yetecek kadar su yok.', 'No water nearby that is deep enough.') : excuse('Burası dar, buraya sığmaz. Biraz açıklığa çık.', 'It does not fit here. Find some open space.');
      }
      this.#keep(vehicles, await vehicles.spawn(v.id, { position: [place.x, place.y, place.z], yaw: place.yaw, mode: 'dynamic', tags: ['owned'] }));
      if (place.distance < 40) return;
      const where = whereabouts(p, place);
      services.tryGet('map')?.setWaypoint({ x: place.x, z: place.z });
      events.emit('ui:help', { text: { tr: `${v.model} seni bekliyor: ${where.tr}.`, en: `${v.model} is waiting for you: ${where.en}.` }, seconds: 7 });
    }
  }

  async #draft(vehicles: VehicleService, v: VehicleManifest): Promise<number> {
    const { physics } = await vehicles.load(v.id);
    return physics.type === 'boat' ? physics.draft : 1;
  }

  /** Already flying, with the player at the controls: there is no runway in the middle of the city. */
  async #inTheAir(vehicles: VehicleService, v: VehicleManifest): Promise<void> {
    const { services } = this.#ctx, player = services.tryGet('player')!, world = services.tryGet('world'), look = services.tryGet('camera')?.yaw ?? player.yaw;
    const { x, z } = player.position, height = Math.max(player.position.y, world?.surfaceHeight(x, z) ?? 0) + FLIGHT_HEIGHT;
    const { physics } = await vehicles.load(v.id), speed = physics.type === 'plane' ? Math.max((physics.stallSpeedKmh / 3.6) * 1.7, (physics.topSpeedKmh / 3.6) * 0.6) : 60;
    if (player.vehicle) vehicles.leave(player);
    const position: Vec3 = [x, height, z], plane = await vehicles.spawn(v.id, { position, yaw: look, mode: 'dynamic', tags: ['owned'] });
    this.#keep(vehicles, plane);
    if (!player.enterVehicle(plane, 'driver')) throw excuse('Pilot koltuğuna oturamadın.', 'You could not take the pilot seat.');
    plane.engineOn = true;
    plane.controls.throttle = 1;
    plane.body.setLinvel({ x: -Math.sin(look) * speed, y: 0, z: -Math.cos(look) * speed }, true);
  }

  async #onRails(vehicles: VehicleService, v: VehicleManifest): Promise<void> {
    const { services, events } = this.#ctx, rails = services.tryGet('rails'), { position: p } = services.tryGet('player')!;
    if (!rails) throw excuse('Raylar henüz döşenmedi.', 'The rails have not been laid yet.');
    const kinds: readonly RailKind[] = v.class === 'metro' ? ['metro'] : v.tags?.includes('istiklal') ? ['nostalgic-tram', 'tram'] : v.class === 'tram' ? ['tram', 'nostalgic-tram'] : ['rail'];
    let best = { d: Infinity, line: '', s: 0 };
    for (const line of rails.lines.values()) {
      if (!kinds.includes(line.kind)) continue;
      for (let s = 0; s < line.length; s += 10) {
        const at = rails.sample(line.id, s), d = Math.hypot(at.x - p.x, at.z - p.z);
        if (d < best.d) best = { d, line: line.id, s };
      }
    }
    if (best.d > 3000) throw excuse('Yakında ray yok.', 'There are no rails nearby.');
    const at = rails.sample(best.line, best.s);
    this.#keep(vehicles, await vehicles.spawn(v.id, { position: [at.x, at.y, at.z], yaw: at.yaw, tags: ['owned'] }));
    if (best.d < 40) return;
    const where = whereabouts(p, at);
    events.emit('ui:help', { text: { tr: `${v.model} rayların üstünde: ${where.tr}.`, en: `${v.model} is on the rails: ${where.en}.` }, seconds: 7 });
  }

  #keep(vehicles: VehicleService, v: Vehicle): void {
    const list = this.#brought, p = this.#ctx.services.tryGet('player')!.position;
    list.push(v);
    for (let i = list.length - 1; i >= 0; i--) if (!vehicles.all.has(list[i]!)) list.splice(i, 1);
    if (list.length <= MOST) return;
    const old = list.findIndex((o) => o.occupants.size === 0 && Math.hypot(o.position.x - p.x, o.position.z - p.z) > FAR);
    if (old >= 0) vehicles.despawn(list.splice(old, 1)[0]!);
  }
}
