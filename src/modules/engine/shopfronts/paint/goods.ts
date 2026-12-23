/** Things in shop windows. Every function draws one row standing on `y`, from `a` to `b`, at most `h` high. */
import { type Brush, PACKS } from './brush.ts';

export function packs(p: Brush, a: number, b: number, y: number, h: number, colors: readonly string[] = PACKS): void {
  p.row(a, b, (x) => {
    const w = p.r(0.07, 0.17), t = h * p.r(0.55, 0.98), color = p.pick(colors), same = Math.ceil(p.r(1, 3.4));
    for (let i = 0; i < same && x + (i + 1) * w < b; i++) {
      p.body(x + i * w, y - t, w - 0.006, t, color, 0.004).rect(x + i * w + w * 0.14, y - t * 0.74, w * 0.7, t * 0.26, p.pick(['#fff', '#f8e9b0', '#1a1a1a'])).rect(x + i * w + w * 0.2, y - t * 0.38, w * 0.55, t * 0.06, 'rgba(255,255,255,.7)');
    }
    return same * w + 0.008;
  });
}

export function bottles(p: Brush, a: number, b: number, y: number, h: number, colors: readonly string[]): void {
  p.row(a, b, (x) => {
    const w = p.r(0.065, 0.085), t = h * p.r(0.8, 1), color = p.pick(colors);
    p.body(x + w * 0.33, y - t, w * 0.3, t * 0.4, color, 0.006).body(x, y - t * 0.66, w * 0.95, t * 0.66, color, 0.02).rect(x + 0.004, y - t * 0.45, w * 0.85, t * 0.24, p.pick(['#f6f0dc', '#e9c33c', '#fff', '#b3202a']));
    return w + 0.012;
  });
}

export function jars(p: Brush, a: number, b: number, y: number, h: number, colors: readonly string[]): void {
  p.row(a, b, (x) => {
    const w = Math.min(0.16, h * 0.7), color = p.pick(colors), t = h * 0.92;
    p.body(x, y - t, w, t, color, 0.02);
    for (let i = 0; i < 26; i++) p.ball(x + p.r(0.012, w - 0.012), y - p.r(0.01, t * 0.78), 0.012, 0.01, color);
    p.body(x + 0.006, y - t - 0.004, w - 0.012, t * 0.17, '#c9a24a', 0.006).rect(x + w * 0.2, y - t * 0.55, w * 0.6, t * 0.2, '#fdf6e0');
    return w + 0.015;
  });
}

export function loaves(p: Brush, a: number, b: number, y: number, h: number): void {
  for (let level = 0; level < 2; level++) p.row(a + level * 0.06, b - level * 0.06, (x) => {
    const w = p.r(0.2, 0.3), t = Math.min(h * 0.5, 0.11), c = p.pick(['#b8722c', '#c98738', '#a85f22', '#d39a4c']), at = y - level * t * 0.85;
    p.ball(x + w / 2, at - t / 2, w / 2, t / 2, c);
    for (let k = -1; k <= 1; k++) p.line(x + w / 2 + k * w * 0.2 - 0.02, at - t * 0.72, x + w / 2 + k * w * 0.2 + 0.02, at - t * 0.45, 0.012, '#f0d6a0');
    return w + 0.004;
  });
}

export function simits(p: Brush, a: number, b: number, y: number, h: number): void {
  const n = Math.max(1, Math.floor(h / 0.045));
  p.row(a, b, (x) => {
    for (let i = 0; i < n; i++) p.ball(x + 0.09 + p.r(-0.01, 0.01), y - 0.022 - i * 0.042, 0.088, 0.024, p.pick(['#a5561c', '#b8692a', '#8f4716'])).line(x + 0.03, y - 0.03 - i * 0.042, x + 0.14, y - 0.033 - i * 0.042, 0.006, 'rgba(255,230,170,.5)');
    return 0.19;
  });
}

