import type { GameContext, LocalText, ShopType, Vec3, Vehicle, VehicleManifest, WorldService } from '@contracts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import type { Icons } from '../panel/icons.ts';
import type { ShopCamera } from '../panel/shop-camera.ts';
import type { Desk, Offer } from './types.ts';

interface Berth {
  position: Vec3;
  yaw: number;
}

/** At the kerb of the nearest street, looking down the road. */
function kerb(ctx: GameContext, [x, , z]: Vec3): Berth | null {
  const hit = ctx.services.tryGet('roads')?.nearest(x, z, { mode: 'car', maxDistance: 90 });
  if (!hit) return null;
  const { point: p } = hit, { points } = hit.edge;
  let best = 0, near = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const d = Math.hypot((points[i]![0] + points[i + 1]![0]) / 2 - p[0], (points[i]![2] + points[i + 1]![2]) / 2 - p[2]);
    if (d < near) [best, near] = [i, d];
  }
  const a = points[best]!, b = points[best + 1] ?? a, length = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, dx = (b[0] - a[0]) / length, dz = (b[2] - a[2]) / length;
  // To the right of the middle, on the side of the traffic.
  const out = Math.max(0, hit.edge.width / 2 - 1.3);
  return { position: [p[0] - dz * out, p[1] + 0.05, p[2] + dx * out], yaw: Math.atan2(-dx, -dz) };
}

/** First deep water around the shop. */
export function berth(world: Pick<WorldService, 'isWater' | 'waterDepth'>, [x, , z]: Vec3, reach = 700): Berth | null {
  for (let r = 12; r < reach; r += r < 80 ? 6 : 16) for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    if (!world.isWater(px, pz) || world.waterDepth(px, pz) < 1.6) continue;
    const qx = px + Math.sin(a) * 6, qz = pz + Math.cos(a) * 6;
    if (world.isWater(qx, qz)) return { position: [qx, 0.1, qz], yaw: a + Math.PI / 2 };
  }
  return null;
}

const HORSES = (m: VehicleManifest): LocalText => ({ tr: m.description.tr, en: m.description.en });

/** Cars, motorcycles and boats of the catalogue. The one the player looks at stands outside; paid, it is theirs. */
export class DealerDesk implements Desk {
  readonly #ctx: GameContext;
  readonly #type: ShopType;
  readonly #icons: Icons;
  readonly #camera: ShopCamera;
  readonly #place: Berth | null;
  #model: Vehicle | null = null;
  #wanted = '';
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(ctx: GameContext, type: ShopType, site: ShopSite, icons: Icons, camera: ShopCamera) {
    this.#ctx = ctx;
    this.#type = type;
    this.#icons = icons;
    this.#camera = camera;
    const world = ctx.services.tryGet('world');
    this.#place = type.vehicles?.includes('boat') ? world && berth(world, site.position) || null : kerb(ctx, site.position);
  }

  offers(): Offer[] {
    const vehicles = this.#ctx.services.tryGet('vehicles');
    const sold = [...(vehicles?.catalogue.values() ?? [])].filter((m) => m.price > 0 && this.#type.vehicles?.includes(m.kind) && !['bus', 'truck', 'ferry', 'taxi', 'police'].includes(m.class) && m.dimensions.length < 16);
    return sold.sort((a, b) => a.price - b.price).map((m): Offer => ({
      id: m.id, name: { tr: `${m.make} ${m.model}`, en: `${m.make} ${m.model}` }, about: HORSES(m), svg: this.#icons.draw(m.kind === 'boat' ? 'boat' : m.kind === 'bike' ? 'scooter' : m.class === 'super' || m.class === 'sports' ? 'sports-car' : 'car'),
      price: m.price, reason: `vehicle:${m.id}`, colors: m.colors, haggle: true, verb: { tr: 'Anahtarı ver', en: 'Give me the keys' },
      facts: [{ tr: `${m.dimensions.length.toFixed(1).replace('.', ',')} m`, en: `${m.dimensions.length.toFixed(1)} m` }],
      blocked: () => (this.#place ? null : { tr: 'Yakında indirecek yer yok.', en: 'No room to deliver it here.' }),
      show: (color) => this.#show(m, color),
      give: (_, color) => this.#sell(m, color),
    }));
  }

  #show(m: VehicleManifest, color: string | null): void {
    if (!this.#place) return;
    clearTimeout(this.#timer);
    if (this.#model?.def.id === m.id) {
      if (color) this.#model.paint(color);
      return;
    }
    const { position: [x, y, z], yaw } = this.#place;
    this.#camera.frame({ x, y: y + m.dimensions.height * 0.45, z }, yaw + 0.7, Math.max(4.5, m.dimensions.length * 1.35));
    this.#wanted = m.id;
    this.#timer = setTimeout(() => void this.#bring(m, color), 260);
  }

  async #bring(m: VehicleManifest, color: string | null): Promise<Vehicle | null> {
    const vehicles = this.#ctx.services.tryGet('vehicles');
    if (!vehicles || !this.#place) return null;
    this.#remove();
    try {
      const v = await vehicles.spawn(m.id, { position: this.#place.position, yaw: this.#place.yaw, mode: m.kind === 'boat' ? 'dynamic' : 'parked', color: color ?? m.colors[0], tags: ['owned', 'mission'] });
      // Meanwhile the player looks at another one.
      if (this.#wanted !== m.id) {
        vehicles.despawn(v);
        return null;
      }
      this.#model = v;
      return v;
    } catch (error) {
      this.#ctx.log('shops').warn(`${m.id} could not be shown`, error);
      return null;
    }
  }

  async #sell(m: VehicleManifest, color: string | null): Promise<boolean> {
    clearTimeout(this.#timer);
    this.#wanted = m.id;
    const v = this.#model?.def.id === m.id ? this.#model : await this.#bring(m, color);
    if (!v) return false;
    if (color) v.paint(color);
    v.locked = false;
    this.#model = null;
    this.#wanted = '';
    return true;
  }

  #remove(): void {
    if (this.#model) this.#ctx.services.tryGet('vehicles')?.despawn(this.#model);
    this.#model = null;
  }

  close(): void {
    clearTimeout(this.#timer);
    this.#wanted = '';
    this.#remove();
    this.#camera.release();
  }
}
