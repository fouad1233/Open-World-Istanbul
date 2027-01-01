/** What all pieces share: the stage that paints picture by picture, the letters, the colours, the movements. */

const query = new URLSearchParams(location.search), number = (name, d) => Number(query.get(name) ?? d);
/** Every piece draws in these units; `--size` only scales them. */
export const W = 1920, H = 1080;
/** Pixels of the picture. */
export const SIZE = [number('width', W), number('height', H)];
/** How often a moment of a fast movement is painted, at most; `--set blur=1` for a quick look. */
const BLUR = number('blur', 99);
export const lang = query.get('lang') ?? 'tr', fps = number('fps', 30);
export const NIGHT = '#0b1620', CREAM = '#f6efe0', PINK = '#ef6aa8', ORANGE = '#d98a5b', INK = '#060c12';
export const MONO = "'JetBrains Mono', 'DejaVu Sans Mono', monospace";

/** The values of a piece with what `--set` has changed; lists are written with commas. */
export function values(defaults) {
  const read = (d, v) => (typeof d === 'number' ? Number(v) : Array.isArray(d) ? v.split(',').map(Number) : v);
  return Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, query.has(k) ? read(d, query.get(k)) : d]));
}

/* ---- movement: all take and give 0 to 1 ---- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
/** How far `t` is between two moments. */
export const ramp = (t, from, to) => clamp((t - from) / (to - from || 1e-6));
export const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
export const out = (x, power = 5) => 1 - (1 - x) ** power;
export const into = (x, power = 3) => x ** power;
export const both = (x, power = 4) => (x < 0.5 ? (2 * x) ** power / 2 : 1 - (2 - 2 * x) ** power / 2);
/** A thing on a spring that is let go at 0 and rests at 1; `swing` turns a second, `calm` how fast it dies. */
export const spring = (t, swing = 2.4, calm = 9) => (t <= 0 ? 0 : 1 - Math.exp(-calm * t) * Math.cos(2 * Math.PI * swing * t));
/** The same number for the same place, every time. */
export const noise = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/* ---- canvases ---- */
export function canvas(w, h, float = false) {
  const c = new OffscreenCanvas(Math.round(w), Math.round(h));
  c.ctx = c.getContext('2d', { willReadFrequently: true, ...(float && { colorType: 'float16' }) });
  c.ctx.imageSmoothingQuality = 'high';
  return c;
}

/** A path with round corners. */
export function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/* ---- letters ---- */
const STEP = 1, WIDEST = 125;
let buffer = null;
const faces = new Map();
/** Archivo in one width of its own per name: a canvas knows only nine widths, a movement needs all of them. */
async function face(width) {
  if (faces.has(width)) return;
  faces.set(width, true);
  buffer ??= await (await fetch('/repo/public/fonts/archivo.woff2')).arrayBuffer();
  const f = new FontFace(`Archivo${width}`, buffer.slice(0), { weight: '400 800', stretch: `${width}%` });
  document.fonts.add(await f.load());
}
export const font = (size, { width = WIDEST, weight = 800 } = {}) => `${weight} ${size}px Archivo${Math.round(width / STEP) * STEP}`;
const ruler = canvas(8, 8).ctx;
export function measure(text, css) {
  ruler.font = css;
  return ruler.measureText(text).width;
}

/** The dot of the İ and the full stop are one and the same thing, as in the title of the game: a small stone with soft corners. In ems. */
export const DOT = { w: 0.2, h: 0.155, r: 0.025, up: 0.768 };
export const CAP = 0.686;
export function dot(ctx, x, y, em, colour) {
  ctx.fillStyle = colour;
  rounded(ctx, x - (DOT.w * em) / 2, y - DOT.h * em, DOT.w * em, DOT.h * em, DOT.r * em);
  ctx.fill();
}

/**
 * One line of big letters. The dot of every İ and the full stop are drawn by us, and one of them is pink: the last İ, else the full stop.
 * `glyphs`: character, place from the left edge, width; `dot`: middle and lower edge of its stone.
 */
