import type { LocalText } from '@contracts';
import { hash2 } from '@core';

export interface Target {
  id: string;
  name: LocalText;
  about: LocalText;
  /** Degrees to the right and over the horizon. */
  x: number;
  y: number;
  /** Radius in degrees as the eyepiece shows it. */
  size: number;
  paint(g: CanvasRenderingContext2D, r: number, t: number, phase: number): void;
}

type G = CanvasRenderingContext2D;

function ball(g: G, r: number, colors: readonly [string, string, string]): void {
  const skin = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  for (const [i, c] of colors.entries()) skin.addColorStop(i / 2, c);
  g.fillStyle = skin;
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.fill();
}

function stars(g: G, n: number, r: number, salt: number, color: string, size: number): void {
  for (let i = 0; i < n; i++) {
    const a = hash2(i, salt) * 6.283, d = hash2(i, salt + 1) ** 0.7 * r;
    g.fillStyle = color;
    g.globalAlpha = 0.35 + 0.65 * hash2(i, salt + 2);
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, size * (0.4 + hash2(i, salt + 3)), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
}

function haze(g: G, r: number, inner: string, outer: string, flat = 1): void {
  g.save();
  g.scale(1, flat);
  const mist = g.createRadialGradient(0, 0, 0, 0, 0, r);
  mist.addColorStop(0, inner);
  mist.addColorStop(1, outer);
  g.fillStyle = mist;
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.fill();
  g.restore();
}

export const SKY: readonly Target[] = [
  {
    id: 'moon', name: { tr: 'Ay', en: 'The Moon' }, x: 20, y: 38, size: 5.5,
    about: { tr: 'Kenarındaki kraterlere bak, gölgeler orada uzun. Üsküdar’ı mehtap diye övenler haklıymış.', en: 'Look at the craters near the edge, where the shadows are long.' },
    paint(g, r, _t, phase) {
      ball(g, r, ['#fffdf2', '#e6e0cd', '#b9b29c']);
      g.save();
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.clip();
      for (const [x, y, w, h] of [[-0.35, -0.35, 0.34, 0.28], [0.12, -0.42, 0.22, 0.2], [0.34, -0.12, 0.24, 0.2], [-0.52, 0.08, 0.26, 0.4], [0.62, -0.28, 0.1, 0.14], [0.2, 0.16, 0.18, 0.16]] as const) {
        g.fillStyle = 'rgb(110 108 104 / .45)';
        g.beginPath();
        g.ellipse(x * r, y * r, w * r, h * r, 0.3, 0, 7);
        g.fill();
      }
      for (let i = 0; i < 60; i++) {
        const x = (hash2(i, 31) * 2 - 1) * r, y = (hash2(i, 32) * 2 - 1) * r, c = r * (0.015 + hash2(i, 33) ** 4 * 0.09);
        g.fillStyle = 'rgb(90 86 78 / .38)';
        g.beginPath();
        g.arc(x, y, c, 0, 7);
        g.fill();
        g.strokeStyle = 'rgb(255 253 240 / .55)';
        g.lineWidth = c * 0.3;
        g.beginPath();
        g.arc(x, y, c, 0.4, 3);
        g.stroke();
      }
      // The dark side, with a hint of earthshine.
      g.fillStyle = 'rgb(9 14 26 / .93)';
      g.beginPath();
      g.arc(0, 0, r * 1.02, Math.PI / 2, -Math.PI / 2);
      g.ellipse(0, 0, Math.abs(1 - 2 * phase) * r, r * 1.02, 0, -Math.PI / 2, Math.PI / 2, phase > 0.5);
      g.fill();
      g.restore();
    },
  },
  {
    id: 'jupiter', name: { tr: 'Jüpiter', en: 'Jupiter' }, x: 62, y: 52, size: 2.6,
    about: { tr: 'Yanındaki dört nokta Galileo’nun gördüğü aylar. Her akşam yer değiştirirler.', en: 'The four dots are the moons Galileo saw. They change places every night.' },
    paint(g, r, t) {
      ball(g, r, ['#fff3da', '#e2c49a', '#8a6541']);
      g.save();
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.clip();
      for (const [y, h, c] of [[-0.62, 0.1, '#a67850'], [-0.28, 0.17, '#9c5f39'], [0.18, 0.15, '#a86b43'], [0.55, 0.1, '#b58a60']] as const) {
        g.fillStyle = c;
        g.globalAlpha = 0.6;
        g.fillRect(-r, y * r, 2 * r, h * r);
      }
      g.globalAlpha = 0.9;
      g.fillStyle = '#b2452c';
      g.beginPath();
      g.ellipse(r * 0.34, r * 0.36, r * 0.17, r * 0.1, 0, 0, 7);
      g.fill();
      g.restore();
      for (const [d, s] of [[-2.9, 0.07], [-1.7, 0.09], [1.9, 0.08], [3.7, 0.1]] as const) {
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(d * r + Math.sin(t * 0.05) * r * 0.1, d * r * 0.09, r * s, 0, 7);
        g.fill();
      }
    },
  },
  {
    id: 'saturn', name: { tr: 'Satürn', en: 'Saturn' }, x: -48, y: 27, size: 2,
    about: { tr: 'Halkasını ilk gören “kulakları var” sanmış.', en: 'The first man who saw the rings thought the planet had ears.' },
    paint(g, r) {
      const ring = (from: number, to: number): void => {
        for (const [k, w, c] of [[1.45, 0.16, '#b99c6c'], [1.75, 0.3, '#ead7ab'], [2.18, 0.2, '#cdb585']] as const) {
          g.strokeStyle = c;
          g.lineWidth = r * w;
          g.beginPath();
          g.ellipse(0, 0, r * k, r * k * 0.34, -0.2, from, to);
          g.stroke();
        }
      };
      ring(Math.PI, 2 * Math.PI);
      ball(g, r, ['#fff6da', '#e5cb94', '#94763f']);
      ring(0, Math.PI);
    },
  },
  {
    id: 'mars', name: { tr: 'Mars', en: 'Mars' }, x: -95, y: 44, size: 1.5,
    about: { tr: 'Kutbundaki beyaz leke kar. Orada da belediye küremiyor.', en: 'The white spot is snow, and nobody clears it there either.' },
    paint(g, r) {
      ball(g, r, ['#ffb98a', '#d5683a', '#7c2f18']);
      g.fillStyle = 'rgb(90 34 20 / .55)';
      g.beginPath();
      g.ellipse(r * 0.1, r * 0.15, r * 0.52, r * 0.2, 0.3, 0, 7);
      g.fill();
      g.fillStyle = '#fdf4ec';
      g.beginPath();
      g.ellipse(0, -r * 0.88, r * 0.32, r * 0.1, 0, 0, 7);
      g.fill();
    },
  },
  {
    id: 'pleiades', name: { tr: 'Ülker', en: 'The Pleiades' }, x: 112, y: 58, size: 4,
    about: { tr: 'Yedi kız kardeş. Altısını sayabilen iyi görür, yedincisini gören şairdir.', en: 'Seven sisters. Good eyes count six; whoever sees the seventh is a poet.' },
    paint(g, r) {
      haze(g, r * 1.5, 'rgb(120 160 255 / .3)', 'rgb(120 160 255 / 0)');
      stars(g, 26, r, 71, '#dbe6ff', r * 0.035);
      for (const [x, y, m] of [[0, 0, 1], [-0.5, 0.1, 0.8], [-0.7, -0.24, 0.75], [-0.42, -0.4, 0.7], [-0.2, -0.36, 0.5], [0.48, 0.12, 0.85], [0.5, -0.05, 0.45]] as const) {
        haze(g, 0.1, '#fff', '#fff');
        g.save();
        g.translate(x * r, y * r);
        haze(g, r * 0.24 * m, 'rgb(235 243 255 / 1)', 'rgb(120 160 255 / 0)');
        g.restore();
      }
    },
  },
  {
    id: 'orion', name: { tr: 'Orion Bulutsusu', en: 'Orion Nebula' }, x: 158, y: 34, size: 4.4,
    about: { tr: 'Yıldızların doğumhanesi. Avcı’nın kılıcında asılı durur.', en: 'A maternity ward for stars, hanging from the hunter’s sword.' },
    paint(g, r) {
      for (const [x, y, k, c] of [[0, 0, 1, '255 140 170'], [-0.3, 0.2, 0.8, '150 120 255'], [0.35, -0.15, 0.7, '110 200 220'], [0.05, 0.4, 0.6, '255 170 140']] as const) {
        g.save();
        g.translate(x * r, y * r);
        g.rotate(x * 3);
        haze(g, r * k, `rgb(${c} / .36)`, `rgb(${c} / 0)`, 0.6);
        g.restore();
      }
      haze(g, r * 0.3, 'rgb(255 245 235 / .85)', 'rgb(255 220 210 / 0)');
      stars(g, 34, r, 91, '#ffffff', r * 0.03);
    },
  },
  {
    id: 'andromeda', name: { tr: 'Andromeda Gökadası', en: 'Andromeda Galaxy' }, x: -150, y: 62, size: 5,
    about: { tr: 'Gördüğün ışık yola çıktığında insan yoktu: iki buçuk milyon yıl.', en: 'When this light set out there were no people: two and a half million years ago.' },
    paint(g, r) {
      g.rotate(-0.6);
      haze(g, r, 'rgb(190 200 255 / .5)', 'rgb(130 140 220 / 0)', 0.27);
      haze(g, r * 0.62, 'rgb(255 235 205 / .6)', 'rgb(255 225 190 / 0)', 0.34);
      g.strokeStyle = 'rgb(10 14 30 / .45)';
      g.lineWidth = r * 0.03;
      for (const k of [0.45, 0.66]) {
        g.beginPath();
        g.ellipse(0, 0, r * k, r * k * 0.22, 0, 0.1, 3);
        g.stroke();
      }
      haze(g, r * 0.14, '#fffaf0', 'rgb(255 240 210 / 0)');
    },
  },
  {
    id: 'station', name: { tr: 'Uzay istasyonu', en: 'The space station' }, x: -18, y: 66, size: 1.6,
    about: { tr: 'İçinde insan var, saatte 28 bin kilometreyle geçiyor. Boğaz’ı iki saniyede aşar.', en: 'There are people inside, doing 28,000 kilometres an hour. It crosses the Bosphorus in two seconds.' },
    paint(g, r, t) {
      g.rotate(0.5 + Math.sin(t * 0.4) * 0.05);
      g.fillStyle = '#d8dde2';
      g.fillRect(-r, -r * 0.05, 2 * r, r * 0.1);
      g.fillRect(-r * 0.12, -r * 0.34, r * 0.24, r * 0.68);
      for (const x of [-0.95, -0.66, 0.44, 0.73]) for (const y of [-0.52, 0.1]) {
        g.fillStyle = '#c98f3a';
        g.fillRect(x * r, y * r, r * 0.21, r * 0.42);
        g.fillStyle = 'rgb(20 26 40 / .5)';
        g.fillRect((x + 0.1) * r, y * r, r * 0.015, r * 0.42);
      }
    },
  },
];
