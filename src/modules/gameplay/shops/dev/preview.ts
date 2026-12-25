/** The counter without a world: `preview.html?shop=meyhane&n=3&lang=en&choose=4&haggle=1&money=500`. */
import type { GameModule, ModuleManifest, ServiceMap, VehicleManifest } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import '@contracts/ext/shops.ts';

const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/{ui/ui,engine/input,gameplay/economy,gameplay/inventory,gameplay/shops}/index.ts');
const cars = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const params = new URLSearchParams(location.search), kind = params.get('shop') ?? 'simit-cart', n = Number(params.get('n') ?? 0);

const car = { id: 7, def: { ...Object.values(cars).find((c) => c.kind === 'car')!, sound: { engine: 'i4' } }, health: 610, tags: new Set(['owned']), position: { x: 0, y: 0, z: 0 }, repair() {}, paint() {} };
const look = { sex: 'male', age: 'young', height: 1.8, build: 0.4, skin: '#d9a77f', hair: { style: 'short', color: '#17120f' }, top: { style: 'tshirt', color: '#3e6ea0' }, bottom: { style: 'jeans', color: '#1f2a3a' }, shoes: { color: '#1c1a19' } };
const fakes = {
  player: { kind: 'player', id: 1, mode: 'foot', health: 80, maxHealth: 100, hunger: 0.4, stamina: 1, armor: 0, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, vehicle: ['petrol-station', 'repair-garage'].includes(kind) ? car : null, character: { look, setLook() {}, play() {}, hold() {} }, lock: () => () => {}, heal() {} },
  environment: { timeOfDay: 14, day: 3 }, interaction: { add: () => () => {}, current: null }, vehicles: { catalogue: new Map(Object.values(cars).map((c) => [c.id, c])), nearest: () => null, all: new Set() }, interiors: { enter: () => Promise.resolve(), current: null },
};
const manifest: ModuleManifest = { id: 'fakes', layer: 'engine', title: { tr: 'Sahte dünya', en: 'Fake world' }, summary: '', order: 0, provides: Object.keys(fakes) as string[] };
const fake: ModuleSource = { manifest, load: () => Promise.resolve({ default: { init(ctx) {
  for (const [name, service] of Object.entries(fakes)) ctx.services.provide(name as keyof ServiceMap, service as never);
} } }) };
const sources = Object.entries(manifests).map(([path, m]): [string, ModuleManifest] => [path.replace('manifest.json', 'index.ts'), m]).filter(([path]) => path in code);
const kernel = new Kernel([...sources.map(([path, m]): ModuleSource => ({ manifest: m, load: code[path] as ModuleSource['load'] })), fake], { params });
Object.assign(window, { owi: kernel });
await kernel.boot();
kernel.run();
const { services, settings } = kernel.context, shops = services.get('shops'), economy = services.tryGet('economy')!, type = shops.types.get(kind);
settings.set('language', params.get('lang') === 'en' ? 'en' : 'tr');
if (params.has('money')) economy.earn(Number(params.get('money')) - economy.money, 'cheat:money');
if (type) {
  // The first number whose shop is of this kind.
  let id = 65536 * 5 + n, card = null;
  for (let i = 0; i < 4000 && card?.type !== kind; i++) card = type.poiTypes.length ? shops.identify({ id: ++id, type: type.poiTypes[0]! }) : null;
  shops.open({ ...(card ?? { type: kind, name: type.names[n]!, owner: 'Kadir Bey', sign: type.sign }), id: `p${id}`, position: [0, 0, 0], yaw: 0 });
}
const choose = Number(params.get('choose') ?? 0), tiles = document.querySelectorAll<HTMLElement>('.shop-item');
tiles[choose]?.focus();
if (params.has('buy')) tiles[choose]?.click();
const press = (code: string): void => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
if (params.has('haggle')) {
  press('KeyH');
  await new Promise((r) => setTimeout(r, 60));
  for (const key of params.get('haggle')!) key === 'o' ? document.querySelector<HTMLElement>('.shop-haggle .shop-main')?.click() : press(`Digit${key}`);
}
await document.fonts.ready;
await new Promise((r) => setTimeout(r, 500));
Object.assign(window, { __shot: { done: { shop: kind, tiles: tiles.length, failed: [...kernel.reports.values()].filter((r) => r.state === 'failed') } } });
