/** Draws the city of make-city.mjs as light: streets as lines, houses as dark boxes with bright edges. WebGL 2, no library. */

const linear = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const vec = (hex) => `vec3(${linear(hex).map((v) => v.toFixed(5)).join(', ')})`;
const COLOURS = `const vec3 NIGHT = ${vec('#0b1620')}, CREAM = ${vec('#f6efe0')}, PINK = ${vec('#ef6aa8')}, ORANGE = ${vec('#d98a5b')};\n`;

/** Shared by everything that stands in the city. `scale`: pixels of a metre one metre before the camera. */
const WORLD = `#version 300 es
precision highp float;
uniform mat4 view;
uniform vec2 size;
uniform vec3 eye, tower;
uniform float scale, near, now, tall, mist;
float haze(float w) { return exp(-w / mist); }
// MOMENT: the wave starts at the tower and runs outwards, slower the further it is, counted from 0 to about 1.
// x: how far a house has come out of the ground, 0 to 1; y: how new it is.
vec2 risen(float moment) {
  float k = clamp((now * 1.27 - moment) / 0.19, 0.0, 1.0);
  return vec2(1.0 - pow(1.0 - k, 4.0), k > 0.0 ? 1.0 - k : 0.0);
}
float moment(vec2 at) { return log(1.0 + length(at - tower.xz) / 350.0) / 4.79579 + 0.04; }
`;

/** A line in space as a strip of the screen. Gives the distance from its middle in pixels. */
const STRIP = `
out float across, along, place;
flat out float radius, whole, long_;
// detail 1: what is shorter than a pixel or two is left out instead of adding up to a glare.
void strip(vec3 a, vec3 b, float half_, float detail) {
  vec4 p = view * vec4(a, 1.0), q = view * vec4(b, 1.0);
  if (p.w < near && q.w < near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float s = 0.0, e = 1.0;
  if (p.w < near) { s = (near - p.w) / (q.w - p.w); p = mix(p, q, s); }
  else if (q.w < near) { e = (near - p.w) / (q.w - p.w); q = mix(p, q, e); }
  vec2 u = p.xy / p.w * size * 0.5, v = q.xy / q.w * size * 0.5, d = v - u;
  float l = length(d);
  d = l > 1e-4 ? d / l : vec2(1.0, 0.0);
  bool end = (gl_VertexID & 1) == 1;
  float side = (gl_VertexID & 2) == 2 ? 1.0 : -1.0, r = half_ + 1.6;
  vec4 at = end ? q : p;
  vec2 o = vec2(-d.y, d.x) * side * r + d * (end ? 0.7 : -0.7);
  across = side * r; radius = half_; along = end ? e : s; long_ = l; place = end ? l + 0.7 : -0.7; whole = mix(1.0, smoothstep(0.4, 2.2, l), detail);
  gl_Position = vec4(at.xy + o / (size * 0.5) * at.w, at.zw);
}
`;

/** Two pieces of one line share the pixel in which they meet: together they are as bright there as everywhere. */
const JOINT = 'float joint(float at, float l) { return clamp((at + 0.7) / 1.4, 0.0, 1.0) + clamp((l + 0.7 - at) / 1.4, 0.0, 1.0) - 1.0; }\n';

