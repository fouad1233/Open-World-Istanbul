import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import { clamp, hash2 } from '@core';

/** The warm room: dome with star lights, the hot stone, steam. */
function room(f: ActivityFrame, heat: number): { cx: number; floor: number; u: number } {
  const { g, w, h } = f, cx = w / 2, floor = h * 0.72, u = Math.min(w / 11, h / 8);
  const wall = g.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#5b5348');
  wall.addColorStop(0.55, '#a59a86');
  wall.addColorStop(1, '#6e6556');
  g.fillStyle = wall;
  g.fillRect(0, 0, w, h);
  // Dome with its bottle-glass stars and the light that falls through them.
  const dome = g.createRadialGradient(cx, h * 0.02, 10, cx, h * 0.02, w * 0.5);
  dome.addColorStop(0, '#8f8574');
  dome.addColorStop(1, '#4d463c');
  g.fillStyle = dome;
  g.beginPath();
  g.ellipse(cx, 0, w * 0.47, h * 0.42, 0, 0, Math.PI);
  g.fill();
  for (let ring = 1; ring < 4; ring++) for (let i = 0; i < ring * 5 + 2; i++) {
    const a = ((i + 0.5) / (ring * 5 + 2)) * Math.PI, x = cx + Math.cos(a) * w * 0.12 * ring, y = Math.sin(a) * h * 0.115 * ring;
    g.fillStyle = 'rgb(255 244 214 / .045)';
    g.beginPath();
    g.moveTo(x - 7, y);
    g.lineTo(x + 7, y);
    g.lineTo(x + 60 + (x - cx) * 0.25, floor);
    g.lineTo(x - 20 + (x - cx) * 0.25, floor);
    g.fill();
    g.fillStyle = '#fff6da';
    g.beginPath();
    for (let k = 0; k < 12; k++) {
      const q = (k / 12) * Math.PI * 2, r = (k % 2 ? 0.45 : 1) * Math.max(6, u * 0.11);
      g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r * 0.8);
    }
    g.fill();
  }
  // Pointed niches with basins.
  for (const side of [-1, 1]) for (const n of [0.62, 0.9]) {
    const x = cx + side * n * w * 0.46, nw = u * 0.85;
    g.fillStyle = '#4c453b';
    g.beginPath();
    g.moveTo(x - nw, floor);
    g.lineTo(x - nw, floor - u * 1.7);
    g.quadraticCurveTo(x - nw, floor - u * 2.7, x, floor - u * 3.1);
    g.quadraticCurveTo(x + nw, floor - u * 2.7, x + nw, floor - u * 1.7);
    g.lineTo(x + nw, floor);
    g.fill();
    f.plate(x - nw * 0.6, floor - u * 0.75, nw * 1.2, u * 0.5, '#e6dfd0', u * 0.16);
    g.strokeStyle = '#c9a14c';
    g.lineWidth = u * 0.09;
    g.beginPath();
    g.moveTo(x, floor - u * 1.6);
    g.lineTo(x, floor - u * 1.25);
    g.stroke();
  }
  const ground = g.createLinearGradient(0, floor, 0, h);
  ground.addColorStop(0, '#cfc6b4');
  ground.addColorStop(1, '#8f8675');
  g.fillStyle = ground;
  g.fillRect(0, floor, w, h - floor);
  // The hot stone, an octagon of grey marble.
  for (const [dy, c] of [[u * 0.75, '#9b9383'], [0, '#ece6d9']] as const) {
    g.fillStyle = c;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      g.lineTo(cx + Math.cos(a) * u * 3.5, floor + dy + Math.sin(a) * u * 0.95);
    }
    g.fill();
  }
  g.strokeStyle = 'rgb(120 112 100 / .3)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.moveTo(cx - u * 2.7 + i * u * 0.6, floor - u * 0.6);
    g.bezierCurveTo(cx - u * 2.2 + i * u * 0.6, floor - u * 0.1, cx - u * 3 + i * u * 0.6, floor + u * 0.3, cx - u * 2.3 + i * u * 0.6, floor + u * 0.75);
    g.stroke();
  }
  // The guest, face down, with a chequered cloth; the skin tells how warm it is.
  const skin = `rgb(${205 + heat * 35} ${156 - heat * 40} ${122 - heat * 30})`;
  g.fillStyle = skin;
  g.beginPath();
  g.arc(cx - u * 2.15, floor - u * 0.32, u * 0.34, 0, 7);
  g.fill();
  g.fillStyle = '#2b1d14';
  g.beginPath();
  g.arc(cx - u * 2.22, floor - u * 0.4, u * 0.33, 2.2, 5.6);
  g.fill();
  g.fillStyle = skin;
  g.beginPath();
  g.moveTo(cx - u * 1.85, floor - u * 0.12);
  g.bezierCurveTo(cx - u * 1.5, floor - u * 0.86, cx - u * 0.7, floor - u * 0.62, cx, floor - u * 0.6);
  g.bezierCurveTo(cx + u * 1, floor - u * 0.72, cx + u * 1.7, floor - u * 0.42, cx + u * 2.6, floor - u * 0.24);
  g.lineTo(cx + u * 2.6, floor + u * 0.04);
  g.lineTo(cx - u * 1.85, floor + u * 0.1);
  g.fill();
  g.save();
  g.beginPath();
  g.moveTo(cx - u * 0.1, floor - u * 0.68);
  g.bezierCurveTo(cx + u * 0.6, floor - u * 0.86, cx + u * 1.1, floor - u * 0.66, cx + u * 1.35, floor - u * 0.52);
  g.lineTo(cx + u * 1.4, floor + u * 0.1);
  g.lineTo(cx - u * 0.1, floor + u * 0.14);
  g.clip();
  g.fillStyle = '#efe6d4';
  g.fillRect(cx - u, floor - u, u * 3, u * 2);
  g.fillStyle = 'rgb(178 32 42 / .7)';
  for (let i = 0; i < 9; i++) g.fillRect(cx - u * 0.2 + i * u * 0.22, floor - u, u * 0.1, u * 2);
  for (let i = 0; i < 6; i++) g.fillRect(cx - u, floor - u * 0.9 + i * u * 0.22, u * 3, u * 0.1);
  g.restore();
  return { cx, floor, u };
}

