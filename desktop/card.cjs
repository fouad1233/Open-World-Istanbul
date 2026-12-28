/** Which card draws the game: `{ draws: 'WebGPU' | 'WebGL2', name, software }`, null when nothing can. */
const askCard = (page) => page.executeJavaScript(`(${look})()`);

/** Runs in the page. The same question as in src/modules/engine/render/gpu.ts. */
async function look() {
  const software = /swiftshader|llvmpipe|warp|software|basic render/i;
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' }).catch(() => null);
  if (adapter) {
    const { vendor, architecture, description, isFallbackAdapter } = adapter.info, name = [vendor, architecture, description].filter(Boolean).join(' ');
    return { draws: 'WebGPU', name, software: isFallbackAdapter === true || software.test(name) };
  }
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { draws: 'WebGL2', name, software: software.test(name) };
}

module.exports = { askCard };
