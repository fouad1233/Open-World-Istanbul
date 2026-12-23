import { BoxGeometry, InstancedBufferGeometry, InterleavedBufferAttribute, Mesh, PlaneGeometry, type Material } from 'three/webgpu';
import type { ParticlePool } from './pools.ts';

/** One draw call for a whole pool. Invisible, and free, while the pool is empty. */
export class ParticleMesh extends Mesh<InstancedBufferGeometry, Material> {
  readonly pool: ParticlePool;

  constructor(name: string, pool: ParticlePool, material: Material, body: 'quad' | 'box', order: number) {
    const shape = body === 'quad' ? new PlaneGeometry(1, 1) : new BoxGeometry(1, 1, 1);
    const g = new InstancedBufferGeometry();
    g.setIndex(shape.index);
    g.setAttribute('position', shape.getAttribute('position'));
    if (body === 'box') g.setAttribute('normal', shape.getAttribute('normal'));
    ['pStart', 'pSpeed', 'pLook', 'pPlace'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(pool.buffer, 4, i * 4)));
    g.instanceCount = 0;
    super(g, material);
    this.pool = pool;
    this.name = name;
    this.frustumCulled = false;
    this.matrixAutoUpdate = false;
    this.renderOrder = order;
    this.visible = false;
  }

  refresh(): void {
    this.geometry.instanceCount = this.pool.drawn;
    this.visible = this.pool.drawn > 0;
  }

  /** Frees the GPU side. */
  free(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
