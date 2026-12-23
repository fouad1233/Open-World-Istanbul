import type { LocalText } from '@contracts';

const TITLE: LocalText = { tr: 'Ekran kartıyla bağlantı koptu', en: 'The graphics card stopped responding' };
const BODY: LocalText = {
  tr: 'Sürücü yeniden başlamış ya da ekran kartının belleği dolmuş olabilir. Oyunu yeniden yükleyince kaldığın yerden devam edersin.',
  en: 'The driver may have restarted, or the card may be out of memory. Reload the game to go on from your last save.',
};
const BUTTON: LocalText = { tr: 'Yeniden yükle', en: 'Reload' };

/** Covers the frozen picture and offers the only cure. Plain DOM: at this moment nothing else can be trusted. */
export function showDeviceLoss(host: HTMLElement, language: 'tr' | 'en'): void {
  if (host.querySelector('#gpu-lost')) return;
  const box = document.createElement('div');
  box.id = 'gpu-lost';
  box.setAttribute('role', 'alertdialog');
  box.style.cssText = 'position:absolute;inset:0;z-index:900;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;background:rgb(13 27 42 / .92);color:#f4ead5;pointer-events:auto';
  const title = document.createElement('h2'), body = document.createElement('p'), button = document.createElement('button');
  title.textContent = TITLE[language];
  title.style.cssText = 'margin:0;font-size:clamp(20px,4vw,32px)';
  body.textContent = BODY[language];
  body.style.cssText = 'margin:0;max-width:52ch;opacity:.85';
  button.textContent = BUTTON[language];
  button.style.cssText = 'padding:12px 28px;border:0;border-radius:8px;background:#f0b35a;color:#0d1b2a;font:600 17px/1 inherit;font-family:inherit;cursor:pointer';
  button.onclick = () => location.reload();
  box.append(title, body, button);
  host.append(box);
  document.exitPointerLock?.();
  button.focus();
}
