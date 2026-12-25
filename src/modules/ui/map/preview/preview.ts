/**
 * The map without the game: real files, real screen modules, a player made of numbers.
 * `?at=lat,lon&yaw=0.4&speed=20&night&seen=all&open&scale=3&to=lat,lon&search=galata&select&device=touch&list`
 * `?sheet=lat,lon,scale,day;lat,lon,scale,night;...` puts many views into one picture, `?radars=lat,lon,yaw,speed,altitude,theme;...` radars.
 * `preview.views([...])` and `preview.radars([...])` give the same pictures to `--eval`.
 */
import type { Blip, GameContext, GameModule, InputService, LatLon, ModuleManifest, ServiceMap, WorldPack } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import { openFar } from '@kit/world';
import { mapForPreview } from '../index.ts';
import pack from '../../../../../worlds/istanbul/world.json';

const manifests = import.meta.glob<ModuleManifest>('/src/modules/{ui,engine}/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/{ui,engine}/*/index.ts');
const districts = import.meta.glob<{ id: string }>('/src/content/districts/*/district.json', { eager: true, import: 'default' });
const q = new URLSearchParams(location.search), PACK = pack as unknown as WorldPack;
const local = ([lat, lon]: LatLon): { x: number; z: number } => ({ x: (lon - PACK.origin[1]) * PACK.metresPerDegree.lon, z: -(lat - PACK.origin[0]) * PACK.metresPerDegree.lat });
const point = (text: string | null, other: LatLon): LatLon => (text ? (text.split(',').map(Number) as unknown as LatLon) : other);

const here = local(point(q.get('at'), [41.0369, 28.9851]));
const player = { kind: 'player', id: 1, position: { x: here.x, y: 40, z: here.z }, velocity: { x: Number(q.get('speed') ?? 0), y: 0, z: 0 }, yaw: Number(q.get('heading') ?? q.get('yaw') ?? 0), mode: 'foot', vehicle: null as unknown, health: 100, maxHealth: 100, armor: 40, stamina: 1, hunger: 0.2, teleport: () => new Promise<void>((r) => setTimeout(r, 1500)), lock: () => () => {} };
const environment = { night: q.has('night') ? 1 : 0, timeOfDay: 14, setTime() {} };
const camera = { mode: 'follow', yaw: Number(q.get('yaw') ?? 0), pitch: 0, release() {}, shake() {} };
const wanted = { level: Number(q.get('wanted') ?? 0) };

const module: GameModule = {
  async init(ctx: GameContext) {
    const base = new URL(`worlds/${PACK.id}/`, document.baseURI), get = (f: string): Promise<Response> => fetch(new URL(f, base));
    const [far, index] = await Promise.all([get('far.owc').then((r) => r.arrayBuffer()).then(openFar), get('index.json').then((r) => r.json())]);
    const list = new Map(Object.values(districts).map((d) => [d.id, d]));
    const world = { pack: PACK, far, index, districts: list, districtAt: () => null, groundHeight: () => 40, toLocal: local, toLatLon: (x: number, z: number) => [PACK.origin[0] - z / PACK.metresPerDegree.lat, PACK.origin[1] + x / PACK.metresPerDegree.lon] };
    const economy = { money: 12500, spend: () => true, earn() {} };
    for (const [name, service] of Object.entries({ world, player, environment, camera, wanted, economy })) ctx.services.provide(name as keyof ServiceMap, service as never);
  },
};
const fake: ModuleSource = { manifest: { id: 'fakes', layer: 'engine', title: { tr: 'Sahte', en: 'Fake' }, summary: '', order: 0, provides: ['world', 'player', 'environment', 'camera', 'wanted', 'economy'] }, load: () => Promise.resolve({ default: module }) };
const mine = ['input', 'ui', 'hud', 'menus', 'loading', 'map'], params = new URLSearchParams('play&shot');
const kernel = new Kernel([fake, ...Object.entries(manifests).filter(([, m]) => mine.includes(m.id)).map(([path, manifest]) => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }))], { params });
await kernel.boot();
kernel.run();
const { services, settings } = kernel, wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
if (q.has('lang')) settings.set('language', q.get('lang') as 'tr' | 'en');
const live = kernel.reports.get('map')!, map = services.get('map');
const blips: Blip[] = [
  { position: { x: here.x + 60, y: 40, z: here.z - 45 }, icon: 'cafe', label: { tr: 'Çınaraltı Çay Bahçesi', en: 'Çınaraltı Tea Garden' } },
  { position: { x: here.x - 50, y: 58, z: here.z - 20 }, icon: 'food', label: { tr: 'Köfteci Salih', en: 'Köfteci Salih' } },
  { position: { x: here.x + 900, y: 0, z: here.z - 1500 }, icon: 'mission', sticky: true, label: { tr: 'Fikret Abi', en: 'Fikret Abi' } },
  { position: { x: here.x - 1200, y: 0, z: here.z + 700 }, icon: 'home', sticky: true, label: { tr: 'Cihangir’deki evin', en: 'Your Cihangir flat' } },
];
for (const b of blips) map.addBlip(b);
if (q.has('to')) map.setWaypoint(local(point(q.get('to'), [41.02, 28.97])));

