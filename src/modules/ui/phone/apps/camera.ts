import { ICONS } from '../icons.ts';
import { text, type AppMaker } from '../kit.ts';

/** Not a page: the phone goes away and photo mode begins. */
export default ((kit) => ({
  id: 'camera', order: 1, color: '#22282f', icon: ICONS.camera, title: text('Kamera', 'Camera'),
  open() {
    const photos = kit.ctx.services.tryGet('photos');
    // The home screen first finishes what it is doing.
    queueMicrotask(() => {
      if (!photos) return kit.ctx.events.emit('ui:toast', { text: text('Kameranın camı kırık.', 'The camera is broken.'), icon: 'warning' });
      kit.phone.close();
      photos.open();
    });
  },
})) satisfies AppMaker;