export function cakes(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b, (x) => {
    const w = p.r(0.2, 0.3), t = Math.min(h * 0.55, 0.15), lift = Math.min(0.12, h - t - 0.06) * p.r(0.2, 1), c = p.pick(['#fbeee0', '#5a2d1a', '#f5b8c4', '#fff', '#c98a4a', '#8a1f3a']);
    p.rect(x + w / 2 - 0.012, y - lift, 0.024, lift, '#cfd3d6').rect(x - 0.01, y - lift - 0.012, w + 0.02, 0.014, '#e7eaec').body(x + 0.01, y - lift - 0.012 - t, w - 0.02, t, c, 0.02).rect(x + 0.01, y - lift - t * 0.55, w - 0.02, 0.012, 'rgba(120,30,30,.55)');
    for (let i = 0; i < 5; i++) p.ball(x + 0.03 + (i * (w - 0.06)) / 4, y - lift - t - 0.022, 0.018, 0.018, p.pick(['#c8142a', '#fff', '#3a1a10', '#f2c230']));
    return w + p.r(0.03, 0.07);
  });
}

/** Tray with small squares: baklava, lokum, börek, köfte. */
export function tray(p: Brush, a: number, b: number, y: number, h: number, colors: readonly string[], size = 0.045): void {
  p.row(a, b - 0.2, (x) => {
    const w = Math.min(0.46, b - x), c = p.pick(colors);
    p.body(x, y - 0.03, w - 0.02, 0.03, '#d9dcde', 0.01);
    const rows = Math.max(1, Math.floor((h - 0.05) / (size * 0.75)));
    for (let j = 0; j < rows; j++) for (let i = 0; i < Math.floor((w - 0.05) / size) - j; i++) p.body(x + 0.02 + (j * size) / 2 + i * size, y - 0.03 - (j + 1) * size * 0.78, size * 0.93, size * 0.78, p.r() < 0.75 ? c : p.pick(colors), 0.008);
    p.price(x + w / 2, y - 0.02, 120, 900);
    return w + 0.02;
  });
}

export function heaps(p: Brush, a: number, b: number, y: number, h: number, kinds: ReadonlyArray<readonly [color: string, size: number]>): void {
  p.row(a, b - 0.25, (x) => {
    const w = p.r(0.38, 0.48), [c, s] = p.pick(kinds);
    for (let j = 0; j * s * 1.5 < h - 0.04; j++) for (let u = s + j * s * 0.8; u < w - s - j * s * 0.8; u += s * 1.85) p.ball(x + u + p.r(-0.1, 0.1) * s, y - s - j * s * 1.45, s, s * 0.95, c);
    p.price(x + w / 2, y - 0.03, 40, 420);
    return w + 0.01;
  });
}

export function books(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b, (x) => {
    const w = p.r(0.018, 0.05), t = h * p.r(0.68, 0.97);
    p.body(x, y - t, w, t, p.pick(['#7a1f22', '#1f3f5c', '#d8c9a4', '#2f5a3f', '#c9762a', '#efeadd', '#3a2a44', '#b8a04a', '#15181c']), 0.002).rect(x + w * 0.2, y - t * 0.8, w * 0.6, t * 0.14, 'rgba(240,220,160,.8)');
    return w + 0.002;
  });
}

export function covers(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b, (x) => {
    const w = 0.15, t = Math.min(0.23, h * 0.95), c = p.pick(PACKS);
    p.rect(x, y - t, w, t, c).rect(x + 0.02, y - t + 0.025, w - 0.04, 0.03, '#fff').ball(x + w / 2, y - t * 0.42, w * 0.3, t * 0.2, p.pick(PACKS)).rect(x + 0.03, y - 0.035, w - 0.06, 0.012, 'rgba(255,255,255,.8)');
    return w + 0.02;
  });
}

