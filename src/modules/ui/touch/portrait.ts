import type { GameContext } from '@contracts';
import '@contracts/ext/ui.ts';
import { icon } from './icons.ts';

/** Once per visit: the city is wider than a phone held upright. The button goes to full screen and turns the picture where the browser lets it. */
export function portraitHint(ctx: GameContext): () => void {
  const ui = ctx.services.get('ui'), root = document.createElement('div'), text = document.createElement('p'), go = document.createElement('button'), close = document.createElement('button');
  root.className = 'tc-hint ui-hit';
  ui.write(text, { tr: 'Telefonu yan çevir, şehir genişlesin.', en: 'Turn the phone sideways, the city gets wider.' });
  go.type = close.type = 'button';
  ui.write(go, { tr: 'Tam ekran', en: 'Full screen' });
  close.append(icon('right'));
  close.ariaLabel = ui.t({ tr: 'Böyle iyi', en: 'Stay like this' });
  root.append(text, go, close);
  const off = ui.mount('hud', root);
  const gone = (): void => {
    query.removeEventListener('change', gone);
    clearTimeout(timer);
    off();
  };
  go.hidden = !document.documentElement.requestFullscreen;
  go.addEventListener('click', () => {
    void document.documentElement.requestFullscreen().then(() => (screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => {});
    gone();
  });
  close.addEventListener('click', gone);
  const query = matchMedia('(orientation: landscape)'), timer = setTimeout(gone, 14000);
  query.addEventListener('change', gone);
  return gone;
}