const inner = mapForPreview();
const { atlas, discovery } = inner.parts;
if (q.get('seen') === 'all') discovery.neighbourhoods.forEach((n) => n && discovery.visit(n.x, n.z, 60));
else if (q.has('seen')) discovery.neighbourhoods.forEach((n) => n && q.get('seen')!.split(',').includes(n.municipality) && discovery.visit(n.x, n.z, 300));
/** Until nothing is missing any more, or half a minute. */
const settle = async (): Promise<void> => {
  await wait(250);
  for (let i = 0; i < 150 && !atlas.complete; i++) await wait(200);
  await wait(250);
};
const copy = (from: HTMLCanvasElement): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = from.width;
  c.height = from.height;
  c.getContext('2d')!.drawImage(from, 0, 0);
  return c;
};
type View = readonly [lat: number, lon: number, scale: number, theme: string];
type RadarView = readonly [lat: number, lon: number, yaw: number, speed: number, altitude: number, theme: string];
/** The map picture of every view, drawn by the open page. */
async function views(list: readonly View[]): Promise<HTMLCanvasElement[]> {
  const page = inner.open(), out: HTMLCanvasElement[] = [];
  await wait(300);
  for (const [lat, lon, scale, theme] of list) {
    environment.night = theme === 'night' ? 1 : 0;
    const { x, z } = local([lat, lon]);
    page.show(x, z, scale);
    await settle();
    out.push(copy(page.root.querySelector('canvas')!));
  }
  return out;
}
async function radars(list: readonly RadarView[]): Promise<HTMLCanvasElement[]> {
  const out: HTMLCanvasElement[] = [];
  for (const [lat, lon, yaw, speed, altitude, theme] of list) {
    Object.assign(player.position, local([lat, lon]), { y: 40 + altitude });
    player.velocity.x = speed;
    player.mode = altitude > 0 ? 'parachute' : 'foot';
    camera.yaw = player.yaw = yaw;
    environment.night = theme === 'night' ? 1 : 0;
    // The scale follows the speed slowly.
    await wait(3000);
    await settle();
    out.push(copy(document.querySelector<HTMLCanvasElement>('.map-radar canvas')!));
  }
  return out;
}
const parse = (name: string): never[] => (q.get(name)?.split(';') ?? []).map((v) => v.split(',').map((t) => (Number.isNaN(Number(t)) ? t : Number(t)))) as never[];
const pictures = [...(q.has('radars') ? await radars(parse('radars')) : []), ...(q.has('sheet') ? await views(parse('sheet')) : [])];
if (pictures.length) {
  const box = document.createElement('div');
  box.id = 'sheet';
  box.style.gridTemplateColumns = `repeat(${Math.ceil(Math.sqrt(pictures.length))}, 1fr)`;
  box.style.gridAutoRows = 'minmax(0, 1fr)';
  box.append(...pictures);
  document.body.append(box);
} else if (q.has('open')) {
  const page = inner.open();
  await wait(300);
  if (q.has('scale')) page.show(here.x, here.z, Number(q.get('scale')));
  if (q.has('select')) page.root.querySelector('canvas')!.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
  if (q.has('search')) {
    const field = page.root.querySelector('input')!;
    field.value = q.get('search')!;
    field.dispatchEvent(new Event('input'));
  }
  if (q.has('list')) page.root.querySelector<HTMLElement>('.map-tool:last-child')!.click();
  await settle();
} else if (q.has('menu')) {
  services.tryGet('menus')?.open('map');
  await settle();
} else await settle();
if (q.has('device')) Object.assign(services.tryGet('input') ?? {}, { device: q.get('device') as InputService['device'] });
await wait(300);
Object.assign(window, { preview: { kernel, inner, player, camera, environment, settle, views, radars }, owi: kernel, __shot: { done: { state: live.state, tiles: atlas.size, msPerTile: Math.round(atlas.stats.ms), readyMs: Math.round(atlas.stats.ready), route: inner.parts.guide.state, metres: inner.parts.guide.left?.metres } } });