export class Line {
  constructor(text, { size, width = WIDEST, weight = 800, tracking = -0.03, pink = true }) {
    Object.assign(this, { text, size, width, tracking, css: font(size, { width, weight }) });
    const t = tracking * size, chars = [...text], last = chars.lastIndexOf('İ'), plain = text.replaceAll('İ', 'I').replace(/\.(?!\d)/g, '');
    let skipped = 0, pushed = 0;
    this.glyphs = chars.map((c, i) => {
      const stop = c === '.' && !/\d/.test(chars[i + 1] ?? ''), shown = c === 'İ' ? 'I' : stop ? '' : c, k = i - skipped;
      const w = stop ? DOT.w * size : measure(shown, this.css), before = measure(plain.slice(0, stop ? k : k + 1), this.css) - (stop ? 0 : w) + k * t + pushed;
      // The full stop stands as far from its neighbour as half a stem.
      const g = { c, shown, x: before + (stop ? 0.085 * size : 0), w, pink: false };
      if (stop) skipped++, (pushed += 0.085 * size + w);
      if (c === 'İ') g.dot = [g.x + w / 2, -DOT.up * size];
      if (stop) g.dot = [g.x + w / 2, 0];
      return g;
    });
    const marked = pink ? this.glyphs[last >= 0 ? last : chars.lastIndexOf('.')] : null;
    if (marked) marked.pink = true;
    const end = this.glyphs.at(-1), first = this.glyphs[0];
    // The side bearing of the first letter is taken away, so lines of different size stand on one edge.
    ruler.font = this.css;
    this.bearing = -ruler.measureText(first.shown || 'I').actualBoundingBoxLeft;
    this.w = end.x + end.w - this.bearing;
  }

  /** The size that makes this text `w` wide. */
  static fit(text, w, o = {}) {
    return new Line(text, { ...o, size: (100 * w) / new Line(text, { ...o, size: 100 }).w });
  }

  /** `letter(ctx, g, i)` and `stone(ctx, g, i)` may move the canvas, which stands on the left end of the letter's foot or in the middle of the stone's foot; false leaves it out. */
  draw(ctx, x, y, { colour = CREAM, letter, stone } = {}) {
    ctx.font = this.css;
    this.glyphs.forEach((g, i) => {
      if (g.shown.trim()) {
        ctx.save();
        ctx.translate(x + g.x - this.bearing, y);
        ctx.fillStyle = colour;
        if (letter?.(ctx, g, i) !== false) ctx.fillText(g.shown, 0, 0);
        ctx.restore();
      }
      if (!g.dot) return;
      ctx.save();
      ctx.translate(x + g.dot[0] - this.bearing, y + g.dot[1]);
      if ((stone ?? (g.c === 'İ' || letter ? letter : null))?.(ctx, g, i) !== false) dot(ctx, 0, 0, this.size, g.pink ? PINK : colour);
      ctx.restore();
    });
  }
}

