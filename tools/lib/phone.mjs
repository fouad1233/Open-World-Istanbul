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

/** Runs in the page before the game: the limits every WebGPU device keeps, and no extra features. */
export function phoneGraphics() {
  const { gpu } = navigator;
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
  Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
  Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 });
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
