import { BackSide, InstancedBufferAttribute, InstancedBufferGeometry, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial, Vector3, WebGPUCoordinateSystem, type Node, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu';
import { attribute, cameraProjectionMatrix, Fn, If, interleavedGradientNoise, mix, positionView, pow, screenCoordinate, uniform, varying, vec3, vec4 } from 'three/tsl';
import { globals } from '@kit/render/globals.ts';
import { MURK_COLOUR, plainSky, UNDERWATER_VIEW } from './optics.ts';
import type { WaterShared } from './water-shared.ts';
import { WaveNodes } from './wave-nodes.ts';

const SHELLS = 14;
const NEAREST = 0.5;
/** Each shell is this much wider than the next one; the last ends where nothing is left to see. */
const RATIO = ((UNDERWATER_VIEW * 2.2) / NEAREST) ** (1 / (SHELLS - 1));

/**
 * Murky water around a camera below the surface: veils on spheres around the eye, the far ones first. Each hides as much
 * as the water between it and the next one, so walls, boats and the sea bed sink into green without a copy of the depth
 * buffer. The spheres end at the waves, which gives a clean line when the eye is half in the water.
 */
export class Underwater {
  readonly mesh: Mesh;
  readonly #eye = uniform(new Vector3());

  constructor(shared: WaterShared, renderer: WebGPURenderer) {
    const g = new InstancedBufferGeometry(), sphere = new IcosahedronGeometry(1, 3);
    g.setAttribute('position', sphere.getAttribute('position'));
    const shells = new Float32Array(SHELLS * 2);
    for (let i = 0; i < SHELLS; i++) {
      const radius = NEAREST * RATIO ** (SHELLS - 1 - i);
      // Visibility is where 2 % of the light is left.
      shells.set([radius, i === 0 ? 1 : 1 - Math.exp((-3.9 / UNDERWATER_VIEW) * radius * (RATIO - 1))], i * 2);
    }
    g.setAttribute('shell', new InstancedBufferAttribute(shells, 2));
    g.instanceCount = SHELLS;

    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: BackSide, fog: false });
    const shell = attribute<'vec2'>('shell', 'vec2'), direction = attribute<'vec3'>('position', 'vec3');
    const place = direction.mul(shell.x).add(this.#eye);
    m.positionNode = place as unknown as Node<'vec3'>;
    const p = varying(place), up = varying(direction.y);
    // Light from the whole sky and the sun; in the water it soon has lost its direction.
    const zenith = vec3(0, 1, 0) as unknown as Node<'vec3'>;
    const light = varying(Fn(() => (shared.sky ?? plainSky)(zenith).add(globals.sunColor.rgb.mul(globals.sunDirection.y.max(0).div(Math.PI))))());
    const gains = WaveNodes.gains(shared.map.seaNode(shared.uniforms.camera as unknown as Node<'vec2'>).x as unknown as Node<'float'>);
    m.colorNode = Fn(() => {
      If(p.y.greaterThan(-1.6), () => {
        p.y.greaterThan(shared.waves.surface(p.xz as unknown as Node<'vec2'>, gains).x).discard();
      });
      return MURK_COLOUR.mul(light).mul(mix(0.3, 2, pow(up.mul(0.5).add(0.5), 1.5)));
    })() as unknown as Node<'color'>;
    m.opacityNode = varying(shell.y) as unknown as Node<'float'>;
    // Noise in the depth test spreads the edge where a wall cuts through a veil over the whole gap to the next veil.
    const clip = cameraProjectionMatrix.mul(vec4(positionView.mul(pow(RATIO, interleavedGradientNoise(screenCoordinate.xy))), 1)), depth = clip.z.div(clip.w);
    const zeroToOne = renderer.coordinateSystem === WebGPUCoordinateSystem || renderer.reversedDepthBuffer;
    m.depthNode = (zeroToOne ? depth : depth.mul(0.5).add(0.5)) as unknown as Node<'float'>;
    this.mesh = new Mesh(g, m);
    this.mesh.name = 'underwater';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 900;
    this.mesh.visible = false;
  }

  /** The mesh moves with the local origin, like the sea. */
  update(camera: PerspectiveCamera, below: boolean, originX: number, originZ: number): void {
    this.mesh.visible = below;
    if (!below) return;
    this.mesh.position.set(originX, 0, originZ);
    this.#eye.value.set(camera.position.x - originX, camera.position.y, camera.position.z - originZ);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
  }
}