export function dolls(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b, (x) => {
    const w = 0.44, m = x + w / 2, top = y - h, k = h / 1.15, dress = p.r() < 0.45, c = p.pick(['#1d1f26', '#9c2030', '#e3dccb', '#2f4d73', '#c08a3a', '#3f5241', '#f2f2ef', '#7a4a68', '#d66a4a']), d = p.pick(['#23262e', '#3a5172', '#cfc4ac', '#5a4030']);
    p.ball(m, top + 0.075 * k, 0.05 * k, 0.07 * k, '#e7d9c9').rect(m - 0.022 * k, top + 0.13 * k, 0.044 * k, 0.05 * k, '#d8c8b6');
    p.shape([[m - 0.16 * k, top + 0.2 * k], [m + 0.16 * k, top + 0.2 * k], [m + 0.12 * k, top + 0.55 * k], [m - 0.12 * k, top + 0.55 * k]], c);
    for (const s of [-1, 1]) p.shape([[m + s * 0.15 * k, top + 0.2 * k], [m + s * 0.21 * k, top + 0.3 * k], [m + s * 0.17 * k, top + 0.62 * k], [m + s * 0.12 * k, top + 0.6 * k]], c);
    if (dress) p.shape([[m - 0.12 * k, top + 0.54 * k], [m + 0.12 * k, top + 0.54 * k], [m + 0.22 * k, y - 0.16 * k], [m - 0.22 * k, y - 0.16 * k]], c);
    else for (const s of [-1, 1]) p.shape([[m, top + 0.54 * k], [m + s * 0.13 * k, top + 0.54 * k], [m + s * 0.12 * k, y - 0.03], [m + s * 0.03 * k, y - 0.03]], d);
    p.line(m - 0.05 * k, top + 0.2 * k, m - 0.02 * k, top + 0.54 * k, 0.01, 'rgba(255,255,255,.35)').shape([[m - 0.1 * k, top + 0.3 * k], [m - 0.02 * k, top + 0.56 * k], [m - 0.12 * k, top + 0.56 * k]], 'rgba(0,0,0,.25)').rect(m - 0.12, y - 0.025, 0.24, 0.025, '#b9bcc0');
    if (p.r() < 0.5) p.price(m + 0.17, y - 0.06, 400, 2900);
    return w * 0.98;
  });
}

export function hangers(p: Brush, a: number, b: number, y: number, h: number): void {
  p.rect(a, y - h, b - a, 0.02, '#c8ccd0').row(a + 0.02, b - 0.1, (x) => {
    const w = p.r(0.05, 0.1), t = h * p.r(0.62, 0.9);
    p.body(x, y - h + 0.05, w, t, p.pick(['#22252c', '#8f2632', '#dcd5c5', '#36587c', '#c38a3a', '#4b5a44', '#efefec', '#6d4c70', '#101114']), 0.02);
    return w * 0.9;
  });
}

export function shoes(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b - 0.2, (x) => {
    const c = p.pick(['#1a1a1c', '#7a4526', '#efeae0', '#b01f2c', '#2a4470', '#c79a5c']), k = Math.min(1, h / 0.13), heel = p.r() < 0.3;
    p.shape([[x, y - 0.1 * k], [x + 0.06, y - 0.11 * k], [x + 0.11, y - 0.06 * k], [x + 0.2, y - 0.035 * k], [x + 0.21, y - 0.012], [x, y - 0.012]], c).rect(x, y - 0.014, 0.21, 0.014, heel ? c : p.pick(['#f4f4f4', '#2a1c14'])).line(x + 0.09, y - 0.07 * k, x + 0.17, y - 0.04 * k, 0.007, 'rgba(255,255,255,.55)');
    if (heel) p.rect(x + 0.005, y - 0.03, 0.02, 0.03, c);
    return 0.25;
  });
}

export function busts(p: Brush, a: number, b: number, y: number, h: number, gold: string): void {
  p.row(a, b - 0.15, (x) => {
    const w = 0.2, t = Math.min(h * 0.9, 0.27), m = x + w / 2;
    p.shape([[m - 0.035, y - t], [m + 0.035, y - t], [m + 0.09, y - t * 0.62], [m + 0.07, y], [m - 0.07, y], [m - 0.09, y - t * 0.62]], p.pick(['#20151c', '#f3ece0', '#3a0f1a']));
    for (let k = 0; k < 3; k++) {
      p.c.beginPath();
      p.c.ellipse(m, y - t * 0.74, 0.035 + k * 0.014, 0.05 + k * 0.03, 0, 0.1, 3.04);
      p.c.lineWidth = 0.008;
      p.c.strokeStyle = gold;
      p.c.stroke();
    }
    p.ball(m, y - t * 0.74 + 0.115, 0.014, 0.018, p.pick([gold, '#c8143a', '#1c8a5a', '#eaf4ff']));
    return w + 0.02;
  });
}

