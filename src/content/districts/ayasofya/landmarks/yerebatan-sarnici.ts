import type { LandmarkBuilder, LocalText } from '@contracts';
import '@contracts/ext/loading.ts';
import '@contracts/ext/physics.ts';
import '@contracts/ext/player.ts';
import { woodenDoor } from '@kit/ottoman/index.ts';
import { COINS, EXIT, hall, MEDUSA, SPAWN, TEARS } from './parts/cistern-hall.ts';
import { row } from './parts/walls.ts';

/**
 * Basilica Cistern: the small entrance house on Yerebatan street and the hall below, both at the real place. Origin: middle of the
 * house; −Z looks to the street. The hall is drawn only while the player is inside; `live` leads down and up again.
 */
const NAME: LocalText = { tr: 'Yerebatan Sarnıcı', en: 'Basilica Cistern' };
const TALK: Record<'medusa' | 'tears' | 'coins', LocalText[]> = {
  medusa: [
    { tr: 'Bin beş yüz yıldır baş aşağı duruyor. Hâlâ senden az şikâyet ediyor.', en: 'Upside down for fifteen hundred years, and still complains less than you do.' },
    { tr: 'Göz göze geldiniz. Taş kesilmedin; demek ki ustalar işini bilmiş.', en: 'Your eyes met. You did not turn to stone, so the builders knew what they were doing.' },
    { tr: 'Medusa bile bu nemde saçını düzeltemiyor.', en: 'Not even Medusa can do anything with her hair in this damp.' },
  ],
  tears: [{ tr: 'Ağlayan Sütun. İnşaatta ölen kölelere ağlıyormuş; belki de sadece su sızdırıyordur, ama böylesi daha güzel.', en: 'The Weeping Column. It weeps for the slaves who died building the place; or it simply leaks, but this way it sounds better.' }],
  coins: [
    { tr: 'Parayı attın, dileğini tuttun. Balıklar üstünü verecek değil.', en: 'Coin thrown, wish made. The fish do not give change.' },
    { tr: 'Şıp! Belediye teşekkür eder.', en: 'Plop! The municipality says thank you.' },
  ],
};

