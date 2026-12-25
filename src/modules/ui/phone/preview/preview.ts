/**
 * Phone and touch controls without a world: `/src/modules/ui/phone/preview/preview.html?app=taxi&hour=19&cab=riding&as=car&device=touch`.
 * With `&photo` the real photo mode looks at a painted skyline.
 * `preview.phone` and `preview.touch(situation)` in the console.
 */
import type { GameModule, InputContext, ModuleManifest, WeatherId } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import { PerspectiveCamera } from 'three/webgpu';
import { paintWallpaper } from '../wallpaper.ts';
import type { PhoneService } from '@contracts/ext/phone.ts';

const manifests = import.meta.glob<ModuleManifest>('/src/modules/{ui,engine}/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/{ui,engine}/*/index.ts');
const REAL = ['input', 'ui', 'hud', 'touch', 'phone', ...(new URLSearchParams(location.search).has('photo') ? ['photo-mode'] : [])], q = new URLSearchParams(location.search), t = (tr: string, en: string) => ({ tr, en }), at = (x: number, z: number) => [x, 0, z] as const;

const vehicle = { id: 7, kind: 'vehicle', def: { kind: 'car', make: 'Anadolu', model: 'S16', class: 'sedan', sound: { siren: undefined }, seats: [], physics: { type: 'car', gears: [3, 2, 1], redlineRpm: 6000, topSpeedKmh: 160 }, dimensions: { length: 4, width: 2, height: 1.4 } }, speed: 13.4, rpm: 2600, gear: 3, health: 1000, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 12 }, yaw: 0, driver: null as unknown, occupants: new Map() };
const player = { id: 1, kind: 'player', mode: 'foot', position: { x: 0, y: 4, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, health: 84, maxHealth: 100, armor: 40, stamina: 0.8, hunger: 0.3, vehicle: null as unknown, alive: true };
const still = () => {}, character = { visible: true, yaw: 0, animation: 'idle', bone: (_: string, o: { set(x: number, y: number, z: number): object }) => o.set(-1.2, 1.6, -4), lookAt: still, hold: still, play: still, playClip: still };
Object.assign(player, { character, lock: () => still, beginActivity: () => ({ end: still }) });
const picture = document.createElement('canvas'), camera = new PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 5000);
picture.style.cssText = 'position:fixed;inset:0;width:100%;height:100%';
camera.position.set(0, 2.4, 0);
camera.rotation.set(0.2, -0.25, 0);
if (q.has('photo')) document.body.prepend(picture), paintWallpaper(picture, Number(q.get('hour') ?? 17.6), innerWidth, innerHeight);
const fakes: ModuleSource = {
  manifest: { id: 'fakes', layer: 'engine', title: t('Sahne', 'Stage'), summary: 'Invented city for the preview.', provides: ['player', 'economy', 'environment', 'radio', 'transit', 'world', 'roads', 'photos', 'cheats', 'vehicles', 'render'] },
  load: () => Promise.resolve({ default: { init(ctx) {
    const hour = Number(q.get('hour') ?? 17.6), give = (id: string, service: object): void => ctx.services.provide(id as 'player', service as never), now = Date.now();
    const names = [['Galata Kulesi', 'Galata Tower', q.has('photo') ? 60 : 900, 62], ['Ayasofya', 'Hagia Sophia', 2100, 90], ['Dolmabahçe Sarayı', 'Dolmabahçe Palace', 1700, 140], ['Kız Kulesi', 'Maiden\'s Tower', 2600, 40], ['Ortaköy Camii', 'Ortaköy Mosque', 5200, 50]] as const;
    let station: string | null = 'bogaz';
    const stations = [['bogaz', 'Boğaz FM', '94.2', '#2f7f8f', t('Türk sanat müziği', 'Classical Turkish')], ['vapur', 'Vapur Radyo', '98.6', '#c2456f', t('Şehir caz', 'City jazz')], ['arabesk', 'Dertli Damar', '101.4', '#a3493c', t('Damar', 'Heartbreak')], ['gece', 'Gece Hattı', '104.8', '#5b4fa0', t('Elektronik', 'Electronic')]].map(([id, name, frequency, color, genre]) => ({ id, name, frequency, color, genre, dj: genre }));
    give('player', player);
    give('economy', { money: 18450, spend: () => true, earn: () => {}, price: () => undefined, history: [{ amount: -310, reason: 'fare:taxi', at: now }, { amount: 250, reason: 'photo', at: now - 1 }, { amount: -165, reason: 'buy:delivery', at: now - 2 }, { amount: 500, reason: 'gift:mum', at: now - 3 }, { amount: 2400, reason: 'job:courier', at: now - 4 }], reasonText: (r: string) => (r === 'fare:taxi' ? t('Taksi', 'Taxi') : t('Kurye işi', 'Courier job')) });
    give('environment', { timeOfDay: hour, day: 1, weather: (q.get('weather') ?? 'few-clouds') as WeatherId, wind: { x: 4, y: 0, z: 3 }, date: { year: 2025, month: 4, day: 18 }, forecast: { weather: 'rain', hours: 5 }, visibility: 22000, night: 0, setTime: () => {}, setWeather: () => {}, sunDirection: { x: -0.9, y: 0.09, z: 0.3 } });
    give('radio', { stations, wheel: () => stations, get current() { return station; }, tune: (id: string | null) => (station = id), next: () => {}, nowPlaying: () => (station ? { title: 'Akşam Vapuru', artist: 'Nehir Tuna' } : null), onChange: () => () => {} });
    give('transit', { stops: [['tram', 'Karaköy', 'T1', 180], ['ferry', 'Karaköy İskelesi', 'Kadıköy', 260], ['funicular', 'Tünel', 'F2', 310], ['metro', 'Şişhane', 'M2', 640], ['tram', 'Tophane', 'T1', 820]].map(([kind, name, line, d], i) => ({ id: String(i), kind, name: t(name as string, name as string), line, position: at(d as number, 0) })), arrivals: (id: string) => [{ line: 'x', in: 40 + Number(id) * 95, vehicle: null, destination: [t('Bağcılar', 'Bağcılar'), t('Kadıköy', 'Kadıköy'), t('Beyoğlu', 'Beyoğlu'), t('Yenikapı', 'Yenikapı'), t('Kabataş', 'Kabataş')][Number(id)] }], carrying: () => null });
    give('world', { districts: new Map([['galata', { id: 'galata', name: t('Galata', 'Galata'), landmarks: names.map(([tr, en, d, height], i) => ({ id: tr, name: t(tr, en), at: [d, q.has('photo') && !i ? -160 : i * 800], height, radius: 40 })) }]]), toLocal: (p: [number, number]) => ({ x: p[0], z: p[1] }), groundHeight: () => 0, surfaceHeight: () => 0, isWater: () => false, districtAt: () => ({ id: 'galata', name: t('Galata', 'Galata'), side: 'europe', municipality: 'Beyoğlu' }) });
    give('roads', { nearest: () => ({ point: at(4, 4), distance: 5, lane: { edge: 0, direction: 1, lane: 0, s: 3 }, edge: { name: 'Bankalar Caddesi', id: 0 } }), signal: () => 'none' });
    give('vehicles', { all: new Set(), nearest: () => vehicle, catalogue: new Map([['a', 'Atmaca', 'Sedan', 820000, '#7b1f2b'], ['b', 'Kartal', 'SLX', 310000, '#e8e2d2'], ['c', 'Anadolu', 'S16', 990000, '#e0702a'], ['d', 'Boğaziçi', 'Cabrio', 2400000, '#2b5fa0']].map(([id, make, model, price, color]) => [id, { id, make, model, price, class: 'sedan', kind: 'car', colors: [color] }])) });
    give('cheats', { active: new Set(['MARTIGIBI']), run: () => true, all: [['MARTIGIBI', t('Martı gibi uç', 'Fly like a gull')], ['YESILDALGA', t('Bütün ışıklar yeşil', 'Every light is green')], ['CAYYAGMURU', t('Çay yağsın', 'It rains tea')], ['GIZLI', t('?', '?')]].map(([code, name]) => ({ code, name })) });
    give('render', { renderer: { domElement: picture }, camera, size: { width: innerWidth, height: innerHeight } });
    if (!q.has('photo')) give('photos', { active: false, open: () => {}, close: () => {}, best: new Map([['x', 82], ['y', 64]]), targets: 74, album: { list: async () => [], onChange: () => () => {} } });
  } } }),
};
const sources = Object.entries(manifests).filter(([, m]) => REAL.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
const kernel = new Kernel([...sources, fakes], { params: q });
await kernel.boot();
kernel.run();
const input = kernel.services.tryGet('input')!, phone = kernel.services.get('phone') as PhoneService;
const touch = (as: string): void => {
  const foot = ['foot', 'swim', 'parachute'].includes(as), context = foot ? 'foot' : as === 'passenger' ? 'car' : as === 'seated' ? 'activity' : as;
  player.mode = foot ? as : 'vehicle';
  vehicle.def.kind = context as 'car';
  player.vehicle = foot || as === 'seated' ? null : vehicle;
  vehicle.driver = as === 'passenger' ? {} : player;
  input.push(context as InputContext);
};
Object.assign(window, { owi: kernel, preview: { phone, touch, player, vehicle } });
if (q.has('lang')) kernel.settings.set('language', q.get('lang') as 'tr');
if (q.has('left')) kernel.settings.set('touchLeftHanded', true);
if (q.has('steer')) kernel.settings.set('touchSteer', q.get('steer') as 'wheel');
if (q.get('device') === 'touch') input.inject('touch-preview', {});
if (q.has('as')) touch(q.get('as')!);
phone.message({ from: t('Annem', 'Mum'), text: t('Kuzum vardın mı? Varınca haber et. Atkını da tak, oranın rüzgârı insanı çarpar.', 'Did you arrive, dear? Let me know. And wear your scarf, that wind bites.') });
phone.message({ from: t('Elif', 'Elif'), text: t('Galata Kulesi çok güzel şu an, gelsene! Çaylar benden.', 'Galata Tower is beautiful right now, come over! Tea is on me.'), actions: [{ label: t('Geliyorum', 'On my way'), run() {} }, { label: t('Başka sefere', 'Another time'), run() {} }] });
const send = kernel.events.emit.bind(kernel.events);
for (const code of ['MARTIGIBI', 'YESILDALGA']) send('cheat:used', { code, active: true });
await new Promise((r) => setTimeout(r, 300));
if (q.has('app')) phone.open(q.get('app') || undefined);
await new Promise((r) => setTimeout(r, 900));
Object.assign(window, { __shot: { done: { reports: [...kernel.reports.values()].filter((r) => r.state !== 'running').map((r) => `${r.id}: ${r.reason}`) } } });
