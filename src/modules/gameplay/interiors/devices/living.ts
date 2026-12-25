import { Mesh, PlaneGeometry } from 'three/webgpu';
import type { LocalText, SoundHandle } from '@contracts';
import '@contracts/ext/animals.ts';
import type { Site } from '../room/site.ts';
import type { Device } from './index.ts';
import { screenMaterial } from './screen.ts';

const CHANNELS: readonly LocalText[] = [{ tr: 'Maç', en: 'Football' }, { tr: 'Haberler', en: 'The news' }, { tr: 'Dizi', en: 'A drama series' }, { tr: 'Yemek programı', en: 'A cooking show' }];

export function attachTelevision(site: Site): Device {
  const { room } = site, { home } = room, { material, channel } = screenMaterial();
  const picture = new Mesh(new PlaneGeometry(1.035, 0.585), material);
  picture.position.set(0, 0.005, -0.002);
  picture.rotation.y = Math.PI;
  site.part('screen')?.add(picture);
  const light = room.lights.add(site.point(0, 0.9, -0.7), { color: '#9fc0ff', intensity: 1.1, range: 4 });
  let sound: SoundHandle | undefined, time = 0;
  const show = (): void => {
    channel.value = home.tv ?? -1;
    if (home.tv === null) {
      sound?.stop(0.1);
      sound = undefined;
    } else sound ??= site.play('home.tv', 0.5, true);
  };
  show();
  site.offer('watch', [0, 0.9, -0.5], () => {
    const next = home.tv === null ? 0 : home.tv + 1, c = CHANNELS[next];
    return home.tv === null ? { tr: 'Televizyonu aç', en: 'Switch the television on' } : c ? { tr: `Kanalı değiştir: ${c.tr}`, en: `Change the channel: ${c.en}` } : { tr: 'Televizyonu kapat', en: 'Switch the television off' };
  }, () => {
    const next = home.tv === null ? 0 : home.tv + 1;
    home.tv = next < CHANNELS.length ? next : null;
    site.play('home.switch', 0.6);
    show();
  }, { radius: 2.2 });
  return {
    update(dt) {
      time += dt;
      // The room flickers with the picture.
      light.set(home.tv === null ? 0 : 0.6 + 0.25 * Math.sin(time * 1.7) + 0.15 * Math.sin(time * 6.1 + Math.sin(time * 2.3)));
    },
    dispose() {
      sound?.stop(0.2);
      picture.removeFromParent();
      picture.geometry.dispose();
      material.dispose();
    },
  };
}

export function attachRadio(site: Site): Device {
  const { room } = site, radio = room.ctx.services.tryGet('radio');
  if (!radio) return {};
  let mine = false;
  site.offer('tune', [0, 0.15, -0.15], () => {
    if (!radio.current) return { tr: 'Radyoyu aç', en: 'Switch the radio on' };
    const now = radio.stations.find((s) => s.id === radio.current)?.name ?? '';
    return { tr: `Radyo: ${now}. Frekansı çevir`, en: `Radio: ${now}. Turn the dial` };
  }, () => {
    site.play('home.switch', 0.5);
    const at = radio.stations.findIndex((s) => s.id === radio.current), next = radio.stations[at + 1];
    radio.tune(next?.id ?? null);
    mine = Boolean(next);
  });
  // The set stays in the room, the player does not carry it into the street.
  return { dispose: () => void (mine && radio.tune(null)) };
}

/** The cat of the house is one of the animals of the city, only it stays on its cushion: stroking it is what `animals` does everywhere. */
export function attachCat(site: Site): Device {
  const { room } = site, body = site.part('body'), animals = room.ctx.services.tryGet('animals');
  if (!animals) return {};
  const cat = animals.spawn('cat', room.toWorld(site.at), { persistent: true, house: true });
  if (body) body.visible = false;
  return {
    dispose() {
      animals.despawn(cat);
      if (body) body.visible = true;
    },
  };
}
