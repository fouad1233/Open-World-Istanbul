/** The part of `steady.mjs` that runs in the page: one picture, its depth and its camera, taken in the same moment. */
import { FloatType, NearestFilter, NodeMaterial, QuadMesh, RedFormat, RenderTarget } from 'three/webgpu';
import { ivec2, screenCoordinate, texture, textureLoad, uv, vec4 } from 'three/tsl';
import { metresOf } from '/src/modules/engine/render/small-picture.ts';

const base64 = (buffer) => new Promise((done) => {
  const r = new FileReader();
  r.onload = () => done(r.result.slice(r.result.indexOf(',') + 1));
  r.readAsDataURL(buffer instanceof Blob ? buffer : new Blob([buffer]));
});

export async function watch(render) {
  const { renderer, camera, canvas } = render, metres = metresOf(camera), aim = renderer.setRenderTarget.bind(renderer);
  let scene = null, made = null, ways = null, small = null, sun = null, shift = null;
  // The target of the scene pass belongs to the chain of effects, which tells nobody about it.
  renderer.setRenderTarget = (target, ...rest) => {
    if (target?.depthTexture && target.texture?.name === 'output' && target.width === render.sceneSize[0]) {
      scene = target;
      // The smoothing over time looks a little beside the middle of the pixels while the scene is drawn.
      const { elements: e } = camera.projectionMatrix;
      shift = [(e[8] * target.width) / 2, (-e[9] * target.height) / 2];
    }
    if (target?.texture?.name.startsWith('steady_way')) ways = target;
    if (target?.texture?.name === 'steady_small') small = target;
    if (target?.depthTexture?.name === 'sun shadow') sun = target;
    return aim(target, ...rest);
  };
  const quad = new QuadMesh(new NodeMaterial()), light = new QuadMesh(new NodeMaterial()), far = new RenderTarget(1, 1, { depthBuffer: false, type: FloatType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter });
  return {
    /** Pictures one after the other, each waited for. Medians: from the order to its end, and what is left of that when the processor is done. The clock of the page is not the real one here. */
    async pace(count) {
      const whole = [], card = [], { device, gl } = renderer.backend, middle = (a) => a.sort((x, y) => x - y)[a.length >> 1];
      for (let i = 0; i < count; i++) {
        const from = Date.now();
        await window.__qa.frame(1, null, null, 0, 1000 / 30);
        const ordered = Date.now();
        if (device) await device.queue.onSubmittedWorkDone();
        else gl.finish();
        whole.push(Date.now() - from);
        card.push(Date.now() - ordered);
      }
      return `${middle(whole)} ms per picture, ${middle(card)} of them after the order, quickest quarter ${whole[count >> 2]} and ${card[count >> 2]}; ${render.quality.level}, scene ${render.sceneSize}, canvas ${canvas.width},${canvas.height}`;
    },
    /** `inside` = also what the smoothing over time works with. */
    async picture(steps, t, inside = false) {
      const info = await window.__qa.frame(steps, null, null, t, 1000 / 60);
      // Now, before the browser takes the picture away.
      const copy = new OffscreenCanvas(canvas.width, canvas.height);
      copy.getContext('2d').drawImage(canvas, 0, 0);
      const shot = { p: [...camera.projectionMatrix.elements], v: [...camera.matrixWorldInverse.elements] };
      if (made !== scene.depthTexture) {
        made = scene.depthTexture;
        quad.material.fragmentNode = vec4(metres(texture(made, uv()).r), 0, 0, 1);
        quad.material.needsUpdate = true;
      }
      far.setSize(scene.width, scene.height);
      aim(far);
      quad.render(renderer);
      aim(null);
      const [image, raw] = await Promise.all([copy.convertToBlob({ type: 'image/png' }).then(base64), renderer.readRenderTargetPixelsAsync(far, 0, 0, scene.width, scene.height)]);
      // Sixteen bits: 2048 steps for every doubling of the distance, from 1/16 m on.
      const depth = new Uint16Array(scene.width * scene.height), flip = render.backend === 'webgl2';
      for (let y = 0, i = 0; y < scene.height; y++) for (let x = 0, from = (flip ? scene.height - 1 - y : y) * scene.width; x < scene.width; x++) depth[i++] = Math.min(65535, Math.max(0, (Math.log2(raw[from + x]) + 4) * 2048));
      const dump = async (target) => {
        const px = await renderer.readRenderTargetPixelsAsync(target, 0, 0, target.width, target.height);
        return base64(px.buffer.slice(px.byteOffset, px.byteOffset + px.byteLength));
      };
      if (inside && ways) shot.inside = { shift, way: await dump(ways), small: await dump(small) };
      if (inside && sun) {
        const { width, height } = sun;
        light.material.fragmentNode ??= vec4(textureLoad(sun.depthTexture, ivec2(screenCoordinate.xy)).r, 0, 0, 1);
        far.setSize(width, height);
        aim(far);
        light.render(renderer);
        aim(null);
        shot.inside.sun = await dump(far);
      }
      // Place, turn and half size of whatever has a way of its own.
      const eye = camera.position, near = (p, d) => Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) < d, pose = (e, half) => [e.position.x, e.position.y, e.position.z, ...(e.turn ? [e.turn.x, e.turn.y, e.turn.z, e.turn.w] : [0, Math.sin(e.yaw / 2), 0, Math.cos(e.yaw / 2)]), ...half];
      const { all } = window.__qa.service('vehicles'), mine = window.__qa.player.vehicle, size = (v) => [v.def.dimensions.width / 2 + 0.2, v.def.dimensions.height + 0.2, v.def.dimensions.length / 2 + 0.2];
      if (mine) shot.car = pose(mine, size(mine));
      shot.movers = Object.fromEntries([...[...all].filter((v) => v !== mine && near(v.position, 110)).map((v) => [v.id, pose(v, size(v))]), ...[...window.__qa.service('entities').near(eye, 60, ['npc', 'animal', 'player'])].map((e) => [e.id, pose(e, [0.6, 2, 0.6])])]);
      return { info, image, depth: await base64(depth.buffer), size: [scene.width, scene.height], canvas: [canvas.width, canvas.height], camera: shot };
    },
  };
}