const STREET = [`${WORLD}${STRIP}
layout(location = 0) in vec2 a; layout(location = 1) in float ay; layout(location = 2) in float at; layout(location = 3) in float bright; layout(location = 4) in float wide;
layout(location = 5) in vec2 b; layout(location = 6) in float by; layout(location = 7) in float bt;
uniform float front;
flat out float power, big;
out float when;
void main() {
  if (bright == 0.0 || min(at, bt) > front) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = vec3(a.x, ay * 0.1 + 0.4, a.y), q = vec3(b.x, by * 0.1 + 0.4, b.y);
  float w = max((view * vec4((p + q) * 0.5, 1.0)).w, near), px = wide * 31.875 * scale / w;
  // A street thinner than a pixel stays a pixel wide and gives less light instead: the city does not flicker when the camera moves.
  power = bright * pow(min(px / 1.6, 1.0), 0.62) * mix(0.25, 1.0, haze(w)); big = px;
  strip(p, q, max(0.75, px * 0.5), 0.0);
  when = mix(at, bt, along);
}`, `#version 300 es
precision highp float;
${COLOURS}${JOINT}
in float across, along, place, when;
flat in float radius, whole, long_, power, big;
uniform float front, trail, light;
out vec4 colour;
void main() {
  float age = front - when;
  if (age < 0.0) discard;
  float fresh = exp(-age / trail), d = abs(across), core = mix(0.6, 0.95, smoothstep(0.2, 0.8, power));
  // A thread of light; from near the street lies around it, lit by it.
  float shape = exp(-d * d / (2.0 * core * core)) + smoothstep(3.0, 9.0, big) * smoothstep(radius + 0.8, radius - 0.8, d) * (0.05 + 0.22 * exp(-d * d / max(2.0, radius * radius * 0.3)));
  vec3 calm = mix(ORANGE * vec3(1.0, 0.66, 0.42), CREAM, smoothstep(0.14, 0.55, power)) * (0.72 * power + 0.75 * power * power);
  vec3 hot = mix(PINK * vec3(1.15, 0.42, 0.75), vec3(1.0, 0.84, 0.9), fresh * fresh * 0.5) * (0.18 + 0.85 * power);
  colour = vec4(mix(calm, hot, min(1.0, fresh * 1.2)) * (1.0 + 2.0 * fresh) * shape * joint(place, long_) * light, 0.0);
}`];

const HOUSE = [`${WORLD}
layout(location = 0) in vec2 at; layout(location = 1) in vec4 box; layout(location = 2) in vec2 turn; layout(location = 3) in float ground; layout(location = 4) in vec2 look;
out vec2 face;
flat out vec2 span;
flat out float lit, tiny, own, new_, air;
out float up;
const vec3 CORNER[20] = vec3[20](vec3(0,0,0), vec3(1,0,0), vec3(0,1,0), vec3(1,1,0), vec3(1,0,1), vec3(0,0,1), vec3(1,1,1), vec3(0,1,1), vec3(0,0,1), vec3(0,0,0), vec3(0,1,1), vec3(0,1,0), vec3(1,0,0), vec3(1,0,1), vec3(1,1,0), vec3(1,1,1), vec3(0,1,0), vec3(1,1,0), vec3(0,1,1), vec3(1,1,1));
void main() {
  vec2 k = risen(box.w / 65535.0 * 1.2);
  if (k.x <= 0.0 || look.x < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  int side = gl_VertexID / 4;
  vec3 c = CORNER[gl_VertexID];
  vec2 m = box.xy * 0.1;
  float h = box.z * 0.1 * k.x * tall, s = turn.x, o = turn.y;
  vec2 p = (c.xz - 0.5) * m;
  vec3 w = vec3(at.x + o * p.x + s * p.y, ground * 0.1 + c.y * h, at.y - s * p.x + o * p.y);
  face = side == 4 ? c.xz * m : vec2(side < 2 ? c.x * m.x : c.z * m.y, c.y * h);
  span = side == 4 ? m : vec2(side < 2 ? m.x : m.y, h);
  lit = side == 4 ? 1.0 : side < 2 ? 0.5 : 0.25; up = c.y * h / tall;
  gl_Position = view * vec4(w, 1.0);
  float far = max(gl_Position.w, near), high = box.z * 0.1;
  tiny = smoothstep(3.0, 15.0, scale / far * min(m.x, m.y));
  // From far a few houses are brighter than the rest, and the high ones always.
  own = mix(0.035 + 0.8 * pow(look.y, 8.0) + 0.35 * smoothstep(35.0, 110.0, high), 1.0, tiny) * look.x; new_ = k.y; air = haze(far);
}`, `#version 300 es
precision highp float;
${COLOURS}
in vec2 face;
flat in vec2 span;
flat in float lit, tiny, own, new_, air;
in float up;
uniform float light;
out vec4 colour;
void main() {
  vec2 d = min(face, span - face) / max(fwidth(face), vec2(1e-4));
  // The foot of a wall has no edge of its own.
  if (lit < 1.0) d.y = (span.y - face.y) / max(fwidth(face.y), 1e-4);
  float edge = exp(-pow(max(min(d.x, d.y) - 0.3, 0.0), 2.0) / 0.6), top = lit == 1.0 ? 1.0 : 0.0;
  vec3 body = NIGHT * (0.35 + 0.85 * lit) + ORANGE * vec3(1.0, 0.56, 0.3) * 0.2 * exp(-max(up, 0.0) / 5.0) * (1.0 - top) * mix(1.6, 1.0, tiny);
  // From far only roofs catch light; lines round every wall would be noise.
  vec3 rim = mix(ORANGE * vec3(1.0, 0.8, 0.62), CREAM, 0.25 + 0.5 * tiny) * mix(0.75 * top + 0.05, 0.55, tiny) * own;
  rim = mix(rim, PINK * vec3(1.1, 0.5, 0.8) * (0.18 + 0.5 * own), smoothstep(0.35, 0.9, new_)) * (1.0 + 0.7 * new_ * new_);
  colour = vec4(mix(NIGHT * 0.9, (body + rim * edge) * light, mix(0.45, 1.0, air)), 1.0);
}`];

