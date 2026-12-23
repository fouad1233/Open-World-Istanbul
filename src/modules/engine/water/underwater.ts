import { BackSide, BufferAttribute, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Vector3, type Node, type PerspectiveCamera } from 'three/webgpu';
import { attribute, cameraViewMatrix, Fn, If, mix, normalize, uniform, varying, vec3 } from 'three/tsl';
import { MURK_COLOUR, UNDERWATER_VIEW } from './optics.ts';
import type { WaterShared } from './water-shared.ts';
import { WaveNodes } from './wave-nodes.ts';

const SHELLS = 14;
const NEAREST = 0.5;

/**
 * Murky water around a camera below the surface: veils on spheres around the eye, the far ones first. Each hides as much
 * as the water between it and the next one, so walls, boats and the sea bed sink into green without reading the depth
 * buffer. The spheres end at the waves, which gives a clean line when the eye is half in the water.
 */
export class Underwater {
  readonly mesh: Mesh;
  readonly #eye = uniform(new Vector3());

  constructor(shared: WaterShared) {
    const g = new InstancedBufferGeometry(), sphere = new IcosahedronGeometry(1, 3);
    g.setAttribute('position', sphere.getAttribute('position') as BufferAttribute);
    g.setAttribute('normal', sphere.getAttribute('normal') as BufferAttribute);
    const shells = new Float32Array(SHELLS * 2), ratio = (UNDERWATER_VIEW * 2.2 / NEAREST) ** (1 / (SHELLS - 1));
    for (let i = 0; i < SHELLS; i++) {
      const radius = NEAREST * ratio ** (SHELLS - 1 - i);
      // Visibility is where 2 % of the light is left.
      shells.set([radius, i === 0 ? 1 : 1 - Math.exp((-3.9 / UNDERWATER_VIEW) * (radius * ratio - radius))], i * 2);
    }
    g.setAttribute('shell', new InstancedBufferAttribute(shells, 2));
    g.instanceCount = SHELLS;

    const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: BackSide, fog: false, roughness: 1, metalness: 0 });
    const shell = attribute<'vec2'>('shell', 'vec2'), direction = attribute<'vec3'>('position', 'vec3');
    m.positionNode = direction.mul(shell.x).add(this.#eye) as unknown as Node<'vec3'>;
    const p = varying(direction.mul(shell.x).add(this.#eye)), up = varying(direction.y);
    const gains = WaveNodes.gains(shared.map.seaNode(shared.uniforms.camera as unknown as Node<'vec2'>).x as unknown as Node<'float'>);
    m.colorNode = Fn(() => {
      If(p.y.greaterThan(-1.6), () => {
        p.y.greaterThan(shared.waves.surface(p.xz as unknown as Node<'vec2'>, gains).x).discard();
      });
      return MURK_COLOUR.mul(mix(0.35, 1.9, up.mul(0.5).add(0.5)));
    })() as unknown as Node<'color'>;
    m.opacityNode = varying(shell.y) as unknown as Node<'float'>;
    // Lit like a level surface from everywhere: light in the water has lost its direction.
    m.normalNode = normalize(vec3(0, 1, 0).transformDirection(cameraViewMatrix)) as unknown as Node<'vec3'>;
    m.envMapIntensity = 1;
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
    (this.mesh.material as MeshStandardNodeMaterial).dispose();
  }
}
