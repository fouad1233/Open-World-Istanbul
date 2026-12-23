/** A stand-in for the city: busy, bright or dark, to judge whether texts stay readable on it. */
export type Scenery = 'day' | 'dusk' | 'night' | 'snow';

const SKY: Record<Scenery, readonly [string, string]> = { day: ['#5d9fd8', '#dcecf3'], dusk: ['#3a4a78', '#f2a56a'], night: ['#060a14', '#1c2740'], snow: ['#cfd8de', '#f2f5f6'] };
const WALLS: Record<Scenery, readonly string[]> = {
  day: ['#e8dcc3', '#d9b08c', '#f2efe6', '#c98f6b', '#b7c4b1', '#e9c9a6'],
  dusk: ['#8a6a5c', '#a37a5f', '#6e5a5e', '#b98a68', '#7a6b6a'],
  night: ['#141a24', '#1b2230', '#10151e', '#222a38'],
  snow: ['#e3e2dc', '#d9d3c8', '#eceae4', '#c9c4ba'],
};

export function paintScenery(canvas: HTMLCanvasElement, kind: Scenery): void {
  const w = (canvas.width = innerWidth), h = (canvas.height = innerHeight), g = canvas.getContext('2d')!;
  let seed = 7;
  const random = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, SKY[kind][0]);
  sky.addColorStop(1, SKY[kind][1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const unit = Math.min(w, h) / 100;
  for (let row = 0; row < 7; row++) {
    const base = h * (0.42 + row * 0.095);
    for (let x = -unit * 10; x < w; ) {
      const bw = unit * (7 + random() * 9) * (0.6 + row * 0.13), bh = unit * (12 + random() * 20) * (0.6 + row * 0.1);
      g.fillStyle = WALLS[kind][Math.floor(random() * WALLS[kind].length)]!;
      g.fillRect(x, base - bh, bw, h);
      g.fillStyle = kind === 'snow' ? '#fbfcfc' : kind === 'night' ? '#0c1018' : '#a4513a';
      g.fillRect(x - unit * 0.4, base - bh - unit, bw + unit * 0.8, unit * 1.2);
      const size = unit * (0.9 + row * 0.14);
      for (let wy = base - bh + size; wy < base + h * 0.1; wy += size * 2.4) {
        for (let wx = x + size; wx < x + bw - size; wx += size * 2.1) {
          g.fillStyle = kind === 'night' || kind === 'dusk' ? (random() < 0.35 ? '#ffd48a' : '#1a2230') : random() < 0.5 ? '#3d4a55' : '#6d7f8c';
          g.fillRect(wx, wy, size, size * 1.4);
        }
      }
      x += bw + unit * 0.6;
    }
  }
  const road = kind === 'snow' ? '#dfe4e6' : kind === 'night' ? '#0e1218' : '#6a6c6e';
  g.fillStyle = road;
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(w * 0.42, h * 0.72);
  g.lineTo(w * 0.58, h * 0.72);
  g.lineTo(w, h);
  g.fill();
}
