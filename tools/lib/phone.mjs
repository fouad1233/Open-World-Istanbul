/**
 * A strong Android phone (Galaxy S26) for the test tools: its screen, its fingers, and a graphics card that promises only what every
 * phone promises. Desktop cards allow more textures per shader and more kinds of pictures; what needs those stays black on a phone, and
 * here the browser says so.
 */
export const PHONE = {
  // Landscape without the bars of the browser; with them 300 px are left of the height.
  viewport: { width: 780, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S942B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
};

/**
 * Runs in the page before the game: the limits every phone keeps, and no extra features. `webgpu` false = a Galaxy S26 with Samsung's
 * own chip (Exynos, sold in Europe and Turkey): Chrome gives no WebGPU to its graphics card, so everything is drawn with WebGL2.
 */
export function phoneGraphics(webgpu = true) {
  const { gpu } = navigator;
  Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
  Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 });
  if (!webgpu) {
    if (gpu) gpu.requestAdapter = async () => null;
    const gl = WebGL2RenderingContext.prototype, { getExtension, getParameter, getSupportedExtensions, shaderSource } = gl;
    // What some phones lack. Without EXT_clip_control depth cannot run backwards, and far away it is coarse.
    const MISSING = new Set(['EXT_clip_control', 'OES_texture_float_linear', 'EXT_texture_norm16', 'WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb', 'EXT_texture_compression_bptc', 'EXT_texture_compression_rgtc', 'WEBGL_polygon_mode']);
    gl.getExtension = function (name) { return MISSING.has(name) ? null : getExtension.call(this, name); };
    gl.getSupportedExtensions = function () { return getSupportedExtensions.call(this).filter((e) => !MISSING.has(e)); };
    const LEAST = { MAX_TEXTURE_IMAGE_UNITS: 16, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 16, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 32, MAX_UNIFORM_BLOCK_SIZE: 65536, MAX_TEXTURE_SIZE: 8192, MAX_ARRAY_TEXTURE_LAYERS: 256, MAX_SAMPLES: 4 };
    const least = new Map(Object.entries(LEAST).map(([k, v]) => [gl[k], v]));
    gl.getParameter = function (id) { const v = getParameter.call(this, id); return least.has(id) ? Math.min(least.get(id), v) : v; };
    // This browser links shaders that a phone refuses, so count here what the fragment shader really reads.
    gl.shaderSource = function (shader, source) {
      const used = (kind) => [...source.matchAll(kind)].filter(([, name]) => source.split(new RegExp(`\\b${name}\\b`)).length > 2).length;
      const textures = used(/uniform\s+(?:highp|mediump|lowp)?\s*[iu]?sampler\w+\s+(\w+)/g), blocks = [...source.matchAll(/uniform\s+\w+\s*\{/g)].length, ways = used(/^\s*(?:flat\s+)?in\s+(?:highp|mediump|lowp)?\s*\w+\s+(\w+)\s*;/gm);
      const most = (globalThis.__shaders ??= { textures: 0, blocks: 0, ways: 0, count: 0 });
      Object.assign(most, { textures: Math.max(most.textures, textures), blocks: Math.max(most.blocks, blocks), ways: Math.max(most.ways, ways), count: most.count + 1 });
      if (textures > 16 || blocks > 12) console.error(`a phone refuses this shader: ${textures} textures (16), ${blocks} uniform blocks (12)`);
      return shaderSource.call(this, shader, source);
    };
    return;
  }
  if (!gpu) return;
  const LEAST = {
    maxTextureDimension1D: 8192, maxTextureDimension2D: 8192, maxTextureDimension3D: 2048, maxTextureArrayLayers: 256, maxSampledTexturesPerShaderStage: 16, maxSamplersPerShaderStage: 16,
    maxStorageBuffersPerShaderStage: 8, maxStorageTexturesPerShaderStage: 4, maxUniformBuffersPerShaderStage: 12, maxUniformBufferBindingSize: 65536, maxStorageBufferBindingSize: 134217728,
    maxVertexBuffers: 8, maxBufferSize: 268435456, maxVertexAttributes: 16, maxVertexBufferArrayStride: 2048, maxInterStageShaderVariables: 16, maxColorAttachments: 8, maxColorAttachmentBytesPerSample: 32,
    maxComputeWorkgroupStorageSize: 16384, maxComputeInvocationsPerWorkgroup: 256,
  };
  const KEPT = new Set(['core-features-and-limits', 'texture-compression-etc2', 'texture-compression-astc', 'depth-clip-control', 'indirect-first-instance']);
  const ask = gpu.requestAdapter.bind(gpu);
  gpu.requestAdapter = async (options) => {
    const adapter = await ask(options);
    if (!adapter) return adapter;
    const limits = {};
    for (const k in adapter.limits) limits[k] = k in LEAST ? Math.min(LEAST[k], adapter.limits[k]) : adapter.limits[k];
    const features = new Set([...adapter.features].filter((f) => KEPT.has(f)));
    const give = adapter.requestDevice.bind(adapter);
    Object.defineProperty(adapter, 'limits', { value: limits });
    Object.defineProperty(adapter, 'features', { value: features });
    adapter.requestDevice = (d = {}) => give({ ...d, requiredFeatures: [...(d.requiredFeatures ?? [])].filter((f) => features.has(f)), requiredLimits: Object.fromEntries(Object.entries(d.requiredLimits ?? {}).map(([k, v]) => [k, k in LEAST ? Math.min(v, LEAST[k]) : v])) });
    return adapter;
  };
}

/** Real touches through the browser, several fingers at once. Coordinates in CSS pixels. */
export class Fingers {
  #cdp;
  #down = new Map();

  static async on(tab) {
    const f = new Fingers();
    f.#cdp = await tab.context().newCDPSession(tab);
    return f;
  }

  /** The browser wants all fingers for a start and a move, and for an end only the one that goes. */
  #send(type, fingers = this.#down) {
    return this.#cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([id, [x, y]]) => ({ id, x, y })) });
  }

  down(id, x, y) {
    this.#down.set(id, [x, y]);
    return this.#send('touchStart');
  }

  move(id, x, y) {
    this.#down.set(id, [x, y]);
    return this.#send('touchMove');
  }

  up(id) {
    const at = this.#down.get(id);
    this.#down.delete(id);
    return this.#send('touchEnd', this.#down.size ? [[id, at]] : []);
  }

  async tap(x, y) {
    await this.down(9, x, y);
    await this.up(9);
  }
}
