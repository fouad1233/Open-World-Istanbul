/**
 * How many textures each material reads. A shader may read 16 on many cards; with one more its things are not drawn at all, and what is missing
 * is seen only from places where all of light, mirrors and shadows meet. Runs in the page before the game: `tab.addInitScript(countTextures)`.
 */
export function countTextures() {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  const seen = (globalThis.owiTextures = {}), code = new WeakMap(), { createShaderModule } = device;
  device.createShaderModule = function (d) {
    const module = createShaderModule.call(this, d);
    code.set(module, d.code);
    return module;
  };
  for (const name of ['createRenderPipeline', 'createRenderPipelineAsync']) {
    const create = device[name];
    device[name] = function (d) {
      const read = [...(code.get(d.fragment?.module) ?? '').matchAll(/var\s+(\w+)\s*:\s*texture_\w+/g)].map((m) => m[1]);
      if (read.length > (seen[d.label]?.length ?? 0)) seen[d.label] = read;
      return create.call(this, d);
    };
  }
}

/** Materials with at least `least` textures, most first: [[label, names], ...]. */
export const crowded = (tab, least = 16) => tab.evaluate((n) => Object.entries(globalThis.owiTextures ?? {}).filter(([, t]) => t.length >= n).sort((a, b) => b[1].length - a[1].length), least);