/** Rows of rings or watches on a velvet tray. */
export function velvet(p: Brush, a: number, b: number, y: number, h: number, gold: string): void {
  p.row(a, b - 0.2, (x) => {
    p.body(x, y - h * 0.85, 0.36, h * 0.85, p.pick(['#3a0d1c', '#141a36', '#efe8da']), 0.01);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) p.ball(x + 0.035 + i * 0.048, y - h * (0.18 + j * 0.24), 0.013, 0.013, gold).ball(x + 0.035 + i * 0.048, y - h * (0.18 + j * 0.24) - 0.01, 0.006, 0.006, '#fff');
    return 0.39;
  });
}

export function carpet(p: Brush, x: number, y: number, w: number, h: number): void {
  const [field, border, light, dark] = p.pick([['#8e1b22', '#1d2f55', '#e6cfa0', '#14203a'], ['#1f3a63', '#8a2026', '#e9d7ae', '#5a1418'], ['#a8502a', '#2f4a3a', '#efdcb2', '#3a1a12'], ['#d8c496', '#7a2a22', '#3a4d66', '#5a2a1a']] as const);
  p.rect(x, y, w, h, border!).rect(x + w * 0.1, y + w * 0.1, w * 0.8, h - w * 0.2, field!);
  for (let i = 0; i < h / (w * 0.09); i++) for (const u of [0.05, 0.95]) p.shape([[x + w * (u - 0.03), y + w * 0.09 * i + w * 0.045], [x + w * u, y + w * 0.09 * i], [x + w * (u + 0.03), y + w * 0.09 * i + w * 0.045], [x + w * u, y + w * 0.09 * (i + 1)]], light!);
  for (let i = 0; i < 9; i++) for (const v of [0.05, h / w - 0.05]) p.shape([[x + w * (0.07 + i * 0.1), y + w * v], [x + w * (0.11 + i * 0.1), y + w * (v - 0.03)], [x + w * (0.15 + i * 0.1), y + w * v], [x + w * (0.11 + i * 0.1), y + w * (v + 0.03)]], light!);
  const n = Math.max(1, Math.round((h - w * 0.2) / (w * 0.55)));
  for (let i = 0; i < n; i++) {
    const cy = y + w * 0.1 + ((i + 0.5) * (h - w * 0.2)) / n, k = (h - w * 0.2) / n / 2;
    for (const [s, c] of [[1, dark], [0.76, light], [0.6, border], [0.3, light], [0.16, dark]] as const) p.shape([[x + w / 2 - w * 0.34 * s, cy], [x + w / 2 - w * 0.1 * s, cy - k * s], [x + w / 2 + w * 0.1 * s, cy - k * s], [x + w / 2 + w * 0.34 * s, cy], [x + w / 2 + w * 0.1 * s, cy + k * s], [x + w / 2 - w * 0.1 * s, cy + k * s]], c!);
  }
  for (let i = 0; i < 24; i++) p.line(x + (w * (i + 0.5)) / 24, y + h, x + (w * (i + 0.5)) / 24, y + h + 0.03, 0.006, '#e9dfc6');
}

