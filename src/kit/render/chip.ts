/** The name of the graphics chip as WebGL tells it, "ANGLE (Apple, ANGLE Metal Renderer: Apple M1, ...)". WebGPU only says "apple". Empty where nobody tells. */
export function chipOf(): string {
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}
