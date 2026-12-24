import { heat, stage, type Hob } from '../cooking/heat.ts';
import { drawTea, fillTeapot, pourGlass, teaStage } from '../cooking/tea.ts';
import type { LocalText, SoundHandle, VfxHandle } from '@contracts';
import type { Site } from '../room/site.ts';
import { OVEN_SHELF, PAN_BURNER, TEA_BURNER, WORKTOP } from '../shapes/kitchen.ts';
import { DishProp } from './dish-prop.ts';
import type { Device } from './index.ts';
import { Swing } from './motion.ts';

/** Oven, frying pan and teapot. The hobs go on while the player is anywhere in the room; the save goes on while they are away. */
export function attachCooker(site: Site): Device {
  const { room } = site, { home, kitchen } = room, { services } = room.ctx;
  const door = new Swing(site.part('door'), 'x', -1.5), glow = site.part('glow'), flames = { tea: site.part('flame-tea'), pan: site.part('flame-pan') };
  const bulb = room.lights.add(site.point(0, 0.5, -0.35), { color: '#ff9a4a', intensity: 0.9, range: 1.6 });
  const inOven = new DishProp(), onHob = new DishProp();
  for (const [prop, x, y, z] of [[inOven, 0, OVEN_SHELF.y, OVEN_SHELF.z - 0.05], [onHob, PAN_BURNER[0], WORKTOP + 0.012, PAN_BURNER[1]]] as const) {
    prop.root.position.set(...site.point(x, y, z));
    prop.root.rotation.y = site.yaw;
    room.root.add(prop.root);
  }

  const sounds = new Map<string, SoundHandle>(), clouds = new Map<string, VfxHandle>();
  const sound = (key: string, id: string, on: boolean, volume = 0.6): void => {
    if (on && !sounds.has(key)) {
      const s = site.play(id, volume, true);
      if (s) sounds.set(key, s);
    } else if (!on && sounds.has(key)) {
      sounds.get(key)!.stop(0.4);
      sounds.delete(key);
    }
  };
  const cloud = (key: string, kind: 'steam' | 'smoke', at: readonly [number, number, number], rate: number, scale: number): void => {
    const now = clouds.get(key);
    if (!rate) {
      now?.stop();
      clouds.delete(key);
      return;
    }
    if (now) return now.setRate(rate);
    const [x, y, z] = room.toWorld(site.point(...at)), handle = services.tryGet('vfx')?.emitter(kind, { x, y, z }, { rate, scale });
    if (handle) clouds.set(key, handle);
  };

  const label = (hob: Hob, empty: LocalText): LocalText => {
    const [from, out] = hob === home.oven ? ['fırından', 'oven'] : ['ocaktan', 'stove'];
    const dish = kitchen.dishIn(hob);
    if (!dish) return empty;
    const s = stage(hob);
    if (s === 'ready') return { tr: `${dish.name.tr} hazır, ${from} al`, en: `${dish.name.en} is ready, take it out of the oven` };
    if (s === 'burnt') return { tr: `${dish.name.tr} yandı!`, en: `${dish.name.en} is burnt!` };
    return { tr: `${dish.name.tr} pişiyor, bak`, en: `Look at the ${dish.name.en}` };
  };
  const useOven = (): void => {
    door.set(true);
    site.play('home.door-open', 0.35);
    const shut = (): void => {
      door.set(false);
      site.play('home.door-close', 0.4);
    };
    if (!kitchen.panel.openHob('oven', shut)) shut();
  };
  const useTea = (): void => {
    const t = teaStage(home.tea);
    if (t === 'empty' || t === 'cold') {
      fillTeapot(home.tea);
      site.play('home.tap', 0.6)?.stop(1.4);
      site.play('home.switch', 0.6);
      kitchen.rubbish(0.02);
    } else if ((t === 'ready' || t === 'bitter') && !home.glass && pourGlass(home.tea)) {
      home.tea.on = false;
      home.glass = true;
      site.play('home.pour');
      room.toast('Tavşan kanı. Bardak masada.', 'Rabbit-blood red. The glass is on the table.');
    }
  };
  const teaLabel = (): LocalText => {
    switch (teaStage(home.tea)) {
      case 'ready': return { tr: 'Çay doldur', en: 'Pour a glass of tea' };
      case 'bitter': return { tr: 'Çay doldur (biraz zift olmuş)', en: 'Pour a glass of tea (rather stewed)' };
      case 'heating': return { tr: 'Su kaynıyor…', en: 'The water is heating…' };
      case 'drawing': return { tr: 'Çay demleniyor…', en: 'The tea is drawing…' };
      default: return { tr: 'Çay demle', en: 'Make tea' };
    }
  };
  const teaWaits = (): boolean => home.glass || teaStage(home.tea) === 'heating' || teaStage(home.tea) === 'drawing';
  const jobs = [
    { text: () => label(home.oven, { tr: 'Fırına yemek ver', en: 'Bake something' }), use: useOven, urgent: () => ['ready', 'over', 'burnt'].includes(stage(home.oven)) },
    { text: () => label(home.pan, { tr: 'Ocakta yemek yap', en: 'Cook on the stove' }), use: () => void kitchen.panel.openHob('stove'), urgent: () => ['ready', 'over', 'burnt'].includes(stage(home.pan)) },
    { text: teaLabel, use: useTea, urgent: () => !home.glass && ['ready', 'bitter'].includes(teaStage(home.tea)) },
  ];
  // One prompt for the whole cooker: three of them within half a metre cannot be told apart by walking.
  site.offer('cook', [0, 0.9, -0.62], () => (jobs.find((j) => j.urgent())?.text() ?? { tr: 'Ocağın başına geç', en: 'Use the cooker' }), async () => {
    const urgent = jobs.find((j) => j.urgent());
    if (urgent) return urgent.use();
    const dialog = services.tryGet('dialog'), leave: LocalText = { tr: 'Vazgeç', en: 'Never mind' };
    const answer = dialog ? await dialog.ask({ text: { tr: 'Ne yapalım?', en: 'What shall it be?' }, options: [...jobs.map((j) => ({ text: j.text(), disabled: j.use === useTea && teaWaits() })), { text: leave }] }) : 0;
    if (answer !== null) jobs[answer]?.use();
  }, {
    enabled: () => !kitchen.carried && !kitchen.panel.isOpen, radius: 1.3,
    detail: () => {
      const busy = [home.oven, home.pan].flatMap((hob) => (['raw', 'cooking'].includes(stage(hob)) && kitchen.dishIn(hob)?.name) || []);
      return { tr: busy.length ? `${busy.map((n) => n.tr).join(', ')} pişiyor` : '', en: busy.length ? `${busy.map((n) => n.en).join(', ')}: cooking` : '' };
    },
  });

  /** Smoke hurts nobody here, but the neighbours notice. */
  let warned = false;
  return {
    update(dt) {
      door.update(dt);
      const { oven, pan, tea } = home, baking = kitchen.dishIn(oven), frying = kitchen.dishIn(pan);
      if (heat(oven, baking, dt, door.isOpen)) {
        site.play('home.oven-ping');
        room.toast('Fırının zili çaldı', 'The oven bell rang');
      }
      heat(pan, frying, dt);
      const event = drawTea(tea, dt);
      if (event === 'ready') room.toast('Çay demini aldı', 'The tea is ready');
      if (event === 'dry') room.toast('Çaydanlığın suyu bitti, altını kapattın', 'The teapot boiled dry; you turned it off');

      const ovenStage = stage(oven), panStage = stage(pan);
      inOven.show(baking, ovenStage);
      onHob.show(frying, panStage);
      if (glow) glow.visible = oven.on;
      if (flames.tea) flames.tea.visible = tea.on;
      if (flames.pan) flames.pan.visible = pan.on;
      bulb.set(oven.on || door.isOpen ? 0.55 + Math.min(1, oven.temp / 200) * 0.45 : 0);

      const wet = frying?.look === 'soup' || frying?.look === 'beans' || frying?.look === 'rice' || frying?.look === 'milk' || frying?.look === 'dumplings';
      sound('pan', wet ? 'home.boil' : 'home.fry', Boolean(frying) && pan.on && pan.temp > 90);
      sound('tea', 'home.boil', tea.on && tea.temp > 70, 0.35);
      const smoky = (s: string): number => (s === 'burnt' ? 14 : s === 'over' ? 4 : 0);
      cloud('oven-smoke', 'smoke', [0, 0.72, -0.66], baking ? smoky(ovenStage) : 0, 0.35);
      cloud('pan-smoke', 'smoke', [PAN_BURNER[0], 1, PAN_BURNER[1]], frying ? smoky(panStage) : 0, 0.3);
      cloud('pan', 'steam', [PAN_BURNER[0], 0.97, PAN_BURNER[1]], frying && pan.temp > 95 && panStage !== 'burnt' ? 5 : 0, 0.28);
      cloud('oven', 'steam', [0, 0.72, -0.66], baking && (door.isOpen || ovenStage === 'ready') && oven.temp > 100 && ovenStage !== 'burnt' ? 4 : 0, 0.3);
      cloud('tea', 'steam', [TEA_BURNER[0], 1.17, TEA_BURNER[1] - 0.12], tea.temp > 92 ? 3 : 0, 0.18);
      const burnt = ovenStage === 'burnt' || panStage === 'burnt';
      if (burnt && !warned) room.toast('Yanık kokuyor! Ocağa bak.', 'Something is burning! Check the stove.');
      warned = burnt;
      kitchen.panel.update();
    },
    dispose() {
      for (const s of sounds.values()) s.stop(0.2);
      for (const c of clouds.values()) c.stop();
      inOven.dispose();
      onHob.dispose();
    },
  };
}
