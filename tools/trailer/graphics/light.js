/** How the city shines: the shaders of city.js. Everything is light in linear colours and is added up; FINISH makes a picture of it. */

const linear = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const vec = (hex) => `vec3(${linear(hex).map((v) => v.toFixed(5)).join(', ')})`;
const COLOURS = `const vec3 NIGHT = ${vec('#0b1620')}, CREAM = ${vec('#f6efe0')}, PINK = ${vec('#ef6aa8')}, ORANGE = ${vec('#d98a5b')};\n`;

/** Shared by everything that stands in the city. `scale`: pixels of a metre one metre before the camera. */
const WORLD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
precision highp isampler2D;
uniform mat4 view;
uniform vec2 size;
uniform vec3 eye, tower;
uniform float scale, near, now, tall, mist;
float haze(float w) { return exp(-w / mist); }
// Things lie in textures 4096 wide and are fetched by the number of the corner: copies of one shape would be drawn one by one without a graphics card.
ivec2 cell(int i) { return ivec2(i & 4095, i >> 12); }
const int QUAD[6] = int[6](0, 1, 2, 2, 1, 3);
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
void strip(int corner, vec3 a, vec3 b, float half_, float detail) {
  vec4 p = view * vec4(a, 1.0), q = view * vec4(b, 1.0);
  if (p.w < near && q.w < near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float s = 0.0, e = 1.0;
  if (p.w < near) { s = (near - p.w) / (q.w - p.w); p = mix(p, q, s); }
  else if (q.w < near) { e = (near - p.w) / (q.w - p.w); q = mix(p, q, e); }
  vec2 u = p.xy / p.w * size * 0.5, v = q.xy / q.w * size * 0.5, d = v - u;
  float l = length(d);
  d = l > 1e-4 ? d / l : vec2(1.0, 0.0);
  bool end = (corner & 1) == 1;
  float side = (corner & 2) == 2 ? 1.0 : -1.0, r = half_ + 1.6;
  vec4 at = end ? q : p;
  vec2 o = vec2(-d.y, d.x) * side * r + d * (end ? 0.7 : -0.7);
  across = side * r; radius = half_; along = end ? e : s; long_ = l; place = end ? l + 0.7 : -0.7; whole = mix(1.0, smoothstep(0.4, 2.2, l), detail);
  gl_Position = vec4(at.xy + o / (size * 0.5) * at.w, at.zw);
}
`;

/** Two pieces of one line share the pixel in which they meet: together they are as bright there as everywhere. */
const JOINT = 'float joint(float at, float l) { return clamp((at + 0.7) / 1.4, 0.0, 1.0) + clamp((l + 0.7 - at) / 1.4, 0.0, 1.0) - 1.0; }\n';

export const STREET = [`${WORLD}${STRIP}
uniform sampler2D at; uniform usampler2D look;
uniform float front;
flat out float power, big;
out float when;
void main() {
  int i = gl_VertexID / 6;
  vec4 here = vec4(texelFetch(look, cell(i), 0)), next = vec4(texelFetch(look, cell(i + 1), 0));
  float t0 = here.y / 65535.0, t1 = next.y / 65535.0, bright = here.z / 51000.0, wide = here.w * 0.01;
  if (here.z == 0.0 || min(t0, t1) > front) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 a = texelFetch(at, cell(i), 0).xy, b = texelFetch(at, cell(i + 1), 0).xy;
  vec3 p = vec3(a.x, here.x * 0.1 - 999.6, a.y), q = vec3(b.x, next.x * 0.1 - 999.6, b.y);
  float w = max((view * vec4((p + q) * 0.5, 1.0)).w, near), px = wide * scale / w;
  // A street thinner than a pixel stays a pixel wide and gives less light instead: the city does not flicker when the camera moves.
  power = bright * pow(min(px / 1.6, 1.0), 0.62) * mix(0.25, 1.0, haze(w)); big = px;
  strip(QUAD[gl_VertexID % 6], p, q, max(0.75, px * 0.5), 0.0);
  when = mix(t0, t1, along);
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

export const HOUSE = [`${WORLD}
uniform sampler2D at; uniform usampler2D look; uniform isampler2D pose;
out vec2 face;
flat out vec2 span;
flat out float lit, tiny, own, new_, air;
out float up;
void main() {
  int i = gl_VertexID / 18, side = (gl_VertexID / 6) % 3, corner = QUAD[gl_VertexID % 6];
  vec4 box = vec4(texelFetch(look, cell(i), 0));
  ivec4 more = texelFetch(pose, cell(i), 0);
  float inland = float((more.w >> 8) & 255) / 255.0, luck = float(more.w & 255) / 255.0;
  vec2 k = risen(box.w / 65535.0 * 1.2);
  if (k.x <= 0.0 || inland < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 middle = texelFetch(at, cell(i), 0).xy, m = box.xy * 0.1, turn = vec2(more.xy) / 32767.0, e = eye.xz - middle, u = vec2(corner & 1, corner >> 1);
  // Of five sides the eye sees the roof and the two walls that look at it.
  vec2 seen = sign(vec2(turn.y * e.x - turn.x * e.y, turn.x * e.x + turn.y * e.y)) * 0.5;
  float h = box.z * 0.1 * k.x * tall;
  vec2 p = (side == 0 ? u - 0.5 : side == 1 ? vec2(seen.x, u.x - 0.5) : vec2(u.x - 0.5, seen.y)) * m;
  float y = side == 0 ? 1.0 : u.y;
  vec3 w = vec3(middle.x + turn.y * p.x + turn.x * p.y, float(more.z) * 0.1 + y * h, middle.y - turn.x * p.x + turn.y * p.y);
  span = side == 0 ? m : vec2(side == 1 ? m.y : m.x, h);
  face = u * span;
  lit = side == 0 ? 1.0 : side == 1 ? 0.25 : 0.5; up = y * h / tall;
  gl_Position = view * vec4(w, 1.0);
  float far = max(gl_Position.w, near), high = box.z * 0.1;
  tiny = smoothstep(3.0, 15.0, scale / far * min(m.x, m.y));
  // From far a few houses are brighter than the rest, and the high ones always.
  own = mix(0.035 + 0.8 * pow(luck, 8.0) + 0.35 * smoothstep(35.0, 110.0, high), 1.0, tiny) * inland; new_ = k.y; air = haze(far);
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
export const SOLID = [`${WORLD}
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
export const EDGE = [`${WORLD}${STRIP}
uniform sampler2D at;
uniform float fine;
flat out float power;
void main() {
  int i = gl_VertexID / 6 * 3;
  vec4 one = texelFetch(at, cell(i), 0), two = texelFetch(at, cell(i + 1), 0), three = texelFetch(at, cell(i + 2), 0);
  vec3 a = one.xyz, b = two.xyz;
  float foot = one.w;
  vec2 middle = vec2(two.w, three.x);
  float k = risen(moment(middle)).x, g = k * tall, own = length(middle - tower.xz) < 1.0 ? 1.0 : 0.0;
  if (k <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = vec3(a.x, foot + (a.y - foot) * g, a.z), q = vec3(b.x, foot + (b.y - foot) * g, b.z);
  float w = max((view * vec4(p, 1.0)).w, near), metre = scale / w;
  power = mix(0.5, 0.8, own) * clamp(metre * 1.4, 0.0, 1.0) * mix(0.3, 1.0, haze(w));
  strip(QUAD[gl_VertexID % 6], p, q, fine, 1.0);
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

export const SCREEN = '#version 300 es\nprecision highp float;\nout vec2 uv;\nvoid main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }';
/** Half the size with thirteen taps; on the way up three by three. What glows, glows softly and far. */
export const SMALLER = `#version 300 es
precision highp float;
uniform sampler2D from; uniform vec2 step_; in vec2 uv; out vec4 colour;
void main() {
  vec4 s = texture(from, uv) * 0.25;
  for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0); s += texture(from, uv + d * step_) * 0.125 + texture(from, uv + vec2(d.x, 0.0) * step_ * 1.6) * 0.03125 + texture(from, uv + vec2(0.0, d.y) * step_ * 1.6) * 0.03125; }
  colour = s;
}`;
export const LARGER = `#version 300 es
precision highp float;
uniform sampler2D from; uniform vec2 step_; in vec2 uv; out vec4 colour;
void main() { vec4 s = vec4(0.0); for (int i = 0; i < 9; i++) { ivec2 d = ivec2(i % 3 - 1, i / 3 - 1); s += texture(from, uv + vec2(d) * step_) * float((2 - abs(d.x)) * (2 - abs(d.y))) / 16.0; } colour = s; }`;
export const FINISH = `#version 300 es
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
