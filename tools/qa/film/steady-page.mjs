/** The part of `steady.mjs` that runs in the page: one picture, its depth and its camera, taken in the same moment. */
import { FloatType, NearestFilter, NodeMaterial, QuadMesh, RedFormat, RenderTarget } from 'three/webgpu';
import { texture, uv, vec4 } from 'three/tsl';
import { metresOf } from '/src/modules/engine/render/small-picture.ts';

const base64 = (buffer) => new Promise((done) => {
  const r = new FileReader();
  r.onload = () => done(r.result.slice(r.result.indexOf(',') + 1));
  r.readAsDataURL(buffer instanceof Blob ? buffer : new Blob([buffer]));
});

export async function watch(render) {
  const { renderer, camera, canvas } = render, metres = metresOf(camera), aim = renderer.setRenderTarget.bind(renderer);
  let scene = null, made = null, ways = null, small = null, shift = null;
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
    return aim(target, ...rest);
  };
  const quad = new QuadMesh(new NodeMaterial()), far = new RenderTarget(1, 1, { depthBuffer: false, type: FloatType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter });
  return {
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
      const car = window.__qa.player.vehicle;
      if (car) shot.car = [car.position.x, car.position.y, car.position.z, ...(car.turn ? [car.turn.x, car.turn.y, car.turn.z, car.turn.w] : [0, Math.sin(car.yaw / 2), 0, Math.cos(car.yaw / 2)])];
      return { info, image, depth: await base64(depth.buffer), size: [scene.width, scene.height], canvas: [canvas.width, canvas.height], camera: shot };
    },
  };
}
