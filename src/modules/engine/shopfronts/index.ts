import type { DataArrayTexture, Material, Mesh } from 'three/webgpu';
import '@contracts/ext/shops.ts';
import type { EnvironmentService, GameModule, JobService, RenderService, ServiceRegistry, TileView, Unsubscribe, WorldService } from '@contracts';
import type { ShopCard, ShopfrontInput } from '@contracts/ext/shopfronts.ts';
import { styleBook } from '@kit/facade/index.ts';
import { globals } from '@kit/render/index.ts';
import { clock, frontMaterial } from './front-material.ts';
import { ledMaterial } from './led-material.ts';
import { frontMeshes, pictureTexture } from './meshes.ts';
import { SignRing } from './sign-ring.ts';
import { spillMaterial } from './spill-material.ts';

let services: ServiceRegistry, render: RenderService, world: WorldService, jobs: JobService, environment: EnvironmentService | undefined;
let pictures: DataArrayTexture, fronts: Material, spill: Material, leds: Material, ring: SignRing;
/** Light on the pavement of every near tile; only drawn at night. */
const carpets = new Set<Mesh>();
let cards: readonly ShopCard[] | null = null;
let off: Unsubscribe[] = [], shown = 0, wait = 0;

/** What the worker has to know: kinds of shop, and the name of every shop the map knows. */
function inputOf({ data, source }: TileView): ShopfrontInput {
  const shops = services.tryGet('shops'), hoods = world.index.neighbourhoods;
  if (!cards && shops) cards = [...shops.types.values()].filter((t) => t.poiTypes.length).map(({ id, names, sign, opens, closes, outdoorSeats }) => ({ id, names, sign, opens, closes, terrace: outdoorSeats ?? false }));
  const mapped = shops ? data.pois.flatMap((p, poi) => {
    const card = p.building < 0 ? null : shops.identify(p);
    return card ? [{ poi, type: card.type, name: card.name }] : [];
  }) : [];
  // Like the `shops` module: a named place of the district file takes over the shop next to it.
  for (const d of world.districts.values()) for (const place of d.places ?? []) {
    if (!place.shop || place.interior) continue;
    const at = world.toLocal(place.at), near = mapped.find((m) => m.type === place.shop && Math.hypot(data.pois[m.poi]!.x - at.x, data.pois[m.poi]!.z - at.z) < 14);
    if (near) near.name = place.name.tr;
  }
  const places = Object.fromEntries([...new Set(data.buildings.neighbourhood)].map((n) => [n, `${hoods[n]?.municipality ?? ''}/${hoods[n]?.name ?? ''}`]));
  return { source, styles: styleBook(data.buildings, source.districts, hoods), places, cards: cards ?? [], mapped };
}

async function build(view: TileView): Promise<void> {
  const input = inputOf(view), { signal, priority = 25 } = view, { fronts: rows, low, high } = await jobs.run('shopfronts/tile', input, { priority, signal });
  if (!rows.length || signal.aborted) return;
  await jobs.main(() => {
    const [mesh, light] = frontMeshes(rows, low, high, fronts, spill), n = rows.length / 24;
    shown += n;
    view.group.add(mesh, light);
    mesh.updateMatrixWorld(true);
    light.updateMatrixWorld(true);
    carpets.add(light);
    view.onDispose(() => {
      shown -= n;
      mesh.removeFromParent();
      light.removeFromParent();
      carpets.delete(light);
      mesh.geometry.dispose();
    });
  }, { priority, signal });
  ring.add(view, input);
}

export default {
  runsWhilePaused: true,

  async init(ctx) {
    services = ctx.services;
    render = services.get('render');
    world = services.get('world');
    jobs = services.get('jobs');
    environment = services.tryGet('environment');
    const { level } = render.quality;
    pictures = pictureTexture(await jobs.run('shopfronts/windows', { scale: level === 'high' || level === 'ultra' ? 1 : 0.5 }, { priority: 150 }));
    fronts = frontMaterial(pictures);
    spill = spillMaterial();
    leds = ledMaterial();
    ring = new SignRing(jobs, leds, services.tryGet('lights'), services.tryGet('physics'));
    ring.scale = 0.5 + 0.5 * render.quality.density;
    off = [
      world.addLayer({ id: 'shopfronts', levels: ['near'], order: 22, build }),
      ctx.events.on('render:quality', ({ quality }) => (ring.scale = 0.5 + 0.5 * quality.density)),
      ctx.debug.value('Shop fronts', 'fronts', () => shown),
      ctx.debug.value('Shop fronts', 'signs', () => `${ring.signs} in ${ring.squares} squares, ${Math.round(ring.triangles / 1000)} K triangles`),
      ctx.debug.value('Shop fronts', 'texts', () => ring.texts),
    ];
  },

  lateUpdate(dt) {
    if ((wait -= dt) > 0) return;
    wait = 0.25;
    const { x, y, z } = render.camera.position, hour = environment?.timeOfDay ?? 12;
    ring.update(x, y, z);
    ring.setHour(hour);
    clock.value = hour;
    for (const light of carpets) light.visible = globals.night.value > 0.02;
  },

  dispose() {
    for (const fn of off) fn();
    off = [];
    fronts.dispose();
    spill.dispose();
    leds.dispose();
    ring.dispose();
    pictures.dispose();
    cards = null;
  },
} satisfies GameModule;
