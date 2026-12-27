import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { float } from 'three/tsl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FADE_SECONDS, fadingMaterial, Fades } from './fade.ts';

const thing = (material = new MeshStandardNodeMaterial()): { root: Group; mesh: Mesh } => {
  const root = new Group(), mesh = new Mesh(new BoxGeometry(), material);
  root.add(mesh);
  return { root, mesh };
};

describe('fades', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['performance'] }));
  afterEach(() => void vi.useRealTimers());

  it('gives a fading material the nodes of its source and an identity of its own', () => {
    const m = new MeshBasicNodeMaterial();
    m.colorNode = float(1);
    const f = fadingMaterial(m);
    expect(f).toBe(fadingMaterial(m));
    expect(f).toBeInstanceOf(MeshBasicNodeMaterial);
    expect([f.colorNode === m.colorNode, f.id === m.id, f.maskNode === null, m.maskNode]).toEqual([true, false, false, null]);
  });

  it('changes at once while nobody watches or while the shader is not written', () => {
    const fades = new Fades(), a = thing(), done = vi.fn();
    fades.run(a.root, null, done);
    fades.update();
    fades.run(a.root, null, done);
    expect(done).toHaveBeenCalledTimes(2);
  });

  it('lets the new version in while the old one goes, and leaves the plain material behind', async () => {
    const fades = new Fades(), material = new MeshStandardNodeMaterial(), a = thing(material), b = thing(material), done = vi.fn();
    fades.precompile = () => Promise.resolve();
    fades.run(a.root, null);
    fades.update();
    fades.run(a.root, null);
    await Promise.resolve();
    fades.run(b.root, a.root, done);
    expect(b.mesh.material).toBe(fadingMaterial(material));
    vi.advanceTimersByTime(FADE_SECONDS * 500);
    fades.update();
    expect(b.mesh.userData.fade.value).toBeCloseTo(0.5);
    expect(a.mesh.userData.fade.value).toBeCloseTo(-0.5);
    // Half way the new one is dropped again: it takes the other way.
    fades.run(null, b.root);
    vi.advanceTimersByTime(FADE_SECONDS * 600);
    fades.update();
    expect(done).toHaveBeenCalledOnce();
    expect(b.mesh.material).toBe(fadingMaterial(material));
    vi.advanceTimersByTime(FADE_SECONDS * 600);
    fades.update();
    expect([a.mesh.material, b.mesh.material, fades.running]).toEqual([material, material, 0]);
  });
});