/** Faces and lines around the tower: corner, normal or second end, foot and middle of the house they belong to. */
const SOLID = [`${WORLD}
layout(location = 0) in vec3 at; layout(location = 1) in vec3 normal; layout(location = 2) in float foot; layout(location = 3) in vec2 middle;
out vec3 n, toEye;
out float up;
void main() {
  float k = risen(moment(middle)).x;
  vec3 p = vec3(at.x, foot + (at.y - foot) * k * tall, at.z);
  n = normal; toEye = eye - p; up = p.y - foot;
  gl_Position = k > 0.0 ? view * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`, `#version 300 es
precision highp float;
${COLOURS}
in vec3 n, toEye;
in float up;
uniform float light;
out vec4 colour;
void main() {
  vec3 m = normalize(n + 1e-4);
  float rim = pow(1.0 - min(1.0, abs(dot(m, normalize(toEye)))), 5.0), side = 0.5 + 0.5 * dot(m, normalize(vec3(-0.7, 0.5, 0.35)));
  colour = vec4((NIGHT * (0.45 + 0.95 * side) + ORANGE * vec3(1.0, 0.62, 0.38) * 0.2 * exp(-max(up, 0.0) / 4.5) * (1.0 - abs(m.y)) + CREAM * rim * 0.22 * (1.0 - abs(m.y))) * light, 1.0);
}`];
const EDGE = [`${WORLD}${STRIP}
layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in float foot; layout(location = 3) in vec2 middle;
uniform float fine;
flat out float power;
void main() {
  float k = risen(moment(middle)).x, g = k * tall, own = length(middle - tower.xz) < 1.0 ? 1.0 : 0.0;
  if (k <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = vec3(a.x, foot + (a.y - foot) * g, a.z), q = vec3(b.x, foot + (b.y - foot) * g, b.z);
  float w = max((view * vec4(p, 1.0)).w, near), metre = scale / w;
  power = mix(0.5, 0.8, own) * clamp(metre * 1.4, 0.0, 1.0) * mix(0.3, 1.0, haze(w));
  strip(p, q, fine, 1.0);
}`, `#version 300 es
precision highp float;
${COLOURS}${JOINT}
in float across, along, place;
flat in float radius, whole, long_, power;
uniform float light;
out vec4 colour;
void main() {
  float d = max(abs(across) - radius + 0.5, 0.0);
  colour = vec4(mix(ORANGE, CREAM, clamp(power * 1.15, 0.0, 1.0)) * exp(-d * d / 0.45) * power * whole * joint(place, long_) * light, 0.0);
}`];

