import type { LocalText } from '@contracts';
import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import { drawProp } from '@kit/props/index.ts';
import { Bout } from './bout.ts';

const RIVALS: ReadonlyArray<{ text: LocalText; speaker: LocalText; force: number; stake: number }> = [
  { text: { tr: 'Garson Tuncay (50 ₺)', en: 'Tuncay the waiter (₺50)' }, speaker: { tr: 'Tuncay', en: 'Tuncay' }, force: 0.8, stake: 50 },
  { text: { tr: 'Hamal Rıza (150 ₺)', en: 'Rıza the porter (₺150)' }, speaker: { tr: 'Rıza', en: 'Rıza' }, force: 1.02, stake: 150 },
  { text: { tr: 'Demirci Zeliha Abla (400 ₺)', en: 'Zeliha the blacksmith (₺400)' }, speaker: { tr: 'Zeliha Abla', en: 'Zeliha' }, force: 1.22, stake: 400 },
];
const PUSH: readonly LocalText[] = [{ tr: 'Hadi bakalım, al sana!', en: 'Here it comes!' }, { tr: 'Çay bardağı mı tutuyorsun?', en: 'Are you holding a tea glass?' }, { tr: 'Kolun ekmek görmemiş!', en: 'That arm has never seen bread!' }];

/** Two forearms on their elbows; `lean` -1 = player down, 1 = rival down. */
function paint(f: ActivityFrame, bout: Bout, sleeve: string): void {
  const { g } = f, cx = f.w / 2, u = Math.min(f.free.w / 7.6, f.free.h / 5.4), base = f.free.y + f.free.h * 0.78, shake = bout.burst ? Math.sin(f.t * 60) * u * 0.03 : 0;
  const top = g.createLinearGradient(0, base - u * 0.2, 0, base + u);
  top.addColorStop(0, '#a56d3c');
  top.addColorStop(1, '#5a351a');
  g.fillStyle = top;
  g.beginPath();
  g.moveTo(cx - u * 3.1, base - u * 0.25);
  g.lineTo(cx + u * 3.1, base - u * 0.25);
  g.lineTo(cx + u * 3.7, base + u * 0.8);
  g.lineTo(cx - u * 3.7, base + u * 0.8);
  g.fill();
  for (const side of [-1, 1]) f.plate(cx + side * u * 2.1 - u * 0.5, base + u * 0.02, u, u * 0.2, '#b3202a', u * 0.08);
  const hand = { x: cx + bout.lean * u * 1.75 + shake, y: base - u * (2.25 - Math.abs(bout.lean) * 1.65) };
  const arm = (side: number, skin: string, dark: string, cloth: string): void => {
    const elbow = { x: cx + side * u * 1.05, y: base + u * 0.12 }, shoulder = { x: cx + side * u * 3.3, y: base - u * 1.5 };
    g.lineCap = 'round';
    for (const [w, c, a, b] of [[u * 0.86, cloth, shoulder, elbow], [u * 0.72, dark, elbow, hand], [u * 0.6, skin, elbow, hand]] as const) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    // The muscle swells with the effort.
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse((elbow.x * 2 + hand.x) / 3, (elbow.y * 2 + hand.y) / 3, u * (0.4 + 0.07 * (side < 0 ? bout.effort : 1)), u * 0.52, Math.atan2(hand.y - elbow.y, hand.x - elbow.x) + Math.PI / 2, 0, 7);
    g.fill();
  };
  arm(1, '#b9835a', '#8b5c3a', sleeve);
  arm(-1, '#dba67c', '#a9744d', '#2f5fa0');
  // Two hands gripping: palms, four fingers over, thumb.
  g.save();
  g.translate(hand.x, hand.y);
  g.rotate(bout.lean * 0.9);
  g.fillStyle = '#b9835a';
  g.beginPath();
  g.roundRect(-u * 0.1, -u * 0.52, u * 0.58, u * 0.86, u * 0.24);
  g.fill();
  g.fillStyle = '#dba67c';
  g.beginPath();
  g.roundRect(-u * 0.48, -u * 0.46, u * 0.6, u * 0.84, u * 0.24);
  g.fill();
  g.lineWidth = u * 0.17;
  for (let i = 0; i < 4; i++) for (const [c, w] of [['#a9744d', 0.19], ['#dba67c', 0.15]] as const) {
    g.strokeStyle = c;
    g.lineWidth = u * w;
    g.beginPath();
    g.moveTo(-u * 0.05, -u * (0.36 - i * 0.18));
    g.lineTo(u * 0.36, -u * (0.33 - i * 0.18));
    g.stroke();
  }
  g.strokeStyle = '#c08a60';
  g.beginPath();
  g.moveTo(-u * 0.24, -u * 0.44);
  g.lineTo(u * 0.12, -u * 0.6);
  g.stroke();
  g.restore();
  if (bout.burst) for (let i = 0; i < 6; i++) {
    const a = -2.6 + i * 0.42, r = u * (0.85 + 0.12 * Math.sin(f.t * 30 + i));
    g.strokeStyle = '#ff6a5c';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(hand.x + Math.cos(a) * r, hand.y + Math.sin(a) * r);
    g.lineTo(hand.x + Math.cos(a) * (r + u * 0.25), hand.y + Math.sin(a) * (r + u * 0.25));
    g.stroke();
  }
  const w = Math.min(360, f.free.w - 20), y = f.free.y + f.free.h - 12;
  f.gauge(cx - w / 2, y, w, 12, bout.breath, { color: bout.breath < 0.25 ? '#ff6a5c' : '#74b8ea' });
  f.text({ tr: bout.burst ? 'Yükleniyor! Peş peşe bas!' : 'Nefesini ayarla', en: bout.burst ? 'He pushes! Press fast!' : 'Mind your breath' }, cx, y - 22, { size: 17, weight: 700, color: bout.burst ? '#ff6a5c' : '#f7f1e6' });
}

