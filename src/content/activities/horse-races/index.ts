import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import { hash2 } from '@core';
import { field, LENGTH, Race, type Horse } from './race.ts';

const STAKES = [50, 200, 1000];

function horse(g: CanvasRenderingContext2D, x: number, y: number, s: number, h: Horse, gait: number, number: number): void {
  g.save();
  g.translate(x, y + Math.sin(gait * 2) * s * 0.04);
  g.lineCap = 'round';
  const leg = (hx: number, phase: number, front: boolean, dark: boolean): void => {
    const a = Math.sin(gait + phase) * 0.95, k = Math.max(0, Math.cos(gait + phase)) * 0.9, kx = hx + Math.sin(a) * s * 0.22, ky = s * 0.12 + Math.cos(a) * s * 0.2;
    g.strokeStyle = dark ? '#1a110c' : h.color;
    g.lineWidth = s * 0.075;
    g.beginPath();
    g.moveTo(hx, s * 0.1);
    g.lineTo(kx, ky);
    g.lineTo(kx + Math.sin(a - k * (front ? 1 : 1.1)) * s * 0.2, ky + Math.cos(a - k) * s * 0.22);
    g.stroke();
  };
  leg(-s * 0.3, 0.5, false, true);
  leg(s * 0.3, 2.7, true, true);
  g.fillStyle = h.color;
  g.beginPath();
  g.ellipse(0, 0, s * 0.44, s * 0.17, -0.04, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(s * 0.24, -s * 0.1);
  g.quadraticCurveTo(s * 0.46, -s * 0.3, s * 0.62, -s * 0.36);
  g.lineTo(s * 0.86, -s * 0.24);
  g.lineTo(s * 0.8, -s * 0.16);
  g.lineTo(s * 0.62, -s * 0.2);
  g.quadraticCurveTo(s * 0.52, -s * 0.05, s * 0.4, s * 0.08);
  g.fill();
  g.strokeStyle = '#1a110c';
  g.lineWidth = s * 0.06;
  g.beginPath();
  g.moveTo(s * 0.3, -s * 0.2);
  g.quadraticCurveTo(s * 0.44, -s * 0.36, s * 0.6, -s * 0.39);
  g.moveTo(-s * 0.42, -s * 0.05);
  g.quadraticCurveTo(-s * 0.62, -s * 0.12 + Math.sin(gait) * s * 0.04, -s * 0.76, s * 0.02);
  g.stroke();
  leg(-s * 0.32, 0, false, false);
  leg(s * 0.32, 2.2, true, false);
  // Saddle cloth with the number, jockey bent over the neck.
  g.fillStyle = '#f7f1e6';
  g.fillRect(-s * 0.13, -s * 0.15, s * 0.24, s * 0.2);
  g.fillStyle = h.silk;
  g.beginPath();
  g.ellipse(s * 0.08, -s * 0.34, s * 0.2, s * 0.1, 0.42, 0, 7);
  g.fill();
  g.beginPath();
  g.arc(s * 0.27, -s * 0.43, s * 0.075, 0, 7);
  g.fill();
  g.strokeStyle = '#f7f1e6';
  g.lineWidth = s * 0.06;
  g.beginPath();
  g.moveTo(-s * 0.04, -s * 0.28);
  g.lineTo(s * 0.12, -s * 0.16);
  g.lineTo(s * 0.02, -s * 0.04);
  g.stroke();
  g.fillStyle = '#151d27';
  g.font = `800 ${s * 0.17}px Archivo, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(number), -s * 0.01, -s * 0.045);
  g.restore();
}

function track(f: ActivityFrame, horses: readonly Horse[], race: Race, bet: number): void {
  const { g } = f, { x, y, w, h } = f.free, lead = Math.max(...race.at), from = Math.max(-20, lead - 74), px = w / 100, lane = (h * 0.68) / horses.length, top = y + h * 0.28;
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 14);
  g.clip();
  const sky = g.createLinearGradient(0, y, 0, top);
  sky.addColorStop(0, '#8fc2e6');
  sky.addColorStop(1, '#e8eef0');
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  // Grandstand with a crowd, then trees, both slower than the track.
  for (let i = 0; i < 60; i++) {
    const bx = x + ((i * 46 - from * px * 0.35) % (60 * 46) + 60 * 46) % (60 * 46) - 60;
    if (bx > x + w) continue;
    if (i % 14 < 7) {
      g.fillStyle = '#d6d2c8';
      g.fillRect(bx, top - h * 0.19, 47, h * 0.19);
      g.fillStyle = '#6f7f8c';
      g.fillRect(bx, top - h * 0.215, 47, h * 0.03);
      for (let c = 0; c < 24; c++) {
        g.fillStyle = ['#c8202c', '#f3d06b', '#2f5fa0', '#f7f1e6', '#3a3a40'][Math.floor(hash2(i * 24 + c, 3) * 5)]!;
        const jump = Math.abs(Math.sin(f.t * 6 + c + i)) * 3 * (lead > LENGTH * 0.7 ? 2 : 0.5);
        g.fillRect(bx + (c % 8) * 5.8, top - h * 0.15 + Math.floor(c / 8) * h * 0.045 - jump, 4, 6);
      }
    } else {
      g.fillStyle = i % 2 ? '#3f6b3a' : '#527d45';
      g.beginPath();
      g.arc(bx + 20, top - h * 0.07, h * (0.07 + hash2(i, 7) * 0.05), 0, 7);
      g.fill();
    }
  }
  const sand = g.createLinearGradient(0, top, 0, y + h);
  sand.addColorStop(0, '#b98e62');
  sand.addColorStop(1, '#d4ab7b');
  g.fillStyle = sand;
  g.fillRect(x, top, w, h);
  g.strokeStyle = '#f7f1e6';
  g.lineWidth = 3;
  for (const ry of [top - 4, y + h - 5]) {
    g.beginPath();
    g.moveTo(x, ry);
    g.lineTo(x + w, ry);
    g.stroke();
    for (let m = Math.floor(from / 8) * 8; m < from + 104; m += 8) g.fillRect(x + (m - from) * px, ry, 3, 13);
  }
  for (let m = Math.floor(from / 100) * 100; m < from + 104; m += 100) if (m > 0 && m < LENGTH) f.text(`${LENGTH - m} m`, x + (m - from) * px, top - 18, { size: 14, color: '#151d27', weight: 750 });
  const end = x + (LENGTH - from) * px;
  for (let i = 0; i < 20; i++) for (const k of [0, 1]) {
    g.fillStyle = (i + k) % 2 ? '#151d27' : '#f7f1e6';
    g.fillRect(end + k * 9, top + (i * (y + h - top)) / 20, 9, (y + h - top) / 20);
  }
  for (const [i, hr] of horses.entries()) {
    const hx = x + (Math.min(race.at[i]!, LENGTH + 60) - from) * px, hy = top + (i + 0.45) * lane, s = Math.min(lane * 1.55, w * 0.09);
    if (i === bet) {
      g.fillStyle = 'rgb(236 106 168 / .28)';
      g.fillRect(x, top + i * lane, w, lane);
    }
    g.fillStyle = 'rgb(60 40 20 / .3)';
    g.beginPath();
    g.ellipse(hx, hy + s * 0.5, s * 0.55, s * 0.06, 0, 0, 7);
    g.fill();
    horse(g, hx, hy, s, hr, race.at[i]! * 0.42 + i, i + 1);
    for (let d = 0; d < 4; d++) {
      const k = (f.t * 3 + d * 0.25 + i * 0.1) % 1;
      g.fillStyle = `rgb(205 170 128 / ${0.55 * (1 - k)})`;
      g.beginPath();
      g.arc(hx - s * (0.35 + k * 0.7), hy + s * (0.48 - k * 0.12), s * (0.04 + k * 0.1), 0, 7);
      g.fill();
    }
  }
  g.restore();
}

export default {
  id: 'horse-races',
  title: { tr: 'At yarışı', en: 'Horse races' },
  prompt: { tr: 'Kupon yap', en: 'Place a bet' },
  hint: { tr: 'Atını seç, parayı yatır, bağır. Düğmeye bastıkça atın duyar; en azından öyle hissedersin.', en: 'Pick a horse, put your money down and shout. It may even hear you, or at least it feels that way.' },
  mode: 'board',
  hours: [10, 23],
  places: [
    { at: [40.98960, 28.90450], headingDeg: 200, name: { tr: 'Ganyan gişesi, Veliefendi', en: 'Betting window, Veliefendi' } },
    { at: [41.02330, 28.97620], headingDeg: 110, name: { tr: 'Ganyan bayii, Karaköy', en: 'Betting shop, Karaköy' } },
    { at: [41.04300, 29.00500], headingDeg: 200, name: { tr: 'Ganyan bayii, Beşiktaş', en: 'Betting shop, Beşiktaş' } },
  ],
  host: { archetype: 'elder-man', at: [0.8, 0, -0.9], yaw: 2.6 },
  async play(s) {
    const { rng, keys } = s;
    s.pose('phone');
    for (;;) {
      const horses = field(rng), race = new Race(horses, rng), ranked = horses.map((h, i) => ({ h, i })).sort((a, b) => a.h.odds - b.h.odds);
      const n = await s.ask({ text: { tr: `Bugünkü koşu ${LENGTH} metre. Kime oynuyorsun?`, en: `Today’s race is ${LENGTH} metres. Who is your horse?` }, options: ranked.slice(0, 6).map(({ h, i }) => ({ text: { tr: `${i + 1}. ${h.name}  ×${h.odds}  ${h.form.tr}`, en: `${i + 1}. ${h.name}  ×${h.odds}  ${h.form.en}` } })) });
      if (n < 0) return;
      const { h: mine, i: bet } = ranked[n]!, k = await s.ask({ text: { tr: `${mine.name}, bire ${mine.odds}. Ne kadar?`, en: `${mine.name} at ${mine.odds}. How much?` }, options: STAKES.map((v) => ({ text: { tr: `${v} ₺`, en: `₺${v}` } })) }), stake = STAKES[k];
      if (!stake || !s.pay(stake, 'activity:horse-races')) return;
      s.draw((f) => track(f, horses, race, bet));
      s.button({ tr: 'Deh!', en: 'Go!' });
      s.sound('activity.whistle');
      const crowd = s.sound('people.crowd', { loop: true, volume: 0.5 });
      let hoof = 0, shout = 0;
      while (!race.over) {
        const dt = await s.frame();
        race.update(dt);
        const place = race.at.filter((v) => v > race.at[bet]!).length + 1;
        s.line({ tr: `${mine.name}: ${place}. sırada`, en: `${mine.name}: number ${place}` });
        crowd?.setParam('intensity', Math.min(1, race.at[bet]! / LENGTH));
        if ((hoof -= dt) < 0) {
          hoof = 0.1;
          s.sound('activity.clack', { rate: rng.range(0.3, 0.45), volume: 0.35 });
        }
        if (keys.hit('main') && (shout -= dt) < 0) {
          shout = 0.02;
          s.say(rng.pick([{ tr: `Hadi ${mine.name}!`, en: `Come on, ${mine.name}!` }, { tr: 'Aç açıl oğlum!', en: 'Open up, boy!' }, { tr: 'Kira parası o, koş!', en: 'That is the rent, run!' }]), 1.5);
        }
      }
      crowd?.stop(1);
      const won = race.order[0] === bet, place = race.order.indexOf(bet) + 1, prize = Math.round(stake * mine.odds);
      s.button(null);
      await s.wait(0.8);
      s.draw(null);
      if (won) s.earn(prize, 'activity:horse-races');
      if (won) s.record(prize);
      if (!(await s.again(won ? { tr: `${mine.name} burun farkıyla! ${prize} ₺ cepte.`, en: `${mine.name} by a nose! ₺${prize} in your pocket.` } : { tr: `${horses[race.order[0]!]!.name} kazandı, seninki ${place}. oldu. Kupon yere atılmaz, çöpe.`, en: `${horses[race.order[0]!]!.name} wins, yours came in number ${place}. Tickets go into the bin, not on the floor.` }, won))) return;
    }
  },
} satisfies ActivityDef;
