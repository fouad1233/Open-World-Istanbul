import type { ActivityFrame } from '@contracts/ext/activities.ts';
import type { Catch, Fish } from './fish.ts';

/** The fish from the side, nose to the left, `len` pixels long. */
export function paintFish(g: CanvasRenderingContext2D, fish: Fish, x: number, y: number, len: number, wag = 0): void {
  const tall = { slim: 0.24, deep: 0.34, flat: 0.72, needle: 0.09, spiny: 0.38 }[fish.shape] * len, half = len / 2;
  g.save();
  g.translate(x, y);
  const skin = g.createLinearGradient(0, -tall / 2, 0, tall / 2);
  skin.addColorStop(0, fish.color[0]);
  skin.addColorStop(0.46, fish.color[0]);
  skin.addColorStop(0.62, fish.color[1]);
  skin.addColorStop(1, fish.color[1]);
  // Tail.
  g.fillStyle = fish.color[0];
  g.beginPath();
  g.moveTo(half * 0.68, 0);
  g.quadraticCurveTo(half * 0.9, -tall * 0.1 + wag * 6, half * 1.08, -tall * 0.62 + wag * 10);
  g.quadraticCurveTo(half * 0.92, wag * 8, half * 1.08, tall * 0.62 + wag * 10);
  g.quadraticCurveTo(half * 0.9, tall * 0.1 + wag * 6, half * 0.68, 0);
  g.fill();
  // Fins.
  g.globalAlpha = 0.85;
  g.beginPath();
  if (fish.shape === 'spiny') for (let i = 0; i < 9; i++) {
    const fx = -half * 0.45 + i * half * 0.12;
    g.moveTo(fx, -tall * 0.36);
    g.lineTo(fx + half * 0.07, -tall * 0.8);
    g.lineTo(fx + half * 0.12, -tall * 0.34);
  } else {
    g.moveTo(-half * 0.25, -tall * 0.4);
    g.quadraticCurveTo(0, -tall * 0.92, half * 0.38, -tall * 0.28);
    g.moveTo(-half * 0.05, tall * 0.38);
    g.quadraticCurveTo(half * 0.1, tall * 0.78, half * 0.34, tall * 0.26);
  }
  g.fill();
  g.globalAlpha = 1;
  // Body.
  g.fillStyle = skin;
  g.beginPath();
  g.moveTo(-half, tall * 0.04);
  if (fish.shape === 'needle') g.lineTo(-half * 0.62, -tall * 0.3);
  g.bezierCurveTo(-half * 0.62, -tall * 0.62, half * 0.18, -tall * 0.62, half * 0.76, -tall * 0.1);
  g.lineTo(half * 0.76, tall * 0.1);
  g.bezierCurveTo(half * 0.18, tall * 0.62, -half * 0.62, tall * 0.62, -half, tall * 0.04);
  g.fill();
  // Scales catch the light.
  g.strokeStyle = 'rgb(255 255 255 / .16)';
  g.lineWidth = Math.max(1, len * 0.005);
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.arc(-half * 0.4 + i * half * 0.12, 0, tall * 0.3, -1.1, 1.1);
    g.stroke();
  }
  if (fish.id === 'palamut' || fish.id === 'torik') {
    g.strokeStyle = 'rgb(10 24 38 / .6)';
    g.lineWidth = len * 0.012;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(-half * 0.3 + i * half * 0.2, -tall * 0.12);
      g.lineTo(-half * 0.12 + i * half * 0.2, -tall * 0.4);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgb(20 26 32 / .45)';
  g.lineWidth = len * 0.008;
  g.beginPath();
  g.arc(-half * 0.72, 0, tall * 0.42, -0.9, 0.9);
  g.stroke();
  g.fillStyle = '#f5f0d8';
  g.beginPath();
  g.arc(-half * 0.76, -tall * 0.1, Math.max(2, Math.min(len * 0.032, tall * 0.2)), 0, 7);
  g.fill();
  g.fillStyle = '#10151b';
  g.beginPath();
  g.arc(-half * 0.765, -tall * 0.1, Math.max(1.2, Math.min(len * 0.018, tall * 0.12)), 0, 7);
  g.fill();
  g.restore();
}

/** Card with the catch: picture, name, length on a ruler, price. */
export function paintCatch(f: ActivityFrame, c: Catch, price: number, isRecord: boolean, k: number): void {
  const w = Math.min(560, f.free.w), h = Math.min(330, f.free.h), x = f.w / 2 - w / 2, y = f.free.y + (f.free.h - h) / 2 + (1 - k) * 60, { g } = f;
  g.globalAlpha = k;
  f.plate(x, y, w, h, 'rgb(12 18 25 / .9)', 14);
  f.plate(x, y, 6, h, '#ec6aa8', 3);
  f.text(c.fish.name, x + w / 2, y + 34, { size: 28, weight: 800 });
  if (isRecord) f.text({ tr: 'REKOR', en: 'RECORD' }, x + w - 50, y + 34, { size: 14, color: '#f3d06b', weight: 800 });
  const span = w - 90, len = span * (0.45 + 0.55 * Math.min(1, c.cm / 60));
  paintFish(g, c.fish, x + 45 + len / 2, y + h * 0.42, len, Math.sin(f.t * 5) * 0.6);
  // Ruler under it, from the nose to the tail.
  const ry = y + h * 0.68;
  g.fillStyle = '#f3d06b';
  g.fillRect(x + 45, ry, len, 9);
  g.fillStyle = '#1b0712';
  const cm = len / c.cm;
  for (let i = 0; i <= c.cm; i++) g.fillRect(x + 45 + i * cm, ry, 1, i % 10 ? (i % 5 ? 3 : 5) : 9);
  const grams = c.grams >= 1000 ? `${(c.grams / 1000).toFixed(1)} kg` : `${c.grams} g`;
  f.text(`${c.cm.toFixed(1)} cm   ${grams}   ${price} ₺`, x + w / 2, y + h * 0.79, { size: 20, weight: 700, color: '#f3d06b' });
  f.text(c.fish.about, x + w / 2, y + h * 0.91, { size: 15, weight: 480, color: '#b9bcbd', max: w - 40 });
  g.globalAlpha = 1;
}