export default {
  build(b) {
    const w = 11, d = 7.4, h = 4.4;
    b.mat('ashlar-rough', '#d2c3a4').box(w, h + 1.2, d, { y: -1.2, skip: 'b' }).collideBox(w, h, d);
    b.mat('limestone', '#dccfb4').box(w + 0.5, 0.35, d + 0.5, { y: h - 0.2 });
    b.mat('roof-tile-old').at({ y: h + 0.15 }, () => b.roof('hip', w, d, 1.6, { overhang: 0.45 }));
    if (b.lod === 2) return;
    b.mat('brick-byzantine', '#b9785e');
    for (const y of [0.7, 1.7, 2.7]) b.box(w + 0.06, 0.2, d + 0.06, { y, skip: 'tb' });
    b.mat('window');
    for (const { x, y } of row(2, 7.4, 1.5, 1.2, 1.7)) b.box(1.2, 1.7, 0.08, { x, y, z: -d / 2 - 0.02, skip: 'k' });
    b.at(0, 0, -d / 2 - 0.06, () => { b.mat('marble').box(2.6, 3, 0.3, { z: 0.06, skip: 'bk' }); b.at(0, 0, -0.1, () => woodenDoor(b, 1.7, 2.5)); });
    b.sign('YEREBATAN SARNICI', 4.6, 0.6, { y: 3.65, z: -d / 2 - 0.12, background: '#1d2b2e', color: '#f0d9a4', glow: 0.7 });
    b.anchor('door.main', [0, 0, -d / 2 - 0.9]).anchor('queue.1', [2.6, 0, -d / 2 - 1.4], Math.PI).anchor('queue.2', [3.6, 0, -d / 2 - 1.5], Math.PI);
    if (!b.detail) return;
    b.node('hall', [0, 0, 0], () => hall(b));
  },

  live(ctx, site) {
    const { services, events } = ctx, player = services.tryGet('player'), interaction = services.tryGet('interaction'), physics = services.tryGet('physics');
    const room = site.node('hall');
    if (room) room.visible = false;
    if (!player || !interaction || !physics) return { update: () => {}, dispose: () => {} };
    let inside = false, arrived = false, turn = 0, light = 1, fog: unknown = null, drip = 2;
    const rng = ctx.rng('yerebatan-sarnici');
    const scene = services.tryGet('render')?.scene, audio = services.tryGet('audio');
    const world = (p: readonly [number, number, number]) => { const [x, y, z] = site.toWorld([p[0], p[1], p[2]]); return { x, y, z }; };
    const say = (kind: keyof typeof TALK): void => { const list = TALK[kind]; events.emit('ui:subtitle', { text: list[turn++ % list.length]!, seconds: 5 }); };
    const cover = <T>(work: Promise<T>): Promise<T> => services.tryGet('loading')?.during(work, { title: NAME }) ?? work;
    const show = (on: boolean): void => {
      if (on === inside) return;
      inside = on;
      arrived = false;
      if (player.body) physics.setUnderground(player.body, on);
      if (room) room.visible = on;
      if (!scene) return;
      if (on) { light = scene.environmentIntensity; fog = scene.fogNode; scene.fogNode = null; }
      else { scene.environmentIntensity = light; scene.fogNode = fog as typeof scene.fogNode; }
      audio?.setBusVolume('ambience', on ? 0.12 : 1);
    };
    const down = async (): Promise<void> => {
      show(true);
      await cover(player.teleport(site.toWorld([...SPAWN]), site.yaw + Math.PI / 2));
      // A teleport puts everybody back above the ground.
      if (player.body) physics.setUnderground(player.body, true);
      arrived = true;
    };
    const up = async (): Promise<void> => { const { x, z } = world([0, 0, -6.2]); show(false); await cover(player.teleport({ x, z }, site.yaw)); };
    const at = (id: string, p: readonly [number, number, number], radius: number, prompt: LocalText, use: () => void | Promise<void>, below = true) =>
      interaction.add({ id: `yerebatan.${id}`, position: world(p), radius, prompt, enabled: () => inside === below, use });
    const off = [
      at('down', [0, 1, -4.6], 2.2, { tr: 'Sarnıca in', en: 'Go down to the cistern' }, down, false),
      at('up', [EXIT[0], EXIT[1] + 1, EXIT[2]], 1.8, { tr: 'Yukarı çık', en: 'Back to the street' }, up),
      at('medusa', [MEDUSA[0]![0] + 1.4, MEDUSA[0]![1] + 0.6, (MEDUSA[0]![2] + MEDUSA[1]![2]) / 2], 2.8, { tr: "Medusa'nın gözüne bak", en: 'Look Medusa in the eye' }, () => say('medusa')),
      at('tears', [TEARS[0], TEARS[1] + 1, TEARS[2] + 1], 1.9, { tr: "Ağlayan Sütun'a dokun", en: 'Touch the Weeping Column' }, () => say('tears')),
      at('coins', [COINS[0], COINS[1] + 1, COINS[2]], 1.6, { tr: 'Suya para at', en: 'Throw a coin' }, () => { audio?.play('water.splash', { position: world(COINS), volume: 0.4 }); say('coins'); }),
    ];
    return {
      update: (dt) => {
        if (!inside) return;
        // Somebody else carried the player away: a cheat, a mission, the hospital.
        if (arrived && player.position.y > site.position[1] - 1) return show(false);
        if (scene) scene.environmentIntensity = light * 0.035;
        if ((drip -= dt) < 0) { drip = 2.5 + rng.next() * 5; audio?.play('water.drip', { position: player.position, volume: 0.25 }); }
      },
      dispose: () => { show(false); for (const f of off) f(); },
    };
  },
} satisfies LandmarkBuilder;
