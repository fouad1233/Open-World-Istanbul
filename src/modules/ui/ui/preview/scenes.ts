import type { GameContext, GameEventMap, Interactable, LocalText, ServiceMap, ServiceName } from '@contracts';
import { fakeVehicle, WEAPONS, type Fakes } from './fakes.ts';

type Scene = (f: Fakes, ctx: GameContext) => void | Promise<void>;

// Own names for these two, so the checker does not take the preview for a part of the ui module.
const get = <K extends ServiceName>(ctx: GameContext, name: K): ServiceMap[K] | undefined => ctx.services.tryGet(name);
const send = <K extends keyof GameEventMap>(ctx: GameContext, event: K, payload: GameEventMap[K]): void => ctx.events.emit(event, payload);

const prompt = (tr: string, en: string, hold = 0): Interactable => ({ id: tr, position: { x: 0, y: 0, z: 0 }, radius: 2, prompt: { tr, en }, hold, use() {} });
const title = (tr: string, en: string): LocalText => ({ tr, en });

/** A box that looks like a radar until the map module is there. */
function fakeRadar(ctx: GameContext): void {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;inset:0;background:linear-gradient(35deg,#2b3a33 45%,#1f4d6b 45% 62%,#2b3a33 62%)';
  get(ctx, 'hud')?.radar.replaceChildren(box);
}

function district(f: Fakes, ctx: GameContext, id: string): void {
  send(ctx, 'world:district', { district: f.world.districts.get(id) as never, previous: null });
}

function vehicle(f: Fakes, ctx: GameContext, v: ReturnType<typeof fakeVehicle>): void {
  f.player.vehicle = v;
  send(ctx, 'vehicle:entered', { vehicle: v, who: f.player as never, seat: 'driver' });
}

const closeMenus: Scene = (_, ctx) => {
  get(ctx, 'menus')?.close();
};

export const SCENES: Record<string, Scene> = {
  async foot(f, ctx) {
    await closeMenus(f, ctx);
    fakeRadar(ctx);
    f.player.health = 82;
    f.player.stamina = 0.6;
    f.player.hunger = 0.35;
    f.wanted.level = 3;
    f.combat.current = { def: WEAPONS.pistol, magazine: 9, ammo: 84 };
    f.interaction.current = prompt('Simit al (15 ₺)', 'Buy a simit (₺15)');
    f.economy.earn(850, 'job');
    district(f, ctx, 'galata');
    send(ctx, 'ui:objective', { text: title('Yolcuyu Kuzguncuk iskelesine götür.', 'Take the passenger to the pier in Kuzguncuk.') });
    send(ctx, 'ui:help', { text: title('Sahildeki bankta oturmak için {interact} tuşuna bas. Martılar simidini kapabilir!', 'Press {interact} to sit on the bench by the shore. Gulls may steal your simit!') });
    send(ctx, 'ui:subtitle', { speaker: 'Nermin', text: title('Şoför bey, köprüden değil sahilden gidelim, bu saatte trafik kilit.', 'Driver, take the coast road, not the bridge. It is jammed at this hour.') });
    send(ctx, 'ui:toast', { text: title('Yeni numara: Kaptan Rıza', 'New contact: Captain Rıza'), icon: 'info' });
  },
  async drive(f, ctx) {
    await closeMenus(f, ctx);
    fakeRadar(ctx);
    f.street.name = 'Muallim Naci Caddesi';
    vehicle(f, ctx, fakeVehicle('car', 'classic', 'Anadol', 'Böcek', { speed: 23.4, rpm: 4900, gear: 3 }));
    district(f, ctx, 'ortakoy');
    f.radio.current = 'bogaz';
    send(ctx, 'radio:changed', { station: 'bogaz' });
  },
  async boat(f, ctx) {
    await closeMenus(f, ctx);
    vehicle(f, ctx, fakeVehicle('boat', 'ferry', 'Haliç Tersanesi', 'Martı 1961', { speed: 8.2 }));
  },
  async plane(f, ctx) {
    await closeMenus(f, ctx);
    vehicle(f, ctx, fakeVehicle('plane', 'seaplane', 'Poyraz', 'P-206', { speed: 61, y: 1240 }));
  },
  async hurt(f, ctx) {
    await closeMenus(f, ctx);
    fakeRadar(ctx);
    f.player.health = 18;
    f.player.armor = 0;
    f.player.hunger = 0.85;
    f.combat.current = { def: WEAPONS.pistol, magazine: 0, ammo: 24 };
    f.camera.mode = 'aim';
    for (const [x, z] of [[30, 0], [-20, 30]] as const) send(ctx, 'player:damaged', { health: 18, info: { amount: 40, type: 'bullet', source: { kind: 'npc', position: { x, y: 0, z } } } as never });
  },
  async passed(f, ctx) {
    await closeMenus(f, ctx);
    send(ctx, 'mission:ended', { id: 'taxi-1', result: 'done' });
  },
  async failed(f, ctx) {
    await closeMenus(f, ctx);
    send(ctx, 'mission:ended', { id: 'taxi-1', result: 'failed' });
  },
  async died(f, ctx) {
    await closeMenus(f, ctx);
    send(ctx, 'player:died', { info: { amount: 100, type: 'fall' } as never });
  },
  async cheat(f, ctx) {
    await closeMenus(f, ctx);
    send(ctx, 'cheat:used', { code: 'LODOS', active: true });
    send(ctx, 'collectible:found', { kind: 'bead', id: 'x', total: 50, found: 12 });
  },
  async question(f, ctx) {
    await closeMenus(f, ctx);
    void get(ctx, 'ui')?.choose(title('Çayın yanına ne alırsın?', 'What would you like with your tea?'), [title('Bir simit', 'A simit'), title('Poğaça', 'A savoury bun'), title('Yok, sağ ol', 'Nothing, thanks')]);
  },
  pause: (_, ctx) => get(ctx, 'menus')?.open(),
  settings: (_, ctx) => get(ctx, 'menus')?.open('settings'),
  controls: (_, ctx) => get(ctx, 'menus')?.open('controls'),
  cheats(f, ctx) {
    for (const c of ['LODOS', 'PARASAAC']) send(ctx, 'cheat:used', { code: c, active: true });
    get(ctx, 'menus')?.open('cheats');
  },
  credits: (_, ctx) => get(ctx, 'menus')?.open('credits'),
  async travel(f, ctx) {
    await closeMenus(f, ctx);
    void get(ctx, 'loading')?.during(new Promise((r) => setTimeout(r, 6000)), { title: title('Kuzguncuk', 'Kuzguncuk'), from: [41.0063, 28.9764], to: [41.036, 29.0307] });
  },
};
