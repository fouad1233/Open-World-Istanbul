import * as THREE from 'three/webgpu';
import { mix, positionWorldDirection, smoothstep, vec3 } from 'three/tsl';

/** Light of an open sky for the viewer: bright horizon, blue zenith, hazy patch around the sun, grey ground. */
export function skyEnvironment(renderer: THREE.WebGPURenderer, night: boolean): THREE.Texture {
  const scene = new THREE.Scene();
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  const d = positionWorldDirection;
  const up = d.y;
  const sun = new THREE.Vector3(0.65, 1.1, -0.8).normalize();
  const day = mix(vec3(0.62, 0.72, 0.82), vec3(0.16, 0.32, 0.62), smoothstep(0, 0.7, up)).add(vec3(1.6, 1.35, 1).mul(smoothstep(0.9, 1, d.dot(vec3(sun.x, sun.y, sun.z)))));
  const dark = mix(vec3(0.035, 0.03, 0.03), vec3(0.008, 0.012, 0.03), smoothstep(0, 0.5, up));
  const sky = night ? dark : day;
  const ground = night ? vec3(0.012, 0.011, 0.012) : vec3(0.2, 0.19, 0.18);
  m.colorNode = mix(ground, sky, smoothstep(-0.02, 0.03, up));
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), m));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.01);
  pmrem.dispose();
  return target.texture;
}
