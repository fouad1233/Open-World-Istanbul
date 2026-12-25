import type { Site } from '../room/site.ts';
import type { Device } from './index.ts';
import { Swing } from './motion.ts';

export function attachDoor(site: Site): void {
  const { room } = site;
  site.offer('out', [0, 1, -0.2], { tr: 'Dışarı çık', en: 'Go out' }, () => {
    site.play('home.door-open');
    return room.leave();
  }, { radius: 1.3 });
}

export function attachBalconyDoor(site: Site): Device {
  const { room } = site, leaf = new Swing(site.part('leaf'), 'y', 1.75), physics = room.ctx.services.tryGet('physics');
  let block: (() => void) | undefined;
  const close = (): void => {
    const [x, y, z] = room.toWorld(site.point(-0.3, 1.15, 0));
    block = physics?.addStatic([{ shape: 'box', center: [0, 0, 0], halfExtents: [0.3, 1.15, 0.04] }], { position: [x, y, z], yaw: site.yaw + room.frame.yaw });
  };
  close();
  site.offer('leaf', [-0.3, 1, 0], () => (leaf.isOpen ? { tr: 'Balkon kapısını kapat', en: 'Close the balcony door' } : { tr: 'Balkon kapısını aç', en: 'Open the balcony door' }), () => {
    leaf.set(!leaf.isOpen);
    site.play(leaf.isOpen ? 'home.door-open' : 'home.door-close', 0.7);
    // The street comes in with the air.
    room.ctx.services.tryGet('audio')?.setBusVolume('ambience', leaf.isOpen ? 0.75 : 0.22);
    if (leaf.isOpen) block?.();
    else close();
  }, { facing: false });
  return { update: (dt) => leaf.update(dt), dispose: () => block?.() };
}