export default {
  id: 'arm-wrestling',
  title: { tr: 'Bilek güreşi', en: 'Arm wrestling' },
  prompt: { tr: 'Bilek güreşine otur', en: 'Sit down to arm-wrestle' },
  hint: { tr: 'Peş peşe bas, bilek devrilsin. Nefesin biterse gücün de biter; asıl gücünü rakip yüklenince harca.', en: 'Press again and again to push. Without breath you have no force; save it for the moments when he pushes.' },
  mode: 'board',
  places: [
    { at: [41.02255, 28.97500], headingDeg: 180, name: { tr: 'Bilek güreşi, Karaköy', en: 'Arm wrestling, Karaköy' } },
    { at: [41.01680, 28.96834], headingDeg: 90, name: { tr: 'Bilek güreşi, Tahtakale', en: 'Arm wrestling, Tahtakale' } },
  ],
  setup(b) {
    drawProp(b, 'table-wood', { z: -0.8 });
    drawProp(b, 'tea-stool', { z: 0 });
    drawProp(b, 'tea-stool', { z: -1.6 });
  },
  host: { archetype: 'worker', at: [0, 0, -1.6], yaw: Math.PI, animation: 'sit' },
  async play(s) {
    s.pose('sit', { at: [0, -0.07, 0] });
    s.look({ from: [2, 1.6, 0.6], to: [0, 0.9, -0.8], fov: 46, cut: true });
    for (;;) {
      const n = await s.ask({ text: { tr: 'Kime meydan okuyorsun?', en: 'Whom do you challenge?' }, options: RIVALS.map(({ text }) => ({ text })) }), rival = RIVALS[n];
      if (!rival || !s.pay(rival.stake, 'activity:arm-wrestling')) return;
      const bout = new Bout(rival.force, () => s.rng.next());
      s.draw((f) => paint(f, bout, ['#f2efe6', '#5b6b3a', '#7a2f2f'][n]!));
      s.button({ tr: 'Yüklen', en: 'Push' });
      for (const [i, t] of ['3', '2', '1'].entries()) {
        s.toast({ tr: t, en: t });
        s.sound('activity.clack', { rate: 1 + i * 0.1 });
        await s.wait(0.7);
      }
      s.toast({ tr: 'Başla!', en: 'Go!' });
      let was = false;
      while (!bout.winner) {
        const dt = await s.frame(), hit = s.keys.hit('main') || !!s.keys.pointer?.hit;
        bout.update(dt, hit);
        if (bout.burst && !was) s.say(s.rng.pick(PUSH), 2, rival.speaker);
        was = bout.burst;
      }
      s.sound('impact.wood');
      s.button(null);
      const won = bout.winner === 'player';
      s.toast(won ? { tr: 'Devirdin!', en: 'Down he goes!' } : { tr: 'Bileğin masada', en: 'Your wrist hits the table' });
      await s.wait(1.6);
      if (won) {
        s.earn(rival.stake * 2, 'activity:arm-wrestling');
        s.memory.wins = Number(s.memory.wins ?? 0) + 1;
        s.game.events.emit('activity:feat', { id: 'arm-wrestling', feat: 'won', value: n });
      }
      if (!(await s.again(won ? { tr: `${rival.speaker.tr} çayları ısmarladı, sen ${rival.stake * 2} ₺ aldın.`, en: `${rival.speaker.en} pays for the tea and you take ₺${rival.stake * 2}.` } : { tr: 'Bir tabak pilav ye, gel.', en: 'Eat a plate of rice and come back.' }, won))) return;
    }
  },
} satisfies ActivityDef;
