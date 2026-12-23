import * as THREE from 'three/webgpu';
import { gunzip } from '@core/columns/columns.ts';
import { classMaterial, surfaceArrays, globals } from '@kit/render/index.ts';
import { decodeTile, GROUND, gridIndices, HEIGHT_ROW, sampleHeight } from '@kit/world/index.ts';
import { buildStreets } from '../build/build.ts';
import { groundMaterial } from '../ground-material.ts';
import { marksMaterial } from '../marks-material.ts';
import { screensMaterial } from '../screens-material.ts';
import { geometry } from '../index.ts';

// ?views=tile:x,z,heading,height,pitch;...  heading clockwise from north
const q = new URLSearchParams(location.search), w = Number(q.get('w') ?? 640), h = Number(q.get('h') ?? 400), cols = Number(q.get('cols') ?? 2);
const views = q.get('views')!.split(';').map((v) => { const [tile, rest] = v.split(':'); return { tile, n: rest.split(',').map(Number) }; });
const sheet = document.getElementById('sheet') as HTMLCanvasElement; sheet.width = w * cols; sheet.height = h * Math.ceil(views.length / cols);
const ctx = sheet.getContext('2d')!;
(async () => {
  const renderer = new THREE.WebGPURenderer({ antialias: true, reversedDepthBuffer: true } as never); renderer.setSize(w, h); await renderer.init();
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true;
  const mats = { ground: groundMaterial(), marks: marksMaterial(), screens: screensMaterial(), solid: classMaterial('solid') } as Record<string, THREE.Material>;
  if (q.has('wet')) globals.wetness.value = Number(q.get('wet'));
  const scenes = new Map<string, { scene: THREE.Scene; tile: any; sun: THREE.DirectionalLight }>();
  for (const { tile: k } of views) {
    if (scenes.has(k)) continue;
    const tile = decodeTile(await gunzip(await (await fetch(`./tiles/${k}.owt`)).arrayBuffer()), []), out = buildStreets(tile, []);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#a9c3dc'); scene.fog = new THREE.Fog('#b6c6d4', 150, 900);
    const g = new THREE.BufferGeometry(), n = 129, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
    for (let j = 0, i3 = 0; j < n; j++) for (let i = 0; i < n; i++, i3++) { pos.set([i * 4, tile.heights[(j + 1) * HEIGHT_ROW + i + 1], j * 4], i3 * 3); uv.set([i / 128, j / 128], i3 * 2); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(gridIndices(128), 1)); g.computeVertexNormals();
    const px = new Uint8Array(512 * 512 * 4), c = new THREE.Color(); tile.ground.forEach((v: number, i: number) => { const s = GROUND[v].color; px.set([parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255], i * 4); });
    const t = new THREE.DataTexture(px, 512, 512); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    const ground = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: t, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
    for (const [name, m, order] of [['ground', out.ground, 0], ['solid', out.solid, 0], ['marks', out.marks, -2], ['screens', out.screens, -1]] as const) { if (!m || q.get('hide')?.includes(name)) continue; const o = new THREE.Mesh(geometry(m), mats[name]); o.castShadow = name === 'solid' || name === 'ground'; o.receiveShadow = true; o.renderOrder = order; scene.add(o); }
    const sun = new THREE.DirectionalLight('#fff1dc', 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 }); sun.shadow.normalBias = 0.04; scene.add(sun, sun.target, new THREE.HemisphereLight('#bcd4f2', '#8d8577', 1.5));
    scenes.set(k, { scene, tile, sun });
  }
  await surfaceArrays().ready;
  const cam = new THREE.PerspectiveCamera(65, w / h, 0.1, 3000);
  for (let i = 0; i < views.length; i++) {
    const { tile: k, n: [x, z, heading, up, pitch = 0, abs = 0] } = views[i], { scene, tile, sun } = scenes.get(k)!;
    cam.position.set(x, abs ? abs : sampleHeight(tile.heights, x, z) + up, z); cam.rotation.set((pitch * Math.PI) / 180, (-heading * Math.PI) / 180, 0, 'YXZ'); cam.updateMatrixWorld();
    const f = new THREE.Vector3(0, 0, -Math.min(45, 12 + up)).applyMatrix4(cam.matrixWorld); sun.target.position.set(f.x, sampleHeight(tile.heights, f.x, f.z), f.z); sun.position.copy(sun.target.position).add(new THREE.Vector3(90, 130, 70)); sun.target.updateMatrixWorld();
    for (let r = 0; r < 2; r++) await renderer.renderAsync(scene, cam);
    ctx.drawImage(renderer.domElement, (i % cols) * w, Math.floor(i / cols) * h, w, h); ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.fillText(`${k}:${x},${z},${heading},${up}`, (i % cols) * w + 6, Math.floor(i / cols) * h + 14);
  }
  (window as any).__shot = { done: true };
})().catch((e) => { console.error(e); (window as any).__shot = { error: String(e?.stack ?? e) }; });
