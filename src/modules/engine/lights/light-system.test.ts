import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Scene, SpotLight } from 'three/webgpu';
import type { RenderService } from '@contracts';
import { LightSystem } from './light-system.ts';

function setup(maxLights: number): { system: LightSystem; camera: PerspectiveCamera; lit: () => SpotLight[] } {
  const scene = new Scene(), camera = new PerspectiveCamera(60, 1.7, 0.1, 60000);
  camera.position.set(0, 1.7, 0);
  const system = new LightSystem({ scene, camera, backend: 'webgpu', renderer: {}, quality: { maxLights } } as unknown as RenderService, undefined);
  return { system, camera, lit: () => scene.children.filter((o): o is SpotLight => o instanceof SpotLight && o.visible) };
}

function street(system: LightSystem, count: number): void {
  for (let i = 0; i < count; i++) system.add({ position: [i % 2 ? 6 : -6, 8, 20 - Math.floor(i / 2) * 17], color: '#ffbe78', intensity: 160, range: 26, when: 'night', direction: [0, -1, 0], angle: 1.25 });
}

describe('LightSystem', () => {
  it('lights the nearest lamps ahead and nothing by day', () => {
    const { system, lit } = setup(16);
    street(system, 400);
    for (let i = 0; i < 60; i++) system.update(1 / 60, 0);
    expect(system.active).toBe(0);
    for (let i = 0; i < 60; i++) system.update(1 / 60, 1);
    expect(system.active).toBe(16);
    expect(lit().every((l) => l.position.z < 27 && l.position.z > -160)).toBe(true);
  });

  it('never pops while driving down the street at 72 km/h', () => {
    const { system, camera, lit } = setup(16);
    street(system, 400);
    for (let i = 0; i < 60; i++) system.update(1 / 60, 1);
    let before = new Map(lit().map((l) => [l.position.z * 100 + l.position.x, l.intensity])), worst = 0;
    for (let i = 0; i < 900; i++) {
      camera.position.z -= 20 / 60;
      system.update(1 / 60, 1);
      const now = new Map(lit().map((l) => [l.position.z * 100 + l.position.x, l.intensity]));
      for (const key of new Set([...before.keys(), ...now.keys()])) worst = Math.max(worst, Math.abs((now.get(key) ?? 0) - (before.get(key) ?? 0)));
      expect(system.active).toBeLessThanOrEqual(22);
      before = now;
    }
    expect(worst).toBeLessThan(160 * 0.06);
  });

  it('shines at once after a teleport or a jump of the clock', () => {
    const { system, camera, lit } = setup(8);
    street(system, 400);
    system.update(1 / 60, 0);
    system.update(1 / 60, 1);
    expect(system.active).toBe(8);
    expect(Math.max(...lit().map((l) => l.intensity))).toBeGreaterThan(150);
    camera.position.z = -1500;
    system.update(1 / 60, 1);
    expect(lit()).toHaveLength(8);
    expect(lit().every((l) => Math.abs(l.position.z + 1500) < 120 && l.intensity > 0)).toBe(true);
  });

  it('forgets removed lamps and follows moved ones', () => {
    const { system, lit } = setup(8), lamp = system.add({ position: [0, 3, -5], color: '#fff', intensity: 100, range: 20, when: 'always' });
    for (let i = 0; i < 40; i++) system.update(1 / 60, 0);
    lamp.position.x = 2;
    system.update(1 / 60, 0);
    expect(lit()[0]!.position.x).toBe(2);
    lamp.remove();
    system.update(1 / 60, 0);
    expect(system.count).toBe(0);
    expect(lit()).toHaveLength(0);
  });
});
