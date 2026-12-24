import { AdditiveBlending, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicNodeMaterial, NormalBlending, RingGeometry, Shape, TorusGeometry, type BufferGeometry } from 'three/webgpu';
import { color, float, positionLocal, sin, time, uniform, uv, vec3 } from 'three/tsl';
import type { Point3 } from '@contracts';
import type { Mark, MarkLook } from './stage-view.ts';

const COLORS: Record<MarkLook, string> = { start: '#ffb81f', goal: '#ffb81f', check: '#19b8ff', finish: '#ffffff', target: '#ff4a26', ring: '#19b8ff' };
/** Metres the light rises, for a circle of one metre and for each metre more. */
const RISE = { base: 1.6, per: 0.55, most: 14 };

/** Soft columns of light on the ground, arrows inside them, rings in the air. Shapes and materials are shared by all. */
export class Marks {
  readonly root = new Group();
  readonly #shapes: Record<'column' | 'floor' | 'arrow' | 'ring', BufferGeometry>;
  readonly #materials = new Map<string, MeshBasicNodeMaterial>();
  readonly #marks = new Set<GlowMark>();
  /** The exposure opens at night: the same light would then be a white hole. */
  readonly #power = uniform(1);

  constructor() {
    this.root.name = 'missions / marks';
    const column = new CylinderGeometry(1, 1, 1, 48, 1, true);
    column.translate(0, 0.5, 0);
    const floor = new RingGeometry(0.02, 1, 48, 1);
    floor.rotateX(-Math.PI / 2);
    // Points to -Z like every front.
    const chevron = new Shape([[0, 0.5], [0.62, -0.12], [0.62, -0.5], [0, 0.08], [-0.62, -0.5], [-0.62, -0.12]].map(([x, y]) => ({ x, y })) as never);
    const arrow = new ExtrudeGeometry(chevron, { depth: 0.14, bevelEnabled: false });
    arrow.rotateX(-Math.PI / 2);
    this.#shapes = { column, floor, arrow, ring: new TorusGeometry(1, 0.035, 10, 64) };
  }

  add(at: Point3, look: MarkLook, radius: number): Mark {
    const mark = new GlowMark(at, radius, look, (shape, part) => {
      const mesh = new Mesh(this.#shapes[shape], this.#material(look, part));
      mesh.renderOrder = 20;
      return mesh;
    }, () => {
      this.root.remove(mark.root);
      this.#marks.delete(mark);
    });
    this.root.add(mark.root);
    this.#marks.add(mark);
    return mark;
  }

  #material(look: MarkLook, part: 'column' | 'floor' | 'solid'): MeshBasicNodeMaterial {
    const key = `${look} ${part}`, known = this.#materials.get(key);
    if (known) return known;
    const m = new MeshBasicNodeMaterial();
    m.name = `missions / ${key}`;
    m.transparent = part !== 'solid';
    m.depthWrite = part === 'solid';
    m.side = DoubleSide;
    // Two passes would change the material twice per frame, and the shader gate of `render` would never let it through.
    m.forceSinglePass = true;
    m.blending = part === 'column' ? AdditiveBlending : NormalBlending;
    const light = color(COLORS[look]).mul(this.#power);
    if (part === 'column') {
      const h = positionLocal.y, fade = float(1).sub(h).pow(2.4), wave = sin(h.mul(16).sub(time.mul(2.2))).mul(0.12).add(0.88);
      const ribs = sin(uv().x.mul(Math.PI * 24).add(time.mul(0.6))).mul(0.1).add(0.9);
      m.colorNode = vec3(light);
      m.opacityNode = fade.mul(wave).mul(ribs).mul(0.85);
    } else if (part === 'floor') {
      const r = positionLocal.xz.length(), edge = r.smoothstep(0.86, 0.95).mul(float(1).sub(r.smoothstep(0.97, 1)));
      const pulse = float(1).sub(r.sub(time.mul(0.45).fract()).abs().mul(7)).clamp(0, 1).mul(float(1).sub(r));
      const rings = look === 'target' ? sin(r.mul(Math.PI * 6)).step(0).mul(0.5) : r.pow(3).mul(0.22);
      m.colorNode = vec3(light);
      m.opacityNode = edge.mul(0.9).add(pulse.mul(0.55)).add(rings).clamp(0, 1);
    } else {
      m.colorNode = vec3(light);
    }
    this.#materials.set(key, m);
    return m;
  }

  update(elapsed: number, night: number): void {
    this.#power.value = 1.7 - night * 1.25;
    for (const m of this.#marks) m.update(elapsed);
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const g of Object.values(this.#shapes)) g.dispose();
    for (const m of this.#materials.values()) m.dispose();
  }
}

class GlowMark implements Mark {
  readonly position: Point3;
  readonly root = new Group();
  readonly remove: () => void;
  radius: number;
  turn: number | null = null;
  visible = true;
  readonly #look: MarkLook;
  readonly #arrow: Mesh | null;
  readonly #column: Mesh | null = null;
  readonly #ring: Mesh | null = null;

  constructor(at: Point3, radius: number, look: MarkLook, make: (shape: 'column' | 'floor' | 'arrow' | 'ring', part: 'column' | 'floor' | 'solid') => Mesh, remove: () => void) {
    this.position = { x: at.x, y: at.y, z: at.z };
    this.radius = radius;
    this.remove = remove;
    this.#look = look;
    if (look === 'ring') this.root.add((this.#ring = make('ring', 'solid')));
    else {
      const floor = make('floor', 'floor');
      floor.position.y = 0.12;
      this.root.add((this.#column = make('column', 'column')), floor);
    }
    this.#arrow = look === 'check' || look === 'start' ? make('arrow', 'solid') : null;
    if (this.#arrow) this.root.add(this.#arrow);
  }

  update(elapsed: number): void {
    const { x, y, z } = this.position, r = this.radius, { root } = this;
    root.visible = this.visible;
    if (!this.visible) return;
    root.position.set(x, y, z);
    root.scale.set(r, 1, r);
    if (this.#column) this.#column.scale.y = Math.min(RISE.most, RISE.base + r * RISE.per);
    if (this.#ring) {
      root.scale.y = r;
      root.rotation.y = this.turn ?? 0;
    }
    if (!this.#arrow) return;
    const start = this.#look === 'start', size = start ? 0.42 : Math.min(2.6, r * 0.34);
    this.#arrow.visible = start || this.turn !== null;
    // Undo the wide scale of the circle; the start arrow hangs upright and points down.
    this.#arrow.scale.set(size / r, size, size / r);
    this.#arrow.position.y = (start ? 1.9 : 3.4) + Math.sin(elapsed * 2.4) * 0.09;
    if (start) this.#arrow.rotation.set(-Math.PI / 2, elapsed * 1.4, 0, 'YXZ');
    else this.#arrow.rotation.set(0, this.turn ?? 0, 0);
  }
}
