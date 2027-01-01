/** Draws the city of make-city.mjs as light: streets as lines, houses as dark boxes with bright edges. WebGL 2, no library. */
import { EDGE, FINISH, HOUSE, LARGER, SCREEN, SMALLER, SOLID, STREET } from './light.js';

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
