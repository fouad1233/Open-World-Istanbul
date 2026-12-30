import { type PerspectiveCamera, WebGPURenderer } from 'three/webgpu';
import type { Logger } from '@contracts';

export interface GpuInfo {
  backend: 'webgpu' | 'webgl2';
  /** Human readable, may be empty: browsers hide it for privacy. */
  name: string;
  /** Drawn by the processor: remote desktops, virtual machines, test containers. */
  software: boolean;
  maxTextureSize: number;
  maxBufferSize: number;
}

/** Limits that big scenes run into (cascaded shadows + texture arrays + instancing); asked for only up to what the adapter has. */
const WANTED: Record<string, number> = {
  maxSampledTexturesPerShaderStage: 32,
  maxSamplersPerShaderStage: 16,
  maxStorageBuffersPerShaderStage: 10,
  maxStorageBufferBindingSize: 512 * 2 ** 20,
  maxBufferSize: 1024 * 2 ** 20,
  maxTextureDimension2D: 16384,
  maxTextureArrayLayers: 2048,
  maxColorAttachmentBytesPerSample: 64,
};

/** Creates and initialises the renderer: WebGPU when the browser has it, WebGL2 otherwise or when forced. */
export async function createRenderer(forceWebGL: boolean, log: Logger): Promise<{ renderer: WebGPURenderer; gpu: GpuInfo }> {
  // Every picture is drawn into textures first; the canvas needs no depth buffer of its own.
  const base = { antialias: false, alpha: false, depth: false, reversedDepthBuffer: true, powerPreference: 'high-performance' as const };
  if (!forceWebGL && navigator.gpu) {
    try {
      const options: GPURequestAdapterOptions & { featureLevel: string } = { powerPreference: 'high-performance', featureLevel: 'compatibility' };
      const adapter = await navigator.gpu.requestAdapter(options);
      if (adapter) {
        const limits = adapter.limits as unknown as Record<string, number>;
        const device = await adapter.requestDevice({
          requiredFeatures: [...adapter.features].filter((f) => !f.startsWith('chromium-')) as GPUFeatureName[],
          requiredLimits: Object.fromEntries(Object.entries(WANTED).filter(([k]) => k in limits).map(([k, v]) => [k, Math.min(v, limits[k]!)])),
        });
        const renderer = new WebGPURenderer({ ...base, device });
        await renderer.init();
        const { vendor, architecture, description, isFallbackAdapter } = adapter.info;
        const name = [vendor, architecture, description].filter(Boolean).join(' ');
        return {
          renderer,
          gpu: {
            backend: 'webgpu', name, software: isFallbackAdapter === true || SOFTWARE.test(name),
            maxTextureSize: device.limits.maxTextureDimension2D, maxBufferSize: device.limits.maxBufferSize,
          },
        };
      }
    } catch (error) {
      log.warn('WebGPU could not start, using WebGL2:', error);
    }
  }
  const renderer = new WebGPURenderer({ ...base, forceWebGL: true });
  await renderer.init();
  const gl = (renderer.backend as unknown as { gl: WebGL2RenderingContext }).gl;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  return {
    renderer,
    gpu: { backend: 'webgl2', name, software: SOFTWARE.test(name), maxTextureSize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)), maxBufferSize: 256 * 2 ** 20 },
  };
}

/** Names of what draws without a graphics card; WARP is the one of Windows. `desktop/card.cjs` has the same list. */
const SOFTWARE = /swiftshader|llvmpipe|warp|software|basic render/i;

/**
 * Gives a camera the depth of this card. three.js does the same when it first draws with a camera, but `steady.ts` puts back the lens it found before
 * that drawing: an older one, with which far houses covered near ones until something changed the angle of view.
 */
export function fitCamera(camera: PerspectiveCamera, { coordinateSystem, reversedDepthBuffer }: Pick<WebGPURenderer, 'coordinateSystem' | 'reversedDepthBuffer'>): void {
  Object.assign(camera, { coordinateSystem, _reversedDepth: reversedDepthBuffer });
  camera.updateProjectionMatrix();
}
