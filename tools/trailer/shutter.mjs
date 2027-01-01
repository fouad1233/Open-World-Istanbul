/**
 * The shutter and the lens: several drawn pictures become one, so what moves is smeared as in a real camera and what is out of focus is soft.
 * Self-contained: stage.mjs sends its source into the page.
 */
export function shutter(game) {
  const canvas = Object.assign(document.createElement('canvas'), { width: game.width, height: game.height });
  // Above the picture of the game and below its interface, which stays sharp.
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
  game.after(canvas);
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl?.getExtension('EXT_color_buffer_float')) throw new Error('no WebGL2 with float targets for the shutter');
  const build = (body) => {
    const program = gl.createProgram();
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, 'void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }'],
      [gl.FRAGMENT_SHADER, `precision highp float; uniform sampler2D map; uniform float share; out vec4 o;
        vec3 light(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
        vec3 screen(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
        float top(vec3 c) { return max(c.r, max(c.g, c.b)); }
        void main() { vec3 c = texelFetch(map, ivec2(gl_FragCoord.xy), 0).rgb; ${body} }`],
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, `#version 300 es\n${text}`);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`shutter: ${gl.getProgramInfoLog(program) || 'a shader does not compile'}`);
    return { program, share: gl.getUniformLocation(program, 'share') };
  };
  // White on the screen stands for anything from white to a lamp. Counting it as six times as bright keeps lamps alive in their streaks;
  // the way back is exact, so what stands still does not change.
  const take = build('c = light(c); o = vec4(c / (1. - .84 * top(c)) * share, share);');
  // Less than one step of a screen as noise: a mean of many pictures has lost the noise of the game, and a dusk sky would show bands.
  const give = build(`c = max(c, 0.); vec2 p = gl_FragCoord.xy; float n = fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
    o = vec4(screen(c / (1. + .84 * top(c))) + (n - .5) / 255., 1.);`);
  const texture = (format, type, inner) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, canvas.width, canvas.height, 0, format, type, null);
    return t;
  };
  const picture = texture(gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8), sum = texture(gl.RGBA, gl.FLOAT, gl.RGBA32F), target = gl.createFramebuffer();
  if (!gl.getExtension('EXT_float_blend')) throw new Error('no blending of float targets for the shutter');
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return {
    open() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    /** Right after the game has drawn, in the same task: later its canvas is empty. */
    add(share) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, game);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.useProgram(take.program);
      gl.uniform1f(take.share, share);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    close() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      gl.useProgram(give.program);
      gl.bindTexture(gl.TEXTURE_2D, sum);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.style.display = 'block';
    },
    /** The bare picture of the game again. */
    away() {
      canvas.style.display = 'none';
    },
  };
}
