import { GULL_X, type GullSim, type Thing } from './sim.ts';

/** Paints one moment of the game. `h` = height in pixels, everything is measured in it. */
export function drawGull(g: CanvasRenderingContext2D, w: number, h: number, sim: GullSim, climb: boolean): void {
  const t = sim.time, shape = (color: string, ...points: number[]): void => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!);
    g.fill();
  };
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f0896a');
  sky.addColorStop(0.55, '#f8c98d');
  sky.addColorStop(0.8, '#fbe6bf');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff4d6';
  g.beginPath();
  g.arc(w * 0.74, h * 0.4, h * 0.075, 0, 7);
  g.fill();
  // Two rows of city, the near one faster.
  for (const [color, height, speed, step] of [['#d98f86', 0.13, 0.02, 0.09], ['#a3596c', 0.09, 0.055, 0.07]] as const) {
    g.fillStyle = color;
    const base = h * 0.74;
    for (let i = -1; i < 40; i++) {
      const n = i + Math.floor((t * speed) / step), x = (i * step - ((t * speed) % step)) * h, top = height * (0.45 + 0.55 * Math.abs(Math.sin(n * 2.3)));
      if (x > w) break;
      g.fillRect(x, base - top * h, step * h + 1, top * h);
      if (((n % 9) + 9) % 9 === 4) {
        g.beginPath();
        g.arc(x + step * h * 0.5, base - top * h, step * h * 0.62, Math.PI, 0);
        g.fill();
        for (const s of [-0.45, 1.35]) shape(color, x + step * h * s, base, x + step * h * (s + 0.05), base - (height + 0.13) * h, x + step * h * (s + 0.1), base);
      }
    }
  }
  g.fillStyle = '#3d7f92';
  g.fillRect(0, h * 0.74, w, h * 0.26);
  g.fillStyle = 'rgb(255 244 214 / .35)';
  for (let i = 0; i < 14; i++) g.fillRect((((i * 0.37 - t * (0.18 + (i % 3) * 0.05)) % 2.2) + 2.2) % 2.2 * h - h * 0.2, h * (0.755 + (i % 6) * 0.018), h * 0.12, h * 0.004);
  for (const x of sim.things) thing(g, h, x);
  // The deck: white railing, heads and arms of the passengers.
  g.fillStyle = '#f7f1e6';
  g.fillRect(0, h * 0.905, w, h * 0.095);
  g.fillStyle = '#b5392f';
  g.fillRect(0, h * 0.905, w, h * 0.014);
  for (let x = -((t * 0.12) % 0.05) * h; x < w; x += h * 0.05) g.fillRect(x, h * 0.86, h * 0.005, h * 0.05);
  g.fillStyle = '#ffffff';
  g.fillRect(0, h * 0.852, w, h * 0.012);
  for (let i = -1; i < 12; i++) {
    const n = i + Math.floor((t * 0.12) / 0.19), x = (i * 0.19 - ((t * 0.12) % 0.19)) * h, tone = ['#2d3f5e', '#b5392f', '#e2a052', '#466b57'][((n % 4) + 4) % 4]!, up = Math.sin(t * 3 + n * 1.9) > 0.4;
    g.fillStyle = tone;
    g.beginPath();
    g.roundRect(x, h * 0.856, h * 0.062, h * 0.08, h * 0.02);
    g.fill();
    g.strokeStyle = tone;
    g.lineWidth = h * 0.016;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + h * 0.055, h * 0.875);
    g.lineTo(x + h * 0.08, h * (up ? 0.815 : 0.86));
    g.stroke();
    g.fillStyle = '#e3ae86';
    g.beginPath();
    g.arc(x + h * 0.031, h * 0.832, h * 0.022, 0, 7);
    g.fill();
  }
  if (sim.hurt === 0 || Math.floor(sim.hurt * 9) % 2) gull(g, h, sim, climb);
}

