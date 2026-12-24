import type { ActivityDef } from '@contracts/ext/activities.ts';
import { hash2 } from '@core';
import { BURNT, COLUMNS, Pan, READY } from './pan.ts';

const PAY = 9;

export default {
  id: 'chestnuts',
  title: { tr: 'Kestane közleme', en: 'Roasting chestnuts' },
  prompt: { tr: 'Kestane tezgâhına geç', en: 'Take over the chestnut stall' },
  hint: { tr: 'Kestane altın rengi olunca bir dokun çevir, öbür yüzü de olunca bir daha dokun, külaha at. Kararan yanmıştır.', en: 'When a chestnut is golden, tap to turn it; when the other side is golden too, tap to bag it. Black means burnt.' },
  mode: 'board',
  places: [
    { at: [41.03520, 28.98130], headingDeg: 20, name: { tr: 'Kestane tezgâhı, İstiklal', en: 'Chestnut stall, İstiklal' } },
    { at: [41.01790, 28.97230], headingDeg: 200, name: { tr: 'Kestane tezgâhı, Eminönü', en: 'Chestnut stall, Eminönü' } },
  ],
  host: { archetype: 'chestnut-seller', at: [1.2, 0, -0.5], yaw: 1.2 },
  async play(s) {
    const { keys, rng } = s;
    s.pose('cook', { hold: null });
    s.look({ from: [1.6, 1.8, -2], to: [0, 1, 0], fov: 46, cut: true });
    const fire = s.sound('home.fry', { loop: true, volume: 0.25 });
    s.say({ tr: 'Ben bir çay içip geleyim, tezgâh sana emanet. Kestane kebap, yemesi sevap!', en: 'I’m off for a tea, the stall is yours. Hot chestnuts, get them while they last!' }, 5);
    for (;;) {
      const pan = new Pan(() => rng.next());
      let cursor = 7, left = 60, spark = 0, box = { x: 0, y: 0, cell: 1 };
      const pops: Array<{ i: number; t: number; good: boolean }> = [];
      let time = 0;
      s.button({ tr: 'Çevir', en: 'Turn' });
      s.draw((f) => {
        const { g } = f, cell = Math.min(f.free.w / (COLUMNS + 1.4), f.free.h / 4.3), w = cell * COLUMNS, h = cell * 3, cx = f.w / 2, cy = f.free.y + f.free.h / 2;
        box = { x: cx - w / 2, y: cy - h / 2, cell };
        // Glow of the coals through the holes of the pan.
        g.shadowColor = 'rgb(255 110 30 / .8)';
        g.shadowBlur = 46 + Math.sin(f.t * 7) * 8;
        g.fillStyle = '#2b2624';
        g.beginPath();
        g.roundRect(cx - w / 2 - cell * 0.45, cy - h / 2 - cell * 0.45, w + cell * 0.9, h + cell * 0.9, cell * 0.7);
        g.fill();
        g.shadowBlur = 0;
        g.shadowColor = 'transparent';
        const iron = g.createRadialGradient(cx, cy, 10, cx, cy, w * 0.6);
        iron.addColorStop(0, '#5a4a40');
        iron.addColorStop(1, '#2d2825');
        g.fillStyle = iron;
        g.beginPath();
        g.roundRect(cx - w / 2 - cell * 0.3, cy - h / 2 - cell * 0.3, w + cell * 0.6, h + cell * 0.6, cell * 0.6);
        g.fill();
        for (let i = 0; i < 90; i++) {
          g.fillStyle = `rgb(255 ${110 + hash2(i, 4) * 80} 40 / ${0.4 + 0.35 * Math.sin(f.t * (2 + hash2(i, 5) * 3) + i)})`;
          g.beginPath();
          g.arc(cx - w / 2 + ((i % 15) + 0.5) * (w / 15), cy - h / 2 + (Math.floor(i / 15) + 0.5) * (h / 6), cell * 0.055, 0, 7);
          g.fill();
        }
        for (const [i, c] of pan.nuts.entries()) {
          const x = box.x + ((i % COLUMNS) + 0.5) * cell, y = box.y + (Math.floor(i / COLUMNS) + 0.5) * cell, r = cell * 0.36;
          if (cursor === i) {
            g.strokeStyle = '#ec6aa8';
            g.lineWidth = 3;
            g.beginPath();
            g.arc(x, y, cell * 0.46, 0, 7);
            g.stroke();
          }
          if (!c) continue;
          const k = Math.min(1.15, c.heat), hop = Math.max(0, 1 - (time - c.turnedAt) * 4);
          // Raw brown to gold to black.
          const col = k < READY ? [84 + k * 90, 44 + k * 52, 26 + k * 10] : k < BURNT ? [214, 150, 62] : [38, 28, 24];
          g.save();
          g.translate(x, y - Math.sin(hop * Math.PI) * cell * 0.35);
          g.rotate(hash2(i, c.id) * 6 + hop * 3);
          g.fillStyle = 'rgb(0 0 0 / .4)';
          g.beginPath();
          g.ellipse(3, 6, r, r * 0.86, 0, 0, 7);
          g.fill();
          const shell = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
          shell.addColorStop(0, `rgb(${col.map((v) => Math.min(255, v + 60)).join(' ')})`);
          shell.addColorStop(1, `rgb(${col.join(' ')})`);
          g.fillStyle = shell;
          g.beginPath();
          g.moveTo(0, -r * 1.06);
          g.bezierCurveTo(r * 1.1, -r * 0.75, r * 1.12, r * 0.55, 0, r * 0.88);
          g.bezierCurveTo(-r * 1.12, r * 0.55, -r * 1.1, -r * 0.75, 0, -r * 1.06);
          g.fill();
          // The cut that opens with the heat.
          g.fillStyle = k < BURNT ? '#f5dfa4' : '#15100e';
          g.beginPath();
          g.ellipse(0, r * 0.05, r * 0.52, r * (0.05 + Math.min(1, k) * 0.16), 0, 0, 7);
          g.fill();
          g.restore();
          if (c.turned) f.text('2', x + cell * 0.33, y - cell * 0.33, { size: 13, color: '#f3d06b', weight: 800 });
          if (k >= READY && k < BURNT) {
            g.strokeStyle = `rgb(243 208 107 / ${0.5 + 0.4 * Math.sin(f.t * 9)})`;
            g.lineWidth = 3;
            g.beginPath();
            g.arc(x, y, cell * 0.41, 0, 7);
            g.stroke();
          }
        }
        for (const p of pops) {
          const age = time - p.t;
          if (age < 0.8) f.text(p.good ? `+${PAY} ₺` : '×', box.x + ((p.i % COLUMNS) + 0.5) * cell, box.y + (Math.floor(p.i / COLUMNS) + 0.4 - age) * cell, { size: 20, weight: 800, color: p.good ? '#7bd389' : '#ff6a5c' });
        }
      });
      while (left > 0) {
        const dt = await s.frame(), p = keys.pointer;
        left -= dt;
        time += dt;
        pan.update(dt);
        if ((spark -= dt) < 0) {
          spark = rng.range(0.5, 1.6);
          s.sound('activity.crackle', { volume: 0.6 });
        }
        s.line({ tr: `Külahta ${pan.good}   yanan ${pan.burnt}   ${Math.ceil(left)} sn`, en: `In the bag ${pan.good}   burnt ${pan.burnt}   ${Math.ceil(left)} s` });
        const row = Math.floor(cursor / COLUMNS), column = cursor % COLUMNS;
        if (!p?.down) cursor = ((row + Number(keys.hit('down')) - Number(keys.hit('up')) + 3) % 3) * COLUMNS + ((column + Number(keys.hit('right')) - Number(keys.hit('left')) + COLUMNS) % COLUMNS);
        let act = keys.hit('main') && !p?.hit;
        if (p?.hit) {
          const c = Math.floor((p.x - box.x) / box.cell), r = Math.floor((p.y - box.y) / box.cell);
          if (c >= 0 && c < COLUMNS && r >= 0 && r < 3) (cursor = r * COLUMNS + c), (act = true);
        }
        const done = act ? pan.touch(cursor, time) : null;
        if (!done) continue;
        s.sound(done === 'turned' ? 'activity.tile' : done === 'good' ? 'home.garbage-bag' : 'activity.pop', { volume: 0.6, rate: 1.2 });
        if (done !== 'turned') pops.push({ i: cursor, t: time, good: done === 'good' });
      }
      const pay = pan.good * PAY, isNew = s.record(pan.good);
      s.earn(pay, 'activity:chestnuts');
      s.game.services.tryGet('inventory')?.items.has('chestnuts') && pan.good > 9 && s.game.services.get('inventory').add('chestnuts');
      s.game.events.emit('activity:feat', { id: 'chestnuts', feat: 'roasted', value: pan.good });
      if (!(await s.again({ tr: `${pan.good} kestane, ${pay} ₺.${isNew ? ' Rekor! Ustan duysa kıskanır.' : pan.burnt > 5 ? ' Gerisi kömür oldu.' : ''}`, en: `${pan.good} chestnuts, ₺${pay}.${isNew ? ' A record! Your master would be jealous.' : pan.burnt > 5 ? ' The rest is charcoal.' : ''}` }, isNew))) {
        fire?.stop(0.4);
        return;
      }
    }
  },
} satisfies ActivityDef;
