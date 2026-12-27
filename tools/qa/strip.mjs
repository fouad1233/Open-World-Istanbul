/**
 * Takes one technique out of the running picture, for comparison pictures only (`strip=` of a tour, see shot.mjs).
 * This file runs in the page: the dev server serves it with the same three.js as the game. No line of the game changes.
 *
 *   const s = await strip(['normal', 'ao']);   // returns { restore(), touched: { normal: 212, ao: 340 } }
 */
import { normalViewGeometry, uniform } from 'three/tsl';
import { Color } from 'three/webgpu';

export const TECHNIQUES = ['noise', 'normal', 'roughness', 'ao', 'sky', 'sss', 'shadows'];

/** Materials whose normal node carries fine relief on top of the shape. Elsewhere the node IS the shape (terrain, far city, trunks). */
const RELIEF = /facade|front|glass|car|paint|person|hero|rail/i;

export async function strip(names) {
  const unknown = names.filter((n) => !TECHNIQUES.includes(n));
  if (unknown.length) throw new Error(`strip=${unknown}: only ${TECHNIQUES}`);
  const { context } = window.owi, render = context.services.get('render'), { scene, renderer } = render;
  const undo = [], touched = {}, changed = new Set();
  const set = (object, key, value) => {
    const had = Object.hasOwn(object, key), old = object[key];
    object[key] = value;
    undo.push(() => (had ? (object[key] = old) : delete object[key]));
  };
  const count = (name, n = 1) => (touched[name] = (touched[name] ?? 0) + n);
  const materials = new Set();
  scene.traverse((o) => [o.material ?? []].flat().forEach((m) => materials.add(m)));
  // A new key, or the renderer takes the shader it has already built.
  const dirty = (m) => {
    if (changed.has(m)) return;
    changed.add(m);
    const key = m.customProgramCacheKey;
    set(m, 'customProgramCacheKey', () => `${key.call(m)}|strip:${names}`);
  };
  const toggle = (label) => {
    const item = context.debug.items.find((i) => i.set && i.label === label);
    if (!item) return;
    const old = item.get();
    item.set(false);
    undo.push(() => item.set(old));
  };

  for (const m of materials) {
    const water = m.constructor.name === 'WaterMaterial';
    if (names.includes('normal') && !water) {
      const relief = m.normalNode && (m.normalNode.constructor.name === 'NormalMapNode' || m.leaf || RELIEF.test(m.name || m.constructor.name));
      if (relief) set(m, 'normalNode', m.leaf ? normalViewGeometry : null), dirty(m), count('normal');
      if (m.normalMap) set(m, 'normalMap', null), dirty(m), count('normal');
    }
    if (names.includes('roughness') && !water && 'roughness' in m) {
      set(m, 'roughnessNode', null);
      set(m, 'roughnessMap', null);
      set(m, 'roughness', 0.75);
      dirty(m), count('roughness');
    }
    if (names.includes('ao') && (m.aoNode || m.aoMap)) {
      set(m, 'aoNode', null);
      set(m, 'aoMap', null);
      dirty(m), count('ao');
    }
  }
  if (names.includes('ao')) toggle('ambient occlusion');
  if (names.includes('shadows')) toggle('soft shadows'), count('shadows');

  if (names.includes('sss')) {
    // The light models are not exported; their classes are reached through the materials that make them.
    const plain = [...materials].find((m) => m.isMeshStandardNodeMaterial);
    const base = plain && findBase(plain);
    const done = new Set();
    for (const m of materials) {
      if (!m.setupLightingModel || !base) continue;
      let model;
      try {
        model = m.setupLightingModel();
      } catch {
        continue;
      }
      let proto = model && Object.getPrototypeOf(model);
      for (; proto && proto !== base; proto = Object.getPrototypeOf(proto)) {
        const kind = proto.constructor.name;
        if (!['LeafLight', 'SkinLighting', 'StrandLighting'].includes(kind)) continue;
        dirty(m), count('sss');
        if (done.has(proto)) continue;
        done.add(proto);
        if (kind !== 'StrandLighting') {
          set(proto, 'direct', function (light, builder) {
            base.direct.call(this, light.real ?? light, builder);
          });
        } else {
          // Its own method adds the light through thin ears to the matt part and the shine of hair to the glossy part: only the first goes.
          const own = proto.direct;
          set(proto, 'direct', function (light, builder) {
            own.call(this, { ...light, real: light, reflectedLight: { directDiffuse: { addAssign() {} }, directSpecular: light.reflectedLight.directSpecular } }, builder);
          });
        }
      }
    }
  }

  if (names.includes('sky') && scene.environmentNode?.coefficients) {
    const env = scene.environmentNode, c = env.coefficients.array;
    // Mean over all directions of the nine colours: the constant and a third of the term in z squared.
    const mean = uniform(new Color(...[0, 1, 2].map((i) => c[i].w + c[3 + i].w / 3)));
    set(env, 'setup', () => mean);
    materials.forEach(dirty);
    count('sky', materials.size);
  }

  if (names.includes('noise')) {
    const found = new Set();
    for (const state of renderer._nodes.nodeBuilderCache.values()) for (const group of state.bindings) for (const b of group.bindings) if (b.texture?.isTexture) found.add(b.texture);
    const streets = await import('/src/modules/engine/streets/noise.ts');
    found.add(streets.cloud(uniform(0), 1).value);
    for (const t of found) {
      const data = t.image?.data;
      if (!data || !isNoise(t)) continue;
      const old = data.slice(), channels = 4, sum = [0, 0, 0, 0];
      for (let i = 0; i < data.length; i++) sum[i % channels] += old[i];
      for (let i = 0; i < data.length; i++) data[i] = sum[i % channels] / (data.length / channels);
      t.needsUpdate = true;
      undo.push(() => (data.set(old), (t.needsUpdate = true)));
      count('noise');
    }
  }

  const redraw = () => changed.forEach((m) => (m.needsUpdate = true));
  redraw();
  return {
    touched,
    restore() {
      undo.reverse().forEach((u) => u());
      redraw();
    },
  };
}

/** The noise of the ground (terrain, streets), the ripples of the water and the volume of the clouds, all four bytes a texel. */
function isNoise(t) {
  if (t.name === 'terrain-noise') return true;
  if (!(t.image.data instanceof Uint8Array) || t.image.data.length < 1024) return false;
  if (t.isData3DTexture) return true;
  const square = t.image.width === t.image.height && !t.isDataArrayTexture && t.wrapS === 1000 && t.generateMipmaps;
  return square && (t.anisotropy === 4 || t.image.width === 128);
}

/** The prototype of three's physical light model, from any standard material. */
function findBase(m) {
  let proto = Object.getPrototypeOf(Object.getPrototypeOf(m));
  while (proto && !Object.hasOwn(proto, 'setupLightingModel')) proto = Object.getPrototypeOf(proto);
  let model = Object.getPrototypeOf(proto?.setupLightingModel.call(m) ?? {});
  while (model && model.constructor.name !== 'PhysicalLightingModel') model = Object.getPrototypeOf(model);
  return model;
}
