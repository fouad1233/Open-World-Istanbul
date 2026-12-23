import type { Light, Object3D, PointLight, Scene, SpotLight } from 'three/webgpu';
import type { LightHandle, LightService, PhysicsService, Point3 } from '@contracts';
import { srgbToLinear } from '../particles/color.ts';
import type { Glow } from './recipes.ts';

/** Real lights sit in the first levels below the scene; deeper objects are models. */
const DEPTH = 3;
const SCAN_SECONDS = 2;
const SUN_DISTANCE = 120;

/** How bright it is at a point: nearby street lamps and headlights, and whether the sun gets there. Smoke at night is only visible through this. */
export class LightProbe {
  readonly #scene: Scene;
  readonly #physics: () => PhysicsService | undefined;
  readonly #lamps: Array<PointLight | SpotLight> = [];
  readonly #origin: Point3 = { x: 0, y: 0, z: 0 };
  #scanAt = 0;

  constructor(scene: Scene, physics: () => PhysicsService | undefined) {
    this.#scene = scene;
    this.#physics = physics;
  }

  update(now: number): void {
    if (now < this.#scanAt && now > this.#scanAt - SCAN_SECONDS) return;
    this.#scanAt = now + SCAN_SECONDS;
    this.#lamps.length = 0;
    this.#collect(this.#scene, 0);
  }

  #collect(o: Object3D, depth: number): void {
    for (const child of o.children) {
      const l = child as Light & { isPointLight?: boolean; isSpotLight?: boolean };
      if (l.isPointLight || l.isSpotLight) this.#lamps.push(child as PointLight | SpotLight);
      if (depth < DEPTH && child.children.length < 200) this.#collect(child, depth + 1);
    }
  }

  /** Radiance that a white body at this place gets from lamps. */
  lampsAt(p: Point3, out: Point3): void {
    out.x = out.y = out.z = 0;
    for (const l of this.#lamps) {
      if (!l.visible || l.intensity <= 0) continue;
      const m = l.matrixWorld.elements, dx = p.x - m[12]!, dy = p.y - m[13]!, dz = p.z - m[14]!, d2 = Math.max(dx * dx + dy * dy + dz * dz, 0.3);
      const range = l.distance || 40;
      if (d2 > range * range) continue;
      const edge = 1 - (d2 / (range * range)) ** 2;
      let e = (l.intensity / d2) * edge * edge * 0.25;
      if ('target' in l) {
        const t = l.target.matrixWorld.elements, tx = t[12]! - m[12]!, ty = t[13]! - m[13]!, tz = t[14]! - m[14]!;
        const cos = (dx * tx + dy * ty + dz * tz) / Math.sqrt(d2 * (tx * tx + ty * ty + tz * tz) || 1), outer = Math.cos(l.angle);
        if (cos < outer) continue;
        e *= Math.min((cos - outer) / Math.max(Math.cos(l.angle * (1 - l.penumbra)) - outer, 0.02), 1);
      }
      out.x += l.color.r * e;
      out.y += l.color.g * e;
      out.z += l.color.b * e;
    }
  }

  /** 1 in the sun, 0.12 in the shadow of a building (its smoke soon leaves the shadow). */
  sunAt(p: Point3, sun: Point3): number {
    const physics = this.#physics();
    if (!physics || sun.y < 0.02) return 1;
    const o = this.#origin;
    // Above whatever smokes: a car must not shade its own exhaust.
    o.x = p.x;
    o.y = p.y + 2.5;
    o.z = p.z;
    return physics.raycast(o, sun, SUN_DISTANCE, { layers: STATIC }) ? 0.12 : 1;
  }
}

const STATIC = ['static', 'terrain'] as const;

interface Lamp {
  handle: LightHandle;
  owner: object | undefined;
  glow: Glow | undefined;
  strength: number;
  start: number;
}

/** A handful of lights from the `lights` service, lent to explosions and fires. The youngest and strongest get them. */
export class GlowLights {
  readonly #lamps: Lamp[] = [];
  readonly #colors = new Map<string, readonly [number, number, number]>();

  constructor(service: LightService | undefined, count: number) {
    for (let i = 0; service && i < count; i++) {
      const handle = service.add({ position: [0, -1000, 0], color: '#ffffff', intensity: 0, range: 10, when: 'always' });
      handle.visible = false;
      this.#lamps.push({ handle, owner: undefined, glow: undefined, strength: 0, start: 0 });
    }
  }

  /** `owner` keeps its lamp until `release`; without one the lamp goes out by itself after `glow.seconds`. */
  light(glow: Glow, at: Point3, scale: number, now: number, owner?: object): void {
    const strength = glow.intensity * scale;
    let best: Lamp | undefined;
    for (const l of this.#lamps) {
      if (owner && l.owner === owner) best = l;
      if (best?.owner === owner && owner) break;
      if (!l.glow) best ??= l;
      else if (!best || (best.glow && l.strength < best.strength)) best = l;
    }
    if (!best || (best.glow && best.owner !== owner && best.strength > strength)) return;
    best.owner = owner;
    best.glow = glow;
    best.strength = strength;
    best.start = now;
    let c = this.#colors.get(glow.color);
    if (!c) this.#colors.set(glow.color, (c = srgbToLinear(glow.color)));
    best.handle.color.setRGB(c[0], c[1], c[2]);
    best.handle.range = glow.range * Math.sqrt(scale);
    best.handle.position.set(at.x, at.y + glow.above * scale, at.z);
    best.handle.visible = true;
  }

  release(owner: object): void {
    for (const l of this.#lamps) if (l.owner === owner) this.#off(l);
  }

  update(now: number): void {
    for (const l of this.#lamps) {
      const g = l.glow;
      if (!g) continue;
      const age = now - l.start;
      if (!l.owner && age > g.seconds) {
        this.#off(l);
        continue;
      }
      const flicker = 1 - g.flicker * (0.5 + 0.5 * Math.sin(now * 13.7 + l.start * 7) * Math.sin(now * 7.3 + 1.3) + 0.2 * Math.sin(now * 31));
      l.handle.intensity = l.strength * flicker * (l.owner ? 1 : (1 - age / g.seconds) ** 1.7);
    }
  }

  clear(): void {
    for (const l of this.#lamps) this.#off(l);
  }

  dispose(): void {
    for (const l of this.#lamps) l.handle.remove();
  }

  #off(l: Lamp): void {
    l.owner = l.glow = undefined;
    l.strength = l.handle.intensity = 0;
    l.handle.visible = false;
  }
}
