/** For whatever is in its place for a single picture: drops, flakes, sparks, birds. */
import { AddEquation, CustomBlending, OneMinusSrcAlphaFactor, SrcAlphaFactor, ZeroFactor, type NodeMaterial } from 'three/webgpu';
import { output, vec4 } from 'three/tsl';

/** Alpha of the scene picture below which something fleeting covers the pixel. */
export const FLEETING = 0.95;

/**
 * The smoothing over time takes the mean of up to twenty pictures, and whatever is in a place in only one of them would be gone: rain without drops, a sky without
 * gulls. Such things leave a mark in the alpha channel of the scene picture (1 minus what they cover; everything else leaves 1 there), and are shown as they are now.
 * Transparent things keep the blending they have.
 */
export function fleeting<M extends NodeMaterial>(m: M): M {
  if (!m.transparent) {
    m.outputNode = vec4(output.rgb, 0);
    return m;
  }
  if (m.blending !== CustomBlending) Object.assign(m, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor });
  return Object.assign(m, { blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor });
}