function thing(g: CanvasRenderingContext2D, h: number, { kind, x, y, spin }: Thing): void {
  g.save();
  g.translate(x * h, y * h);
  if (kind === 'simit') {
    g.rotate(spin);
    g.lineWidth = h * 0.017;
    g.strokeStyle = '#9a4f1c';
    g.beginPath();
    g.arc(0, 0, h * 0.029, 0, 7);
    g.stroke();
    g.lineWidth = h * 0.01;
    g.strokeStyle = '#cf7f33';
    g.stroke();
    g.fillStyle = '#fff0cc';
    for (let i = 0; i < 9; i++) g.fillRect(Math.cos(i * 0.7) * h * 0.029, Math.sin(i * 0.7) * h * 0.029, h * 0.005, h * 0.004);
  } else if (kind === 'tea') {
    const c = h * 0.03;
    g.fillStyle = '#c23a1e';
    g.beginPath();
    g.moveTo(-c * 0.62, -c);
    g.quadraticCurveTo(-c * 0.2, 0, -c * 0.6, c);
    g.lineTo(c * 0.6, c);
    g.quadraticCurveTo(c * 0.2, 0, c * 0.62, -c);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = h * 0.005;
    g.stroke();
    g.fillStyle = '#fff';
    g.fillRect(-c * 1.1, c, c * 2.2, c * 0.28);
  } else if (kind === 'kite') {
    const c = h * 0.062;
    g.rotate(Math.sin(spin) * 0.25);
    for (const [color, a, b] of [['#d8263f', -1, 0], ['#f3c63a', 0, 1]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, -c);
      g.lineTo((a || b) * c * 0.72, 0);
      g.lineTo(0, c * 1.2);
      g.fill();
    }
    g.strokeStyle = '#6b3a4a';
    g.lineWidth = h * 0.004;
    g.beginPath();
    g.moveTo(0, c * 1.2);
    g.quadraticCurveTo(c * 0.8, c * 2, c * 0.2, c * 3);
    g.stroke();
  } else {
    const flap = Math.sin(spin * 5) * 0.035 * h, c = h * 0.05;
    g.fillStyle = '#2a2233';
    g.beginPath();
    g.ellipse(0, 0, c * 0.9, c * 0.38, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(-c * 0.3, 0);
    g.lineTo(c * 0.2, -flap - c * 0.7);
    g.lineTo(c * 0.6, 0);
    g.fill();
    g.beginPath();
    g.moveTo(-c * 0.8, -c * 0.2);
    g.lineTo(-c * 1.35, 0);
    g.lineTo(-c * 0.8, c * 0.12);
    g.fill();
  }
  g.restore();
}

function gull(g: CanvasRenderingContext2D, h: number, sim: GullSim, climb: boolean): void {
  const c = h * 0.062, flap = Math.sin(sim.time * (climb ? 26 : 7)) * (climb ? 1 : 0.35);
  g.save();
  g.translate(GULL_X * h, sim.y * h);
  g.rotate(Math.max(-0.5, Math.min(0.5, sim.vy * 0.7)));
  const wing = (color: string, lift: number): void => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-c * 0.55, -c * 0.1);
    g.quadraticCurveTo(-c * 0.5, -c * (0.9 + lift), -c * 1.35, -c * (1 + lift * 1.35));
    g.quadraticCurveTo(-c * 0.1, -c * (0.8 + lift * 0.6), c * 0.45, -c * 0.12);
    g.fill();
  };
  wing('#b9c3cf', flap * 0.75);
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(0, 0, c * 1.02, c * 0.42, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(-c * 0.8, -c * 0.12);
  g.lineTo(-c * 1.55, -c * 0.16);
  g.lineTo(-c * 1.4, c * 0.2);
  g.lineTo(-c * 0.7, c * 0.22);
  g.fill();
  g.beginPath();
  g.arc(c * 0.86, -c * 0.26, c * 0.36, 0, 7);
  g.fill();
  g.fillStyle = '#f0a02c';
  g.beginPath();
  g.moveTo(c * 1.14, -c * 0.4);
  g.lineTo(c * 1.72, -c * 0.12);
  g.lineTo(c * 1.12, -c * 0.04);
  g.fill();
  g.fillStyle = '#20242c';
  g.beginPath();
  g.arc(c * 0.98, -c * 0.34, c * 0.075, 0, 7);
  g.fill();
  wing(sim.tea > 0 ? '#ffd9b0' : '#dfe6ee', flap);
  g.restore();
}