/** The head of our own browser, `w` x `h` units: back, on, again, and the field for the address. Returns where the field and its text begin. */
export function head(ctx, w, h, { corner = 0.2, open = 0, strength = 1 } = {}) {
  const u = h / 132, r = corner * h, line = (a) => `rgb(246 239 224 / ${a * strength})`;
  ctx.fillStyle = '#13202c';
  rounded(ctx, 0, 0, w, h, open ? [r, r, 0, 0] : r);
  ctx.fill();
  ctx.strokeStyle = line(0.2);
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = line(0.55);
  ctx.lineWidth = 5 * u;
  const y = h / 2;
  for (const [x, d] of [[62, -1], [124, 1]]) {
    ctx.beginPath();
    ctx.moveTo((x - 8 * d) * u, y - 16 * u); ctx.lineTo((x + 8 * d) * u, y); ctx.lineTo((x - 8 * d) * u, y + 16 * u);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(190 * u, y, 15 * u, -0.9, 4.4);
  ctx.stroke();
  ctx.fillStyle = line(0.55);
  ctx.beginPath();
  ctx.moveTo(205 * u, y - 22 * u); ctx.lineTo(205 * u, y - 4 * u); ctx.lineTo(188 * u, y - 7 * u);
  ctx.fill();
  const field = { x: 246 * u, y: 22 * u, w: w - 268 * u, h: h - 44 * u };
  ctx.fillStyle = '#080f16';
  rounded(ctx, field.x, field.y, field.w, field.h, 20 * u);
  ctx.fill();
  return { ...field, text: field.x + 34 * u };
}

/** "istanbul" as it is typed: the letters without the dot of the i, which has its own life. `n` letters are there. */
export class Typed {
  constructor(em) {
    Object.assign(this, { em, css: font(em, { width: 112, weight: 640 }), word: 'ıstanbul' });
    this.stone = [measure('ı', this.css) / 2, -0.6 * em];
  }
  end(n) { return n ? measure(this.word.slice(0, n), this.css) + this.em * 0.06 : 0; }
  draw(ctx, x, y, n = 8, colour = CREAM) {
    ctx.font = this.css;
    ctx.fillStyle = colour;
    ctx.fillText(this.word.slice(0, n), x, y);
  }
}

/** The soft dark behind words: their own shape of this very moment, far out of focus. Makes them readable over any film without a box. */
function soften(width, height, k) {
  const layers = [[1 / 8, 120, 2.6, 1], [1 / 4, 26, 1, 0.5]].map(([scale, reach, times, strength]) => ({ small: canvas(width * scale, height * scale), dark: canvas(width * scale, height * scale), blur: reach * k * scale, times, strength }));
  return (ctx, from, depth) => {
    for (const { small, dark, blur, times, strength } of layers) {
      small.ctx.reset();
      small.ctx.imageSmoothingQuality = 'high';
      small.ctx.drawImage(from, 0, 0, small.width, small.height);
      const d = dark.ctx;
      d.reset();
      d.filter = `brightness(0) blur(${blur}px)`;
      for (let n = times; n > 0; n--) {
        d.globalAlpha = Math.min(1, n);
        d.drawImage(small, 0, 0);
      }
      ctx.globalAlpha = depth * strength;
      ctx.drawImage(dark, 0, 0, width, height);
      ctx.globalAlpha = 1;
    }
  };
}

/* ---- stage ---- */
const films = Array.from({ length: number('films', 0) }, () => null);
/** The picture of film `k` for this moment, or null when the piece was started without it: then the screen is a hole. */
export const film = (k = 0) => films[Math.min(k, films.length - 1)] ?? null;

/**
 * `seconds`: length unless `--seconds` says something else. `alpha`: lies over a film. `draw(ctx, t)` paints one moment, the same every time.
 * `shade`: 0 to 1, how dark it gets behind everything that `draw` paints; `back(ctx, t)` paints what lies below and throws no dark,
 * `over(ctx, t)` what lies above; neither is ever blurred.
 * `filmFrom`: second of the piece in which the clip of `--film` starts. `samples(t)`: how many moments make one picture while things move fast (motion blur), `shutter(t)`:
 * how much of the time between two pictures they cover. `sharp`: pixels of the paper per unit; letters are only
 * free of the pixel grid above 256 pixels, so big words need 2. `widths`: the piece changes the width of letters.
 */
export async function stage({ seconds, alpha = true, filmFrom = 0, set = {}, widths = false, sharp = 2, shade = 0, load, back, draw, over, samples = () => 1, shutter = () => 0.5 }) {
  const [width, height] = SIZE, k = width / W;
  await Promise.all([...(widths ? Array.from({ length: 51 }, (_, i) => 75 + i) : [100, 112, 122, 125]).map(face), document.fonts.load(`500 20px ${MONO}`)]);
  const paper = canvas(width * sharp, height * sharp), sum = canvas(width, height, true), picture = canvas(width, height), behind = shade && soften(width, height, k);
  const under = query.has('under') ? await createImageBitmap(await (await fetch('/under')).blob()) : null;
  const length = number('seconds', seconds);
  await load?.(length);

  window.draw = async (t, label = false) => {
    for (let i = 0; i < films.length; i++) {
      films[i] ??= canvas(width, height);
      films[i].ctx.putImageData(new ImageData(new Uint8ClampedArray(await (await fetch(`/film/${i}/${Math.round(Math.max(0, t - filmFrom) * fps)}`)).arrayBuffer()), width, height), 0, 0);
    }
    const n = Math.min(BLUR, samples(t)), s = sum.ctx, c = paper.ctx;
    const clean = () => {
      c.reset();
      c.imageSmoothingQuality = 'high';
      c.scale(k * sharp, k * sharp);
    };
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, width, height);
    for (let i = 0; i < n; i++) {
      clean();
      await draw(c, Math.max(0, n === 1 ? t : t + ((i + 0.5) / n - 0.5) * (shutter(t) / fps)), length);
      s.globalCompositeOperation = 'lighter';
      s.globalAlpha = 1 / n;
      s.drawImage(paper, 0, 0, width, height);
      s.globalAlpha = 1;
    }
    const p = picture.ctx;
    p.reset();
    p.imageSmoothingQuality = 'high';
    if (under) {
      const z = Math.max(width / under.width, height / under.height);
      p.drawImage(under, (width - under.width * z) / 2, (height - under.height * z) / 2, under.width * z, under.height * z);
    }
    if (back) {
      clean();
      await back(c, t, length);
      p.drawImage(paper, 0, 0, width, height);
    }
    if (behind) behind(p, sum, shade);
    p.drawImage(sum, 0, 0);
    if (over) {
      clean();
      await over(c, t, length);
      p.drawImage(paper, 0, 0, width, height);
    }
    if (label) {
      p.font = `600 ${44 * k}px ${MONO}`;
      p.fillStyle = PINK;
      p.fillText(t.toFixed(2), 24 * k, 56 * k);
    }
  };

  window.paint = async (frames, label) => {
    for (const n of frames) {
      await window.draw(n / fps, label);
      const { data } = picture.ctx.getImageData(0, 0, width, height);
      // Where nothing is, the colour still counts: black there would eat into the edges when the film is compressed.
      if (alpha && !under) for (let i = 3; i < data.length; i += 4) if (data[i] === 0) { data[i - 3] = 11; data[i - 2] = 22; data[i - 1] = 32; }
      const { ok } = await fetch('/picture', { method: 'POST', body: data });
      if (!ok) throw new Error('the painter has gone');
    }
  };
  window.stage = { seconds: length, alpha, set };
}