export function lamps(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b - 0.1, (x) => {
    const r = p.r(0.06, 0.12), cy = y + p.r(0.12, h - r), c = p.pick(['#e23a2a', '#1f86c9', '#e8a81c', '#2fa36a', '#a03ab0', '#f2f0e0']);
    p.line(x + r, y, x + r, cy, 0.006, '#8a6a2a').ball(x + r, cy, r, r, c);
    for (let i = 0; i < 16; i++) p.ball(x + r + Math.cos(i * 2.4) * r * Math.sqrt(i / 16) * 0.9, cy + Math.sin(i * 2.4) * r * Math.sqrt(i / 16) * 0.9, r * 0.13, r * 0.13, p.pick(['#fff3c0', '#ff8a4a', '#5ac8f2', '#ffe04a', '#f24a6a']));
    return r * 2 + 0.03;
  });
}

export function meat(p: Brush, a: number, b: number, y: number, h: number): void {
  p.rect(a, y, b - a, 0.02, '#d4d8da').row(a + 0.05, b - 0.2, (x) => {
    const w = p.r(0.16, 0.26), t = h * p.r(0.6, 0.98), c = p.pick(['#b2404a', '#a53440', '#c25a5e']), m = x + w / 2;
    p.line(m, y, m, y + 0.06, 0.01, '#aab0b4').shape([[m - w * 0.16, y + 0.05], [m + w * 0.16, y + 0.05], [m + w * 0.5, y + t * 0.5], [m + w * 0.34, y + t], [m - w * 0.34, y + t], [m - w * 0.5, y + t * 0.5]], c);
    for (let i = 0; i < 6; i++) p.line(m - w * 0.36, y + t * (0.4 + i * 0.09), m + w * 0.3, y + t * (0.36 + i * 0.09), 0.012, i % 2 ? '#f0dcd2' : '#8a2430');
    p.shape([[m - w * 0.42, y + t * 0.45], [m - w * 0.2, y + t * 0.2], [m - w * 0.24, y + t * 0.95]], '#efd9cc');
    return w + 0.05;
  });
}

export function fish(p: Brush, a: number, b: number, y: number, h: number): void {
  p.rect(a, y - h, b - a, h, '#e6eff3');
  for (let i = 0; i < 260; i++) p.ball(p.r(a, b), y - p.r(0, h), 0.02, 0.014, p.pick(['#f7fbfd', '#d3e2ea', '#fff']));
  for (let j = 0; j < Math.floor(h / 0.07); j++) p.row(a + 0.04, b - 0.2, (x) => {
    const w = p.r(0.17, 0.26), cy = y - 0.045 - j * 0.07, c = p.pick(['#7f93a3', '#9aabb6', '#c57a68', '#5f7486', '#b9c4ca']);
    p.shape([[x + w * 0.84, cy], [x + w, cy - 0.028], [x + w, cy + 0.028]], c).ball(x + w * 0.45, cy, w * 0.45, 0.026, c).ball(x + w * 0.45, cy + 0.01, w * 0.36, 0.012, '#eef3f5').ball(x + w * 0.1, cy - 0.005, 0.006, 0.006, '#111');
    return w + 0.02;
  });
  for (let i = 0; i < 4; i++) p.price(a + 0.4 + i * 0.8, y - h * 0.94, 120, 900);
}

export function phones(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b, (x) => {
    const w = 0.085, t = Math.min(0.17, h * 0.9);
    p.body(x, y - t, w, t, '#0f1115', 0.012).rect(x + 0.006, y - t + 0.01, w - 0.012, t - 0.02, p.pick(['#2b6fd6', '#e0567a', '#23b08a', '#f0a63a', '#7a4ad0', '#dfe8f2'])).ball(x + w / 2, y - t * 0.55, 0.022, 0.022, 'rgba(255,255,255,.5)');
    if (p.r() < 0.4) p.price(x + w / 2, y - 0.015, 4000, 30000);
    return w + 0.035;
  });
}

export function blisters(p: Brush, a: number, b: number, y: number, h: number): void {
  for (let j = 0; j < Math.floor(h / 0.16); j++) p.row(a, b, (x) => {
    p.rect(x, y - (j + 1) * 0.16 + 0.01, 0.08, 0.14, p.pick(['#f4f4f2', '#1d4f9a', '#d8271f', '#f2c21a', '#222'])).body(x + 0.018, y - (j + 1) * 0.16 + 0.05, 0.044, 0.08, p.pick(PACKS), 0.01);
    return 0.095;
  });
}