const SCREEN = '#version 300 es\nprecision highp float;\nout vec2 uv;\nvoid main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }';
/** Half the size with thirteen taps; on the way up three by three. What glows, glows softly and far. */
const SMALLER = `#version 300 es
precision highp float;
uniform sampler2D from; uniform vec2 step_; in vec2 uv; out vec4 colour;
void main() {
  vec4 s = texture(from, uv) * 0.25;
  for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0); s += texture(from, uv + d * step_) * 0.125 + texture(from, uv + vec2(d.x, 0.0) * step_ * 1.6) * 0.03125 + texture(from, uv + vec2(0.0, d.y) * step_ * 1.6) * 0.03125; }
  colour = s;
}`;
const LARGER = `#version 300 es
precision highp float;
uniform sampler2D from; uniform vec2 step_; in vec2 uv; out vec4 colour;
void main() { vec4 s = vec4(0.0); for (int i = 0; i < 9; i++) { ivec2 d = ivec2(i % 3 - 1, i / 3 - 1); s += texture(from, uv + vec2(d) * step_) * float((2 - abs(d.x)) * (2 - abs(d.y))) / 16.0; } colour = s; }`;
const FINISH = `#version 300 es
precision highp float;
${COLOURS}
uniform sampler2D sharp, soft; uniform float glow, light, sky, clear_, white; uniform vec2 size; in vec2 uv; out vec4 colour;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 c = texture(sharp, uv).rgb + texture(soft, uv).rgb * glow;
  vec2 v = uv - 0.5;
  c = c * light + NIGHT * sky * (1.0 - 0.55 * smoothstep(0.3, 0.85, length(v * vec2(1.0, 0.8))));
  // Keeps its hue while it gets bright, and only then turns white.
  float m = max(c.r, max(c.g, c.b)), t = 1.0 - exp(-m * 1.25);
  c = mix(c * t / max(m, 1e-5), vec3(t), smoothstep(0.75, 1.0, t) * 0.45);
  c = mix(c, vec3(1.0, 0.975, 0.93), white);
  c = mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  colour = vec4(c + (grain(uv * size) - 0.5) / 255.0, 1.0);
  if (clear_ > 0.0) { float a = clamp(max(c.r, max(c.g, c.b)) * clear_, 0.0, 1.0); colour = vec4(min(c * clear_, vec3(a)), a); }
}`;

/** Column-major view and projection of a camera that stands `far` metres before `target`; `pitch` 90 degrees looks straight down, `bearing` from north, clockwise. */
function lens({ target, far, pitch, bearing, fov }, aspect, near) {
  const [p, b] = [pitch, bearing].map((d) => (d * Math.PI) / 180), f = [Math.sin(b) * Math.cos(p), -Math.sin(p), -Math.cos(b) * Math.cos(p)], u = [Math.sin(b) * Math.sin(p), Math.cos(p), -Math.cos(b) * Math.sin(p)], r = [Math.cos(b), 0, Math.sin(b)];
  const eye = target.map((v, i) => v - f[i] * far), dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]), t = 1 / Math.tan((fov * Math.PI) / 360), z = 160000;
  const row = [[...r, dot(r)].map((v) => (v * t) / aspect), [...u, dot(u)].map((v) => v * t), [...f, dot(f)].map((v, i) => v * ((z + near) / (z - near)) - (i === 3 ? (2 * z * near) / (z - near) : 0)), [...f, dot(f)]];
  return { eye, t, matrix: Float32Array.from({ length: 16 }, (_, i) => row[i % 4][i >> 2]), row };
}

