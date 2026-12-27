import { BoxGeometry, Group, InstancedMesh, Mesh, MeshStandardNodeMaterial, Scene } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Fades, signature } from '@kit/render/fade.ts';
import { Rehearsal } from './rehearsal.ts';

const box = new BoxGeometry(), material = new MeshStandardNodeMaterial();

/** Everything on the stage goes through both passes. */
const show = (r: Rehearsal): number => {
  for (const p of r.parts.values()) p.picture = p.shadow = false;
  return r.parts.size;
};

describe('rehearsal', () => {
  it('tells kinds of things apart by what changes their shaders', () => {
    const a = new Mesh(box, material), b = new Mesh(new BoxGeometry(2), material), many = new InstancedMesh(box, material, 3);
    expect(signature(a)).toBe(signature(b));
    expect(signature(many)).not.toBe(signature(a));
    b.receiveShadow = true;
    expect(signature(b)).not.toBe(signature(a));
  });

  it('shows one of every kind, hidden ones too, and leaves the scene as it was', () => {
    const scene = new Scene(), group = new Group(), r = new Rehearsal(scene);
    group.visible = false;
    group.add(new Mesh(box, material), new Mesh(box, material), new InstancedMesh(box, material, 3));
    scene.add(group);
    r.open('covered');
    expect(scene.children.length).toBe(2);
    expect(show(r)).toBe(2);
    r.close();
    expect(scene.children).toEqual([group]);
    expect(r.left).toBe(0);
  });

  it('answers when a thing from outside is ready, and does not let one wait for ever', async () => {
    const r = new Rehearsal(new Scene()), mesh = new Mesh(box, material);
    let gone = 0;
    mesh.addEventListener('dispose' as never, () => gone++);
    const ready = r.ask(mesh);
    for (let i = 0; i < 40; i++) {
      r.open('playing');
      r.close();
    }
    await ready;
    await r.ask(mesh);
    expect(r.left).toBe(0);
    expect(gone).toBe(0);
  });

  it('takes one thing at a time while somebody plays', () => {
    const scene = new Scene(), r = new Rehearsal(scene);
    for (let i = 0; i < 5; i++) scene.add(new Mesh(box, new MeshStandardNodeMaterial()));
    let most = 0, frames = 0;
    for (; frames < 200 && (frames === 0 || r.left); frames++) {
      r.open('playing');
      most = Math.max(most, show(r));
      r.close(true);
    }
    expect(most).toBe(1);
    expect(frames).toBeGreaterThan(25);
  });
});

it('writes the fading shader of a thing whose plain one is known already', async () => {
  const scene = new Scene(), rehearsal = new Rehearsal(scene), fades = new Fades(), mesh = new Mesh(box, material);
  scene.add(mesh);
  fades.precompile = (o) => rehearsal.ask(o);
  fades.run(mesh, null);
  fades.update();
  fades.run(mesh, null);
  rehearsal.open('covered');
  expect([...rehearsal.parts.keys()].map((p) => (p as Mesh).material !== material)).toContain(true);
  for (const part of rehearsal.parts.values()) part.picture = part.shadow = false;
  rehearsal.close();
  await new Promise((done) => setTimeout(done));
  fades.run(mesh, null);
  expect(mesh.material).not.toBe(material);
});
