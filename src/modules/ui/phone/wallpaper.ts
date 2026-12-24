/** The skyline of the old city over the water, in the light of the hour. Drawn, so it costs no file and always fits. */
const SKY: ReadonlyArray<readonly [hour: number, top: string, middle: string, low: string, land: string, sea: string]> = [
  [0, '#0a1330', '#1a2550', '#33396a', '#0a0f24', '#111b3d'], [5.5, '#1d2a58', '#7b5d86', '#e79a78', '#1a1c3a', '#3b4170'], [8, '#4f94c9', '#9cc9e2', '#f3e3c4', '#3b5570', '#6fa3bd'],
  [13, '#2f82c4', '#7fbce2', '#d9ecf0', '#3c5f7a', '#4f97b8'], [17, '#4a7fb5', '#efbf86', '#f9d9a0', '#4a4a63', '#a98f86'], [19, '#43407d', '#d2637f', '#f7a35c', '#2a2146', '#8c4f6d'], [20.5, '#18204e', '#54417c', '#b2607f', '#131530', '#2f2c5a'], [24, '#0a1330', '#1a2550', '#33396a', '#0a0f24', '#111b3d'],
];

function mix(a: string, b: string, t: number): string {
  const part = (c: string, i: number): number => Number.parseInt(c.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t)).join(' ')})`;
}

export function paintWallpaper(canvas: HTMLCanvasElement, hour: number, width: number, height: number): void {
  const g = canvas.getContext('2d')!, k = Math.min(2, devicePixelRatio || 1), i = Math.max(0, SKY.findLastIndex((s) => s[0] <= hour)), a = SKY[i]!, b = SKY[Math.min(SKY.length - 1, i + 1)]!, t = b[0] > a[0] ? (hour - a[0]) / (b[0] - a[0]) : 0;
  const color = (n: 1 | 2 | 3 | 4 | 5): string => mix(a[n], b[n], t), night = hour < 6 || hour > 19.3;
  Object.assign(canvas, { width: width * k, height: height * k });
  g.scale(k, k);
  const shore = height * 0.8, u = width / 100, sky = g.createLinearGradient(0, 0, 0, shore);
  sky.addColorStop(0, color(1));
  sky.addColorStop(0.62, color(2));
  sky.addColorStop(1, color(3));
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  if (night) {
    g.fillStyle = '#fff';
    for (let n = 0; n < 70; n++) {
      g.globalAlpha = 0.25 + ((n * 37) % 60) / 100;
      g.fillRect((n * 61.7) % width, (n * n * 13.3) % (height * 0.5), (n % 3) * 0.35 + 0.6, (n % 3) * 0.35 + 0.6);
    }
    g.globalAlpha = 1;
  }
  // Sun or moon low over the city.
  const low = Math.abs(hour - 12) / 7, sx = width * (0.22 + 0.56 * ((hour + 4) % 24) / 24), sy = shore - (night ? height * 0.52 : height * Math.max(0.07, 0.62 * (1 - low)));
  g.fillStyle = night ? '#f4efdc' : '#fff3d0';
  g.beginPath();
  g.arc(sx, sy, u * (night ? 4 : 6.5), 0, 7);
  g.fill();
  if (night) {
    g.fillStyle = color(1);
    g.beginPath();
    g.arc(sx + u * 1.8, sy - u * 0.7, u * 3.5, 0, 7);
    g.fill();
  }

  const box = (x: number, y: number, w: number, h: number): void => g.fillRect(x * u, shore - (y + h) * u, w * u, h * u + 1);
  const dome = (x: number, y: number, r: number): void => {
    g.beginPath();
    g.ellipse(x * u, shore - y * u, r * u, r * u * 0.92, 0, Math.PI, 0);
    g.fill();
    g.fillRect(x * u - 0.3 * u, shore - (y + r * 0.92 + 1.6) * u, 0.6 * u, 1.8 * u);
  };
  const minaret = (x: number, h: number): void => {
    box(x - 0.55, 0, 1.1, h);
    box(x - 1, h * 0.66, 2, 0.7);
    g.beginPath();
    g.moveTo((x - 0.75) * u, shore - h * u);
    g.lineTo(x * u, shore - (h + 5.5) * u);
    g.lineTo((x + 0.75) * u, shore - h * u);
    g.fill();
  };
  // Far hills, a shade lighter.
  g.fillStyle = color(4);
  g.globalAlpha = 0.45;
  g.beginPath();
  g.moveTo(0, shore);
  for (let x = 0; x <= 100; x += 2) g.lineTo(x * u, shore - (9 + 4 * Math.sin(x / 13) + 2.4 * Math.sin(x / 4.7)) * u);
  g.lineTo(width, shore);
  g.fill();
  g.globalAlpha = 1;
  for (let x = 0; x < 100; x += 3) box(x, 0, 3.1, 3.5 + 2.6 * Math.abs(Math.sin(x * 1.7)) + (x > 60 ? 2 : 0));
  // The mosque with its cascade of domes.
  box(20, 4, 26, 7);
  box(25, 10, 16, 4);
  dome(33, 14, 8);
  dome(24.5, 11, 4);
  dome(41.5, 11, 4);
  for (const [x, h] of [[17, 33], [49, 33], [22.5, 28], [43.5, 28]] as const) minaret(x, h);
  // The tower across the water.
  box(74, 4, 8.4, 19);
  box(73.2, 22, 10, 4.4);
  g.beginPath();
  g.moveTo(73 * u, shore - 26.3 * u);
  g.lineTo(78.2 * u, shore - 38 * u);
  g.lineTo(83.4 * u, shore - 26.3 * u);
  g.fill();
  if (night) {
    g.fillStyle = '#ffce7a';
    for (let n = 0; n < 60; n++) if (n % 4) g.fillRect(((n * 17.3) % 100) * u, shore - (1.2 + ((n * 7) % 5)) * u, u * 0.6, u * 0.75);
    for (const x of [75.5, 78, 80.5]) g.fillRect(x * u, shore - 24.8 * u, u * 0.8, u * 1.6);
  }
  const sea = g.createLinearGradient(0, shore, 0, height);
  sea.addColorStop(0, color(5));
  sea.addColorStop(1, color(4));
  g.fillStyle = sea;
  g.fillRect(0, shore, width, height - shore);
  g.fillStyle = color(3);
  g.globalAlpha = 0.35;
  for (let n = 0; n < 26; n++) g.fillRect(sx - (8 + ((n * 11) % 15)) * u * 0.5 + ((n * 7) % 5) * u, shore + (1.5 + n * 1.5) * u, (5 + ((n * 13) % 13)) * u, u * 0.35);
  g.globalAlpha = 1;
  // A ferry on its way home.
  const fx = 52, fy = -3.2;
  g.fillStyle = color(4);
  g.beginPath();
  g.moveTo((fx - 1) * u, shore - (fy + 2.2) * u);
  g.lineTo((fx + 24) * u, shore - (fy + 2.2) * u);
  g.lineTo((fx + 21.5) * u, shore - (fy - 1.6) * u);
  g.lineTo((fx + 1.5) * u, shore - (fy - 1.6) * u);
  g.fill();
  g.fillStyle = '#f3ead8';
  box(fx + 1.5, fy + 2.2, 19, 2.2);
  box(fx + 4, fy + 4.6, 13, 2);
  g.fillStyle = '#c9a13b';
  box(fx + 9, fy + 6.6, 2.6, 4);
}