export class City {
  static async open(width, height) {
    const raw = await (await fetch('/data/city.bin')).arrayBuffer(), n = new DataView(raw).getUint32(0, true), { about, columns } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)));
    return new City(width, height, about, Object.fromEntries(columns.map((c) => [c.name, new globalThis[c.type](raw, 4 + n + c.at, c.count)])));
  }

  constructor(width, height, about, data) {
    Object.assign(this, { width, height, about, canvas: new OffscreenCanvas(width, height) });
    const gl = (this.gl = this.canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }));
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('this browser cannot draw into floats');
    gl.getExtension('OES_texture_float_linear');
    this.programs = Object.fromEntries(Object.entries({ STREET, HOUSE, SOLID, EDGE, SMALLER: [SCREEN, SMALLER], LARGER: [SCREEN, LARGER], FINISH: [SCREEN, FINISH] }).map(([k, v]) => [k, this.#program(...v)]));
    const buffer = (array) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW); return b; };
    this.buffers = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, buffer(v)]));
    Object.assign(this, { faces: data.face.length / 9, lines: data.line.length / 9, targets: [] });
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), store = (format) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height); return r; };
    this.stage = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stage);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store(gl.RGBA16F));
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store(gl.DEPTH_COMPONENT24));
    for (let i = 0; i < 7; i++) this.targets.push(this.#target(Math.ceil(width / 2 ** i), Math.ceil(height / 2 ** i)));
  }

  #program(vertex, fragment) {
    const { gl } = this, p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, at: new Map() };
  }

  #target(w, h) {
    const { gl } = this, texture = gl.createTexture(), frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, frame, w, h };
  }

  #use(name, values) {
    const { gl } = this, { p, at } = this.programs[name];
    gl.useProgram(p);
    for (const [k, v] of Object.entries(values)) {
      if (!at.has(k)) at.set(k, gl.getUniformLocation(p, k));
      const u = at.get(k);
      if (u === null) continue;
      if (typeof v === 'number') (['from', 'sharp', 'soft'].includes(k) ? gl.uniform1i(u, v) : gl.uniform1f(u, v));
      else if (v.length === 16) gl.uniformMatrix4fv(u, false, v);
      else gl[`uniform${v.length}fv`](u, v);
    }
  }

  /** `list`: [place, buffer, numbers, type, normalised, bytes from one to the next, first byte, per copy]. */
  #read(list) {
    const { gl } = this;
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    for (const [at, name, n, type, norm, stride, offset, each] of list) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[name]);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, type, norm, stride, offset);
      gl.vertexAttribDivisor(at, each ? 1 : 0);
    }
  }

  /** Where a place of the world lies on the picture, in pixels, and how many pixels a metre has there. */
  project(camera, [x, y, z]) {
    const { row, t } = lens(camera, this.width / this.height, 1), [a, b, , w] = row.map((r) => r[0] * x + r[1] * y + r[2] * z + r[3]);
    return { x: (a / w / 2 + 0.5) * this.width, y: (0.5 - b / w / 2) * this.height, metre: (t * this.height) / 2 / w };
  }

  /** Squares of the map that the camera sees, neighbours in the file drawn in one go. */
  #seen(cells, row, top) {
    const side = 2048, out = [];
    for (const [x, z, start, n] of cells) {
      const inside = (sign, k) => { const r = row[k].map((v, i) => row[3][i] + sign * v); return [x, x + side].some((a) => [0, top].some((b) => [z, z + side].some((c) => r[0] * a + r[1] * b + r[2] * c + r[3] > 0))); };
      if (![1, -1].every((s) => inside(s, 0) && inside(s, 1)) || !inside(1, 2)) continue;
      const last = out.at(-1);
      if (last && last[0] + last[1] === start) last[1] += n; else out.push([start, n]);
    }
    return out;
  }

  /**
   * One picture on `canvas`. `front` 0 to 1: how far the light has run through the streets; `rise` 0 to 1: how far the houses have come; `tall`: how many
   * times higher than they are; `mist`: metres after which things fade. `streets`, `houses`, `near`, `edges`: how bright each of them is, 0 leaves it out. `clear`: only the lines, transparent.
   */
  paint(camera, { front = 1, trail = 0.02, rise = 0, tall = 1, streets = 1, houses = 1, near = 1, edges = 1, glow = 0.6, light = 1, white = 0, clear = 0, sky = 1, fine = 0.5, mist = 1e6 }) {
    const { gl, width, height, about } = this, close = Math.max(1.5, camera.far * 0.02), { eye, t, matrix, row } = lens(camera, width / height, close);
    const common = { view: matrix, size: [width, height], eye, tower: [about.tower[0], 0, about.tower[1]], scale: (t * height) / 2, near: close, now: rise, tall, mist }, far = camera.far > 3200;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stage);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    const { FLOAT: F, SHORT: S, UNSIGNED_SHORT: U, UNSIGNED_BYTE: B } = gl;
    if (rise > 0) {
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 4);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
      this.#use('HOUSE', { ...common, light: houses });
      for (const [start, n] of [...this.#seen(about.houseCells, row, 400 * tall), ...(far ? [about.houseNear] : [])]) {
        this.#read([[0, 'houseXz', 2, F, false, 8, start * 8, 1], [1, 'houseBox', 4, U, false, 8, start * 8, 1], [2, 'housePose', 2, S, true, 8, start * 8, 1], [3, 'housePose', 1, S, false, 8, start * 8 + 4, 1], [4, 'houseLook', 2, B, true, 4, start * 4, 1]]);
        for (let side = 0; side < 5; side++) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, side * 4, 4, n);
      }
      gl.disable(gl.CULL_FACE);
      this.#use('SOLID', { ...common, light: near });
      this.#read([[0, 'face', 3, F, false, 36, 0], [1, 'face', 3, F, false, 36, 12], [2, 'face', 1, F, false, 36, 24], [3, 'face', 2, F, false, 36, 28]]);
      const skip = far ? about.nearFaces : 0;
      gl.drawArrays(gl.TRIANGLES, skip, this.faces - skip);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (clear) { gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT); gl.depthMask(false); gl.enable(gl.BLEND); }
    if (streets > 0) {
      this.#use('STREET', { ...common, front, trail, light: streets });
      for (const [start, n] of this.#seen(about.roadCells, row, 300)) {
        const at = (k) => start + k;
        this.#read([[0, 'roadXz', 2, F, false, 8, at(0) * 8, 1], [1, 'roadY', 1, S, false, 2, at(0) * 2, 1], [2, 'roadTime', 1, U, true, 2, at(0) * 2, 1], [3, 'roadBright', 1, B, true, 1, at(0), 1], [4, 'roadWidth', 1, B, true, 1, at(0), 1],
          [5, 'roadXz', 2, F, false, 8, at(1) * 8, 1], [6, 'roadY', 1, S, false, 2, at(1) * 2, 1], [7, 'roadTime', 1, U, true, 2, at(1) * 2, 1]]);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n - 1);
      }
    }
    if (rise > 0 && edges > 0) {
      this.#use('EDGE', { ...common, light: edges, fine });
      const skip = far ? about.nearLines : 0;
      this.#read([[0, 3, 0], [1, 3, 12], [2, 1, 24], [3, 2, 28]].map(([at, n, first]) => [at, 'line', n, F, false, 36, skip * 36 + first, 1]));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lines - skip);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.stage); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.targets[0].frame);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    this.#finish({ glow, light, white, sky, clear_: clear });
  }

  #finish(values) {
    const { gl, targets, width, height } = this, pass = (name, from, to, more = {}) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
      gl.viewport(0, 0, to?.w ?? width, to?.h ?? height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from.texture);
      this.#use(name, { from: 0, step_: [1 / from.w, 1 / from.h], ...more });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    for (let i = 1; i < targets.length; i++) pass('SMALLER', targets[i - 1], targets[i]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = targets.length - 1; i > 1; i--) pass('LARGER', targets[i], targets[i - 1]);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, targets[1].texture);
    pass('FINISH', targets[0], null, { sharp: 0, soft: 1, size: [width, height], ...values, glow: values.glow / (targets.length - 1) });
  }
}
