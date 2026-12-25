/**
 * Somebody strokes an animal, many moments in one sheet:
 * `npm run -s shot -- page src/modules/gameplay/animals/dev/touch.html --query "kind=cat&only=long&at=3,3.4,3.8,4.2" --size 1800x1100`.
 * tour = gesture:posture:seconds,... shows another gesture in every tile.
 * kind = cat | dog; only = id of `gestures.ts`; posture = stand | sit | lie | side | back; at = seconds of the tiles; cols; seed; trust;
 * side = -1 for the left flank; slope = degrees; perch = height of a wall; view = yaw (degrees around the animal, 0 = over the shoulder of the person),
 * height, distance, lens; look = woman for somebody else.
 */
import * as THREE from 'three/webgpu';
import { buildPerson, createPerson, loadPersonAssets } from '@kit/person/index.ts';
import { ClipLibrary, makeRig, ROOT } from '@kit/person/motion/index.ts';
import type { CharacterLook } from '@contracts';
import type { Posture } from '@kit/animal/live/feel.ts';
import { Picture } from '../life/picture.ts';
import { Rehearsal } from './rehearsal.ts';
import { query as q, shot, stage } from './stage.ts';

const LOOKS: Record<string, CharacterLook> = {
  man: { sex: 'male', age: 'young', height: 1.78, build: 0.35, skin: '#c99a76', hair: { style: 'short', color: '#231a15' }, beard: 'stubble', top: { style: 'jacket', color: '#2e4a3f', accent: '#e9e4d8' }, bottom: { style: 'jeans', color: '#2f3b4f' }, shoes: { color: '#ece8df' } },
  woman: { sex: 'female', age: 'adult', height: 1.64, build: 0.3, skin: '#d9ab8a', hair: { style: 'long', color: '#3a2318' }, top: { style: 'sweater', color: '#9c4a3c' }, bottom: { style: 'jeans', color: '#33435c' }, shoes: { color: '#3a2d26' } },
};
const number = (name: string, or: number): number => Number(q.get(name) ?? or);

async function main(): Promise<void> {
  const [s] = await Promise.all([stage(8, 3), loadPersonAssets()]), { scene, renderer } = s, kind = (q.get('kind') ?? 'cat') as 'cat' | 'dog';
  const look = LOOKS[q.get('look') ?? 'man']!, shape = buildPerson(look, 0), person = createPerson(look, shape), rig = makeRig(shape.joints), slope = Math.tan((number('slope', 0) * Math.PI) / 180);
  const ground = (_x: number, z: number): number => -z * slope, side = number('side', 1), perch = q.has('perch') ? number('perch', 0.9) : undefined;
  const library = new ClipLibrary(rig), meet = (only: string | null, posture: string | null): Rehearsal => new Rehearsal(rig, library, {
    kind, seed: number('seed', 3), trust: number('trust', 0.7), ground, size: look.height / shape.height, only: only ?? undefined, posture: (posture ?? undefined) as Posture | undefined,
    from: { x: side * 1.2, z: 0.3 }, clip: (q.get('clip') ?? 'stand') as 'stand', perch, yaw: number('yaw', 0),
  });
  let r = meet(q.get('only'), q.get('posture'));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2 + Math.atan(slope)), new THREE.MeshStandardNodeMaterial({ color: '#9a938a', roughness: 0.95 }));
  floor.receiveShadow = true;
  scene.add(floor, person.mesh);
  if (perch !== undefined) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, perch, 2.4), new THREE.MeshStandardNodeMaterial({ color: '#b7ab98', roughness: 0.9 }));
    wall.position.y = perch / 2;
    wall.castShadow = wall.receiveShadow = true;
    scene.add(wall);
  }
  const picture = new Picture(scene, s.herds, s.live), camera = new THREE.PerspectiveCamera(number('lens', 34), 1, 0.05, 60);
  const [turn = 70, height = 0.6, distance = 1.75] = (q.get('view') ?? '').split(',').filter(Boolean).map(Number);
  const draw = (x: number, y: number, w: number, h: number): void => {
    const p = r.session.person, c = r.creature.position, out = new Float64Array(6), a = p.yaw + Math.PI + (turn * Math.PI) / 180;
    person.bones.forEach((b, i) => b.quaternion.fromArray(r.animator.pose, i * 4));
    person.bones[0]!.position.set(shape.joints[0]! + r.animator.pose[ROOT]!, shape.joints[1]! + r.animator.pose[ROOT + 1]!, shape.joints[2]! + r.animator.pose[ROOT + 2]!);
    person.mesh.position.set(p.x, p.y, p.z);
    person.mesh.rotation.y = p.yaw;
    // The renderer asks a skeleton once per animation frame; the tiles are all drawn in one.
    person.mesh.updateMatrixWorld(true);
    person.mesh.skeleton.update();
    (renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update();
    r.session.live.surface(9, 0, out);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const target = new THREE.Vector3((out[0]! * 1.5 + p.x * 0.5) / 2, out[1]! + number('up', 0.08), (out[2]! * 1.5 + p.z * 0.5) / 2);
    camera.position.set(target.x - Math.sin(a) * distance, c.y + height, target.z - Math.cos(a) * distance);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    r.creature.live = r.session.live;
    picture.draw([r.creature], camera);
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.render(scene, camera);
  };
  if (q.has('shot')) {
    const tour = q.get('tour')?.split(',').map((x) => x.split(':')), at = tour?.map((x) => Number(x[2])) ?? (q.get('at') ?? '1,1.8,3,3.4,3.8,4.2').split(',').map(Number), cols = number('cols', Math.min(3, at.length)), rows = Math.ceil(at.length / cols), w = innerWidth / cols, h = innerHeight / rows, seen: string[] = [];
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    renderer.clear();
    let t = 0;
    for (const [i, until] of at.entries()) {
      if (tour) {
        r = meet(tour[i]![0]!, tour[i]![1]!);
        t = 0;
      }
      for (; t < until; t += 1 / 60) {
        r.session.goOn();
        r.step(1 / 60);
      }
      const { session: v } = r;
      seen.push(`${until}: ${v.phase} ${v.gesture?.id ?? '-'} ${v.posture} s=${v.at.s.toFixed(1)} ${v.touching ? 'on' : 'off'} miss ${(v.stroker.miss * 100).toFixed(1)}`);
      // No await in this loop, or the canvas forgets the tiles.
      draw((i % cols) * w, Math.floor(i / cols) * h, w - 3, h - 3);
    }
    await s.settled();
    shot.done = { seen };
  } else {
    let last = 0;
    renderer.setAnimationLoop((ms: number) => {
      r.step(Math.min(0.05, (ms - last) / 1000));
      last = ms;
      draw(0, 0, innerWidth, innerHeight);
    });
  }
}

main().catch((e: unknown) => (shot.error = e instanceof Error ? (e.stack ?? e.message) : String(e)));