function steam(f: ActivityFrame, heat: number): void {
  const { g, w, h } = f;
  for (let i = 0; i < 16; i++) {
    const k = (f.t * (0.03 + hash2(i, 1) * 0.04) + hash2(i, 2)) % 1, x = hash2(i, 3) * w + Math.sin(f.t * 0.3 + i) * 40, y = h * (0.95 - k * 0.8), r = w * (0.08 + k * 0.12);
    const puff = g.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, `rgb(255 252 244 / ${(0.05 + heat * 0.13) * Math.sin(Math.PI * k)})`);
    puff.addColorStop(1, 'rgb(255 252 244 / 0)');
    g.fillStyle = puff;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}

export default {
  id: 'hamam',
  title: { tr: 'Hamam sefası', en: 'Turkish bath' },
  prompt: { tr: 'Hamama gir', en: 'Go into the bath' },
  hint: { tr: 'Önce göbektaşında ısın, sonra keseye sağ sol eşlik et, en son köpüğü patlatmadan şişir.', en: 'Warm up on the hot stone, follow the glove left and right, then blow up the foam without bursting it.' },
  mode: 'board',
  hours: [8, 23],
  places: [
    { at: [41.00845, 28.97508], headingDeg: 90, name: { tr: 'Çifte kubbeli hamam, Cağaloğlu', en: 'Twin-domed bath, Cağaloğlu' } },
    { at: [41.02667, 28.98075], headingDeg: 210, name: { tr: 'Kaptan hamamı, Tophane', en: 'The captain’s bath, Tophane' } },
  ],
  host: { archetype: 'bath-attendant', at: [0.9, 0, -0.9], yaw: 2.4 },
  async play(s) {
    const { keys, rng } = s, price = s.game.services.tryGet('economy')?.price?.('service.hammam') ?? 900;
    const answer = await s.ask({ speaker: { tr: 'Tellak Bekir', en: 'Bekir the attendant' }, text: { tr: `Kese köpük ${price} ₺. Peştamal bizden, nalın sende kayar, dikkat.`, en: `Scrub and foam, ₺${price}. The cloth is on us; mind the clogs, they slip.` }, options: [{ text: { tr: 'Tamam, yatır beni', en: 'All right, put me on the stone' } }, { text: { tr: 'Başka zaman', en: 'Some other time' } }] });
    if (answer !== 0 || !s.pay(price, 'activity:hamam')) return;
    s.sound('water.drip');
    const flow = s.sound('home.tap', { loop: true, volume: 0.25 });
    let heat = 0.15, joy = 0;

    // 1. Keep the warmth in the green.
    s.line({ tr: 'Isınma', en: 'Warming up' });
    s.button({ tr: 'Soğuk su dök', en: 'Pour cold water' });
    let splash = 0;
    s.draw((f) => {
      const { cx, floor, u } = room(f, heat);
      if (splash > 0) for (let i = 0; i < 24; i++) f.plate(cx - u * 1.6 + hash2(i, 9) * u * 3, floor - u * (0.6 + splash * 2 * hash2(i, 8)), 4, 12, 'rgb(190 225 240 / .8)', 2);
      steam(f, heat);
      f.gauge(f.w / 2 - 150, f.free.y + f.free.h - 22, 300, 15, heat, { good: [0.55, 0.8], needle: true });
    });
    for (let t = 0, rate = 0.16; t < 12;) {
      const dt = await s.frame();
      t += dt;
      splash = Math.max(0, splash - dt * 2);
      rate = clamp(rate + rng.range(-0.3, 0.33) * dt, 0.1, 0.3);
      heat = clamp(heat + rate * dt, 0, 1);
      if (heat > 0.55 && heat < 0.8) joy += dt / 12;
      if (keys.hit('main') || keys.pointer?.hit) {
        heat = Math.max(0, heat - 0.2);
        splash = 1;
        s.sound('water.splash');
      }
    }

    // 2. The glove: left and right by turns, in time.
    s.line({ tr: 'Kese', en: 'The scrub' });
    s.button(null);
    let side = 1, beat = 0, dirt = 1, mark = 0, good = 0;
    const pace = 0.62;
    s.draw((f) => {
      const { cx, floor, u } = room(f, heat), x = cx - u * 0.75 + mark * u * 0.62;
      for (let i = 0; i < dirt * 46; i++) f.plate(cx - u * 1.6 + hash2(i, 21) * u * 1.6, floor - u * (0.12 + hash2(i, 22) * 0.42), u * 0.1, u * 0.025, 'rgb(90 70 56 / .75)', 2);
      f.plate(x - u * 0.24, floor - u * 0.95, u * 0.48, u * 0.42, '#1f2429', u * 0.12);
      steam(f, heat);
      const y = f.free.y + f.free.h - 40, near = 1 - clamp(Math.abs(beat) / pace, 0, 1);
      for (const k of [-1, 1]) {
        const on = k === side;
        f.plate(f.w / 2 + k * 90 - 34, y - 30, 68, 60, on ? `rgb(236 106 168 / ${0.35 + near * 0.65})` : 'rgb(12 18 25 / .6)', 14);
        f.text(k < 0 ? '←' : '→', f.w / 2 + k * 90, y, { size: 30, weight: 800 });
      }
    });
    beat = pace;
    for (let n = 0; n < 22;) {
      beat -= await s.frame();
      mark += (-side * 1 * clamp(beat / pace, -1, 1) - mark) * 0.3;
      const p = keys.pointer?.hit ? (keys.pointer.x < window.innerWidth / 2 ? -1 : 1) : keys.hit('left') ? -1 : keys.hit('right') ? 1 : 0;
      if (p || beat < -0.3) {
        const hit = p === side && Math.abs(beat) < 0.24;
        if (hit) {
          good++;
          dirt = Math.max(0, dirt - 1 / 18);
          s.sound('activity.brush', { rate: rng.range(0.6, 0.75) });
        }
        n++;
        side = -side;
        beat += pace;
      }
    }
    joy += good / 22;
    s.toast(good > 17 ? { tr: 'Pırıl pırıl oldun', en: 'Clean as a whistle' } : { tr: 'Bu kir seninle büyümüş', en: 'That dirt grew up with you' });

    // 3. The foam bag: blow, stop in time.
    s.line({ tr: 'Köpük', en: 'The foam' });
    s.button({ tr: 'Basılı tut: şişir', en: 'Hold to blow' });
    let size = 0;
    const goal = rng.range(0.66, 0.84);
    s.draw((f) => {
      const { cx, floor, u } = room(f, heat);
      for (let i = 0; i < 120 * size; i++) {
        const a = hash2(i, 41) * Math.PI, r = Math.sqrt(hash2(i, 42)) * u * (0.4 + size * 2.1), b = u * (0.1 + hash2(i, 43) * 0.22);
        f.g.fillStyle = `rgb(255 255 255 / ${0.55 + hash2(i, 44) * 0.4})`;
        f.g.beginPath();
        f.g.arc(cx - u * 0.4 + Math.cos(a) * r, floor - u * 0.35 - Math.sin(a) * r * 0.62, b, 0, 7);
        f.g.fill();
      }
      steam(f, heat);
      f.gauge(f.w / 2 - 150, f.free.y + f.free.h - 22, 300, 15, size, { good: [goal - 0.09, goal + 0.09], needle: true });
    });
    while (!keys.down('main')) await s.frame();
    while (keys.down('main') && size < 1) size += (await s.frame()) * (0.3 + size * 0.45);
    const fluffy = Math.abs(size - goal) < 0.09;
    if (fluffy) joy += 1;
    s.sound(size >= 1 ? 'activity.pop' : 'activity.bubble');
    s.toast(fluffy ? { tr: 'Bulut gibi köpük!', en: 'Foam like a cloud!' } : size >= 1 ? { tr: 'Patladı, her yer köpük', en: 'It burst; foam everywhere' } : { tr: 'Cılız kaldı', en: 'A bit thin' });
    await s.wait(1.6);
    flow?.stop(0.5);
    const player = s.game.services.get('player'), stars = clamp(Math.round(joy * 1.7), 1, 5);
    player.heal(40 + stars * 12);
    player.stamina = 1;
    s.record(stars);
    s.button(null);
    s.say({ tr: 'Sıhhatler olsun! Bir de gazoz iç, tam olsun.', en: 'Good health to you! Have a lemonade and it is perfect.' }, 4, { tr: 'Tellak Bekir', en: 'Bekir' });
    s.toast({ tr: `Keyif: ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}`, en: `Bliss: ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}` });
    await s.wait(3);
  },
} satisfies ActivityDef;
