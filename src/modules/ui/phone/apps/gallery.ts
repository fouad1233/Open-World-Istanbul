import '@contracts/ext/photos.ts';
import type { PhotoRecord } from '@contracts/ext/photos.ts';
import { ICONS } from '../icons.ts';
import { button, el, say, text, type AppMaker } from '../kit.ts';

export default ((kit) => ({
  id: 'gallery', order: 20, color: '#c2456f', icon: ICONS.gallery, title: text('Galeri', 'Gallery'),
  open(host) {
    const { ui, ctx } = kit, photos = ctx.services.tryGet('photos'), urls: string[] = [];
    const url = (b: Blob): string => (urls.push(URL.createObjectURL(b)), urls.at(-1)!);
    let one = false, closed = false;
    const list = async (): Promise<void> => {
      one = false;
      const all = (await photos?.album.list()) ?? [];
      if (closed || one) return;
      host.replaceChildren();
      const good = [...(photos?.best.values() ?? [])].filter((v) => v >= 50).length;
      if (photos) host.append(say(ui, 'p', 'pn-lead', text(`Simge avı: ${good} / ${photos.targets}`, `Landmark hunt: ${good} / ${photos.targets}`)));
      if (!all.length) return void host.append(el('div', 'pn-empty', say(ui, 'p', '', text('Henüz fotoğraf yok. Işık güzelken bir tane çek.', 'No pictures yet. Take one while the light is good.')), button(ui, 'main', text('Kamerayı aç', 'Open the camera'), () => kit.phone.open('camera'), 'camera')));
      const grid = el('div', 'pn-photos');
      for (const p of all) {
        const image = el('img'), b = el('button', '', image, el('b', 'ui-number', String(p.score)));
        b.type = 'button';
        image.src = url(p.thumb);
        image.alt = ui.t(p.landmarks[0]?.name ?? p.place);
        b.addEventListener('click', () => show(p));
        grid.append(b);
      }
      host.append(grid);
    };
    const show = (p: PhotoRecord): void => {
      one = true;
      const image = el('img'), file = new File([p.picture], `istanbul-${p.id}.png`, { type: 'image/png' }), does = el('div', 'pn-row-of');
      image.src = url(p.picture);
      if (navigator.canShare?.({ files: [file] })) does.append(button(ui, '', text('Paylaş', 'Share'), () => void navigator.share({ files: [file] }).catch(() => {}), 'share'));
      does.append(
        button(ui, '', text('Kaydet', 'Save'), () => Object.assign(el('a'), { href: image.src, download: file.name }).click(), 'save'),
        button(ui, '', text('Sil', 'Delete'), () => void photos?.album.remove(p.id).then(list), 'bin'),
      );
      host.replaceChildren(el('div', 'pn-photo', image), el('div', 'pn-photo-text', say(ui, 'h3', 'ui-name', p.landmarks[0]?.name ?? p.place), el('p', '', `${ui.t(p.place)} · ${p.clock} · ${p.score}/100`)), does);
    };
    host.addEventListener('phone:back', (e) => {
      if (!one) return;
      e.preventDefault();
      void list();
    });
    void list();
    return () => {
      closed = true;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  },
})) satisfies AppMaker;