export function flowers(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b - 0.2, (x) => {
    const w = p.r(0.26, 0.36), c = p.pick(['#d81e4a', '#f7f2ea', '#f3b61c', '#e76aa0', '#8a3ab0', '#ff7a3a']), t = h * p.r(0.75, 1);
    for (let i = 0; i < 26; i++) p.line(x + w / 2 + p.r(-0.04, 0.04), y - 0.14, x + p.r(0, w), y - p.r(t * 0.5, t * 0.85), 0.012, p.pick(['#2f6b34', '#3f8542', '#1f4f28']));
    for (let i = 0; i < 28; i++) p.ball(x + p.r(0.01, w - 0.01), y - p.r(t * 0.5, t), 0.03, 0.028, p.r() < 0.85 ? c : '#fff');
    p.body(x + w * 0.22, y - 0.18, w * 0.56, 0.18, p.pick(['#b9bec2', '#2a2a2e', '#c98a5a', '#efe9da']), 0.01);
    return w;
  });
}

export function tools(p: Brush, a: number, b: number, y: number, h: number): void {
  p.row(a, b - 0.1, (x) => {
    const k = Math.floor(p.r(0, 5)), t = h * p.r(0.6, 0.92), c = p.pick(['#d8271f', '#f2b51a', '#1f62ad', '#2f8a42', '#e8681c']);
    if (k === 0) p.rect(x + 0.05, y - t, 0.02, t * 0.72, '#b8844a').body(x, y - t, 0.13, 0.05, '#8d949a');
    else if (k === 1) p.body(x, y - Math.min(t, 0.2), 0.16, Math.min(t, 0.2), c, 0.01).rect(x + 0.01, y - Math.min(t, 0.2) * 0.75, 0.14, 0.06, '#fff');
    else if (k === 2) p.ball(x + 0.09, y - 0.1, 0.09, 0.09, c).ball(x + 0.09, y - 0.1, 0.045, 0.045, '#2a2a2a');
    else if (k === 3) p.shape([[x, y - t], [x + 0.12, y - t], [x + 0.09, y], [x + 0.03, y]], '#c4cad0').rect(x + 0.03, y - t, 0.06, 0.1, c);
    else p.body(x, y - 0.13, 0.17, 0.09, c, 0.02).rect(x + 0.17, y - 0.11, 0.06, 0.03, '#777').body(x + 0.02, y - 0.08, 0.05, 0.08, '#222', 0.01);
    return 0.23;
  });
}

/** Tables with cloths and people's chairs, seen from the street. */
export function tables(p: Brush, y: number, cloth: readonly string[], wood = '#4a2c1a'): void {
  p.row(0.05, p.width - 0.5, (x) => {
    const c = p.pick(cloth), h = 0.74;
    for (const s of [-0.12, 0.74]) p.rect(x + s, y - 0.92, 0.3, 0.05, wood).rect(x + s + 0.02, y - 0.88, 0.03, 0.88, wood).rect(x + s + 0.25, y - 0.88, 0.03, 0.88, wood).rect(x + s, y - 0.47, 0.3, 0.05, wood).rect(x + s + 0.1, y - 0.88, 0.02, 0.4, wood).rect(x + s + 0.18, y - 0.88, 0.02, 0.4, wood);
    p.shape([[x, y - h], [x + 0.9, y - h], [x + 0.94, y - 0.42], [x - 0.04, y - 0.42]], c).rect(x, y - h, 0.9, 0.03, 'rgba(255,255,255,.5)').rect(x + 0.42, y - 0.42, 0.06, 0.42, '#2a2a2a');
    p.body(x + 0.2, y - h - 0.12, 0.05, 0.12, '#dfe9ea', 0.01).body(x + 0.3, y - h - 0.09, 0.05, 0.09, '#c8201f', 0.01).ball(x + 0.6, y - h - 0.015, 0.12, 0.018, '#fff');
    return 1.25;
  });
}
