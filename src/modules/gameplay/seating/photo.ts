import type { GameContext, PlayerService, Vec3 } from '@contracts';
import '@contracts/ext/seating.ts';
import type { SpotPlace } from '@contracts/ext/spots.ts';
import { angleDelta } from '@core';

const CARD_MS = 6500;
const pause = (seconds: number): Promise<void> => new Promise((r) => setTimeout(r, seconds * 1000));

/** The player poses with the view behind them; the picture drops into the corner like an instant photo. */
export async function takeSouvenir(ctx: GameContext, player: PlayerService, place: SpotPlace): Promise<void> {
  const { services, events } = ctx, camera = services.tryGet('camera'), ui = services.tryGet('ui'), render = services.tryGet('render');
  const { x, y, z } = place, fx = -Math.sin(place.yaw), fz = -Math.cos(place.yaw);
  // `yaw` looks at the sight, so the face turns the other way, towards the camera.
  const back = place.yaw + angleDelta(0, Math.PI), at: Vec3 = [x, y, z];
  const activity = player.beginActivity('photo', { position: at, yaw: back, animation: 'selfie', hold: 'phone' });
  const hud = ui?.hudVisible ?? true;
  try {
    player.character.play('selfie', { fade: 0.25 });
    if (camera) {
      const eye: Vec3 = [x - fx * 1.9 + fz * 0.45, y + 1.72, z - fz * 1.9 - fx * 0.45], aim: Vec3 = [x + fx * 6, y + 2.1, z + fz * 6];
      void camera.shot({ from: eye, to: [eye[0] - fx * 0.12, eye[1], eye[2] - fz * 0.12], lookFrom: aim, lookTo: aim, seconds: 2.6 });
    }
    if (ui) ui.hudVisible = false;
    await pause(1.5);
    services.tryGet('audio')?.play('ui.camera', { bus: 'ui' });
    const picture = (await render?.capture().catch(() => null)) ?? null;
    if (ui) {
      const flash = document.createElement('div');
      flash.className = 'st-flash';
      const off = ui.mount('modal', flash);
      setTimeout(off, 600);
      if (picture) showCard(ctx, picture, player.position);
    }
    events.emit('photo:taken', { picture, position: at });
    await pause(0.9);
  } finally {
    if (ui) ui.hudVisible = hud;
    camera?.release();
    activity.end();
  }
}

function showCard(ctx: GameContext, picture: Blob, at: { x: number; z: number }): void {
  const ui = ctx.services.tryGet('ui')!, url = URL.createObjectURL(picture);
  const card = document.createElement('figure'), image = document.createElement('img'), words = document.createElement('figcaption');
  card.className = 'st-photo';
  image.src = url;
  const place = ctx.services.tryGet('world')?.districtAt(at.x, at.z)?.name ?? { tr: 'İstanbul', en: 'Istanbul' };
  ui.write(words, { tr: `${place.tr} hatırası`, en: `Greetings from ${place.en}` });
  card.append(image, words);
  const off = ui.dock('top-right', card, 80);
  setTimeout(() => {
    off();
    URL.revokeObjectURL(url);
  }, CARD_MS);
}
