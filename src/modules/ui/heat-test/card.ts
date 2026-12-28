import type { UiService } from '@contracts';
import { el } from './panel.ts';
import type { Row } from './readings.ts';
import type { Story } from './story.ts';

const WIDTH = 480, HEIGHT = 120, LEFT = 30, BOTTOM = 20;

/** Pictures per second over the ride as an SVG: what was drawn, and the goal as a dashed line. */
export function curve(rows: readonly Row[], minute: number, label: string): string {
  const end = rows.at(-1)?.at ?? 1, most = Math.max(10, ...rows.map((r) => Math.max(r.fps, r.target))) * 1.12, round = (v: number): string => v.toFixed(1);
  const x = (s: number): number => LEFT + (s / end) * (WIDTH - LEFT - 4), y = (fps: number): number => (HEIGHT - BOTTOM) * (1 - fps / most) + 2;
  const line = (of: (r: Row) => number): string => rows.map((r, i) => `${i ? 'L' : 'M'}${round(x(i ? r.at : 0))} ${round(y(of(r)))}`).join('');
  const goal = rows.at(-1)?.target ?? 0, base = y(0), minutes = end / 60, step = minutes > 6 ? 2 : 1, ticks: string[] = [];
  for (let m = step; m <= minutes + 0.05; m += step) ticks.push(`<text x="${round(Math.min(x(m * 60), WIDTH - 8))}" y="${HEIGHT - 3}" text-anchor="middle">${m}</text>`);
  const mark = minute > 0 ? `<path class="heat-mark" d="M${round(x((minute - 1) * 60))} 2V${round(base)}"/>` : '';
  return `<svg class="heat-curve" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${label}"><path class="heat-axis" d="M${LEFT} ${round(base)}H${WIDTH - 4}"/>${mark}`
    + `<path class="heat-goal" d="${line((r) => r.target)}"/><path class="heat-area" d="${line((r) => r.fps)}V${round(base)}H${LEFT}Z"/><path class="heat-line" d="${line((r) => r.fps)}"/>`
    + `<text x="${LEFT - 5}" y="${round(y(goal) + 4)}" text-anchor="end">${Math.round(goal)}</text><text x="${LEFT - 5}" y="${round(base + 1)}" text-anchor="end">0</text>${ticks.join('')}</svg>`;
}

async function copy(text: string, host: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Not allowed, or an old browser: the way of before.
    const area = el('textarea', 'heat-text');
    area.value = text;
    area.readOnly = true;
    host.append(area);
    area.select();
    const done = document.execCommand('copy');
    if (done) area.remove();
    return done;
  }
}

/** The result: three sentences, the curve, the text to copy. */
export function resultCard(ui: UiService, story: Story, rows: readonly Row[], report: string, close: () => void): HTMLElement {
  const title = el('h2', 'ui-name'), lead = el('p', 'heat-lead'), send = el('button', 'ui-button heat-main'), shut = el('button', 'ui-button'), figure = el('figure'), under = el('figcaption');
  ui.write(title, { tr: 'Isı testi', en: 'Heat test' });
  ui.write(lead, story.sentences[0]!);
  const more = story.sentences.slice(1).map((s) => {
    const p = el('p');
    ui.write(p, s);
    return p;
  });
  if (rows.length > 1) {
    figure.innerHTML = curve(rows, story.minute, ui.t(story.sentences[0]!));
    ui.write(under, { tr: 'Saniyedeki kare, dakika dakika. Kesik çizgi hedef.', en: 'Pictures a second, minute by minute. The dashed line is the goal.' });
    figure.append(under);
  } else figure.hidden = true;
  ui.write(send, { tr: 'Sonucu kopyala', en: 'Copy the result' });
  send.dataset.first = '';
  ui.write(shut, { tr: 'Kapat', en: 'Close' });
  const words = el('div', 'heat-story', title, lead, ...more);
  const card = el('div', 'heat-card ui-panel', words, figure, el('div', 'heat-buttons', send, shut)), root = el('div', 'heat-cover ui-hit', card);
  send.addEventListener('click', () => void copy(report, card).then((ok) => ui.write(send, ok ? { tr: 'Kopyalandı', en: 'Copied' } : { tr: 'Alttaki yazıyı seçip kopyala', en: 'Select and copy the text below' })));
  shut.addEventListener('click', close);
  root.addEventListener('ui:cancel', close);
  return root;
}
