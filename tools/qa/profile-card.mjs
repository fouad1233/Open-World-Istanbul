/**
 * What one picture costs the graphics card, without a graphics card. Every pass is drawn a second time with the same things, the same depth
 * and shaders that paint how much they have calculated (`profile-wgsl.mjs`); the sum over all pixels is exact, branches and hidden surfaces included.
 * A second witness that knows nothing of this: processor time of the software card per picture, which really executes every operation.
 * Called by `profile.mjs --card`.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { wgslCounter } from './profile-wgsl.mjs';

/** Street level; the places of the table in `src/modules/engine/render/README.md`. */
export const PLACES = { taksim: 'at=41.03695,28.98515&heading=230&time=14', galata: 'at=41.02520,28.97425&heading=5&time=22', istiklal: 'at=41.03365,28.97795&heading=225&time=15' };
/** A Retina window, and a phone held sideways. The phone is counted with WebGPU too: the shaders are the same but for the soft shadow edges. */
const SCREENS = {
  medium: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 915, height: 412 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/146.0 Mobile Safari/537.36' },
};
/** First match of the names from the mesh up to the scene and of its material. */
const KINDS = [
  [/occluder/, 'depth of walls'], [/^walls|buildings \/ (walls|rail)|relief/, 'walls'], [/^terrain|ground-far/, 'ground'], [/^streets|streets \//, 'streets'], [/plants|woods|grass|vegetation|leaves/, 'plants'],
  [/people|hero|characters|animal/, 'people'], [/water|sea\b/, 'sea'], [/sky|stars|cloud/, 'sky'], [/vehicle|traffic|parked/, 'vehicles'], [/landmark|mosque/, 'landmarks'], [/shop/, 'shopfronts'], [/props/, 'street things'],
].map(([test, name]) => [test.source, name]);

/** Runs before the page's own code: remembers what the card is told, and repeats every pass while `window.__card.on`. */
function watch() {
  if (!window.GPUDevice) return;
  const card = (window.__card = { on: false, kind: '', sums: [], failed: new Map() }), codes = new WeakMap(), recipes = new WeakMap(), views = new WeakMap(), twins = new WeakMap(), depths = new Map(), papers = (card.papers = new Map()), lists = new WeakMap();
  const hook = (type, name, make) => {
    const real = type.prototype[name];
    type.prototype[name] = make(real);
  };
  const copy = (v) => (Array.isArray(v) ? v.map(copy) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v);
  hook(GPUDevice, 'createShaderModule', (real) => function (d) {
    const m = real.call(this, d);
    codes.set(m, d.code);
    return m;
  });
  hook(GPUDevice, 'createRenderPipeline', (real) => function (d) {
    const p = real.call(this, d);
    recipes.set(p, { device: this, ...copy(d) });
    return p;
  });
  hook(GPUDevice, 'createRenderPipelineAsync', (real) => function (d) {
    const kept = { device: this, ...copy(d) };
    return real.call(this, d).then((p) => (recipes.set(p, kept), p));
  });
  hook(GPUTexture, 'createView', (real) => function (d) {
    const v = real.call(this, d);
    views.set(v, { texture: this, level: d?.baseMipLevel ?? 0 });
    return v;
  });
  /** The same pipeline with a shader that paints its own cost, weighted with the constant of the drawing: one channel for each kind of thing. */
  const twin = (pipeline) => {
    if (twins.has(pipeline)) return twins.get(pipeline);
    const { device, ...d } = recipes.get(pipeline);
    let out = null;
    if (d.fragment) try {
      const { code, main } = card.counted(codes.get(d.fragment.module)), blend = { srcFactor: 'constant', dstFactor: 'one', operation: 'add' };
      out = device.createRenderPipeline({ ...d, label: 'cost', multisample: undefined, fragment: { module: device.createShaderModule({ code }), entryPoint: main, targets: Array.from({ length: 3 }, () => ({ format: 'rgba16float', blend: { color: blend, alpha: blend } })) } });
    } catch (e) {
      card.failed.set(d.label, e.message);
    }
    twins.set(pipeline, out);
    return out;
  };
  hook(GPUCommandEncoder, 'beginRenderPass', (real) => function (d) {
    const pass = real.call(this, d);
    if (card.on) lists.set(pass, { encoder: this, begin: real, d: { ...d, colorAttachments: [...d.colorAttachments].filter(Boolean).map((a) => ({ ...a })), depthStencilAttachment: d.depthStencilAttachment && { ...d.depthStencilAttachment } }, calls: [] });
    return pass;
  });
  const STATE = ['setPipeline', 'setBindGroup', 'setVertexBuffer', 'setIndexBuffer', 'setViewport', 'setScissorRect', 'setStencilReference'], DRAW = ['draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect'];
  const real = {};
  for (const name of [...STATE, ...DRAW]) hook(GPURenderPassEncoder, name, (f) => {
    real[name] = f;
    return function (...args) {
      lists.get(this)?.calls.push([name, args.map((a) => (ArrayBuffer.isView(a) ? a.slice() : a)), card.kind]);
      return f.apply(this, args);
    };
  });
  const REDUCE = `@group(0) @binding(0) var a : texture_2d<f32>; @group(0) @binding(1) var b : texture_2d<f32>; @group(0) @binding(2) var c : texture_2d<f32>;
    @group(0) @binding(3) var<storage, read_write> rows : array<vec4<f32>>;
    @compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id : vec3<u32>) {
      let size = textureDimensions(a); var x = vec4<f32>(); var y = vec4<f32>(); var z = vec4<f32>();
      for (var i = 0u; i < size.x; i++) { let p = vec2<u32>(i, id.x); x += textureLoad(a, p, 0); y += textureLoad(b, p, 0); z += textureLoad(c, p, 0); }
      rows[id.x * 3u] = x; rows[id.x * 3u + 1u] = y; rows[id.x * 3u + 2u] = z;
    }`;
  let reduce;
  hook(GPURenderPassEncoder, 'end', (end) => function () {
    end.call(this);
    const job = lists.get(this);
    if (!job || !job.calls.some(([n]) => DRAW.includes(n))) return;
    lists.delete(this);
    const { d, calls, encoder } = job, first = calls.find(([n]) => n === 'setPipeline'), { device } = recipes.get(first[1][0]);
    const seen = views.get(d.colorAttachments[0]?.view ?? d.depthStencilAttachment.view);
    // The canvas has no view that was made by hand of a texture with a name; it is as large as the canvas.
    const width = Math.max(1, seen.texture.width >> seen.level), height = Math.max(1, seen.texture.height >> seen.level);
    const kinds = [...new Set(calls.filter(([n]) => DRAW.includes(n)).map(([, , k]) => k))], usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    let depth;
    const z = d.depthStencilAttachment;
    if (z) {
      const { texture, level } = views.get(z.view), key = texture;
      if (!depths.has(key)) depths.set(key, device.createTexture({ size: [Math.max(1, texture.width >> level), Math.max(1, texture.height >> level)], format: texture.format, usage: GPUTextureUsage.RENDER_ATTACHMENT }));
      depth = { ...z, view: depths.get(key).createView(), depthReadOnly: undefined, depthLoadOp: z.depthReadOnly ? 'load' : z.depthLoadOp, depthStoreOp: 'store' };
      if (depth.depthLoadOp === 'load') delete depth.depthClearValue;
    }
    for (let from = 0; from < kinds.length; from += 4) {
      const four = kinds.slice(from, from + 4), size = `${width} ${height}`;
      // The card works one after the other, so all passes of one size can share their targets.
      if (!papers.has(size)) papers.set(size, [0, 1, 2].map(() => device.createTexture({ size: [width, height], format: 'rgba16float', usage })));
      const targets = papers.get(size);
      // A pass that goes on with an older depth may not leave it changed for the second round.
      const again = job.begin.call(encoder, { colorAttachments: targets.map((t) => ({ view: t.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] })), depthStencilAttachment: depth });
      let ready = false;
      for (const [name, args, kind] of calls) {
        if (name === 'setPipeline') {
          const p = twin(args[0]);
          if ((ready = !!p)) real.setPipeline.call(again, p);
        } else if (STATE.includes(name)) real[name].apply(again, args);
        else if (ready) {
          again.setBlendConstant([0, 1, 2, 3].map((i) => (four[i] === kind ? 1 : 0)));
          real[name].apply(again, args);
        }
      }
      end.call(again);
      reduce ??= device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: REDUCE }), entryPoint: 'main' } });
      const rows = device.createBuffer({ size: height * 48, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), out = device.createBuffer({ size: height * 48, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
      const c = encoder.beginComputePass();
      c.setPipeline(reduce);
      c.setBindGroup(0, device.createBindGroup({ layout: reduce.getBindGroupLayout(0), entries: [...targets.map((t, i) => ({ binding: i, resource: t.createView() })), { binding: 3, resource: { buffer: rows } }] }));
      c.dispatchWorkgroups(height);
      c.end();
      encoder.copyBufferToBuffer(rows, 0, out, 0, height * 48);
      card.sums.push({ width, height, screen: !!d.colorAttachments.length, kinds: four, out, rows });
    }
  });
}

/** Names of the things while they are drawn. */
function name(kinds) {
  const { renderer } = window.owi.services.get('render'), { backend } = renderer, draw = backend.draw, rules = kinds.map(([test, kind]) => [new RegExp(test), kind]), known = new WeakMap();
  backend.draw = function (item, info) {
    const { object, material, camera } = item;
    let found = known.get(object);
    if (!found) {
      const path = [];
      for (let o = object; o; o = o.parent) if (o.name) path.push(o.name);
      found = camera.isOrthographicCamera && camera.right - camera.left <= 2.5 ? `pass ${material.name || object.name || '?'}` : rules.find(([test]) => path.some((n) => test.test(n)) || test.test(material.name))?.[1] ?? 'other things';
      known.set(object, found);
    }
    window.__card.kind = camera.isOrthographicCamera && camera.right - camera.left > 2.5 ? 'shadow maps' : found;
    return draw.call(this, item, info);
  };
}

/** One picture with the counters on. Returns { kind: [pixels, operations, reads] } for every pass. */
async function count(query) {
  const { owi, __card: card } = window, wait = (ms) => new Promise((r) => setTimeout(r, ms)), frames = async (n) => {
    const end = owi.time.frame + n;
    while (owi.time.frame < end) await wait(10);
  };
  owi.run();
  const { failed } = query ? await window.__view(query) : {};
  for (let calm = 0; calm < 6; calm++, await wait(150)) if (owi.services.get('render').compiling) calm = 0;
  await frames(3);
  owi.halt();
  card.sums = [];
  card.on = true;
  owi.run();
  await frames(1);
  card.on = false;
  owi.halt();
  const passes = [];
  for (const { width, height, screen, kinds, out, rows } of card.sums) {
    await out.mapAsync(GPUMapMode.READ);
    const v = new Float32Array(out.getMappedRange()), sum = [0, 1, 2].map(() => [0, 0, 0, 0]);
    v.forEach((x, i) => (sum[Math.floor(i / 4) % 3][i % 4] += x));
    out.destroy();
    rows.destroy();
    passes.push({ size: `${width}x${height}`, screen, kinds: Object.fromEntries(kinds.map((k, i) => [k, [sum[2][i], sum[0][i], sum[1][i]].map(Math.round)])) });
  }
  for (const [size, targets] of card.papers) targets.forEach((t) => t.destroy()), card.papers.delete(size);
  return { failed, passes, lost: [...card.failed] };
}

/** Processor seconds of the process that plays the graphics card. */
function cardSeconds() {
  const parent = (id) => Number(/\) \S (\d+)/.exec(readFileSync(`/proc/${id}/stat`, 'utf8'))?.[1] ?? 0);
  for (const id of readdirSync('/proc').filter((n) => /^\d+$/.test(n))) try {
    if (!readFileSync(`/proc/${id}/cmdline`, 'utf8').includes('--type=gpu-process')) continue;
    let up = Number(id);
    while (up > 1 && up !== process.pid) up = parent(up);
    if (up !== process.pid) continue;
    const s = readFileSync(`/proc/${id}/stat`, 'utf8').replace(/^.*\) /, '').split(' ');
    return (Number(s[11]) + Number(s[12])) / 100;
  } catch { /* it ended while we looked */ }
  return NaN;
}

const still = (n) => new Promise((done) => {
  const { owi } = window, end = owi.time.frame + n;
  owi.run();
  const look = () => (owi.time.frame >= end ? (owi.halt(), owi.services.get('render').renderer.backend.device?.queue.onSubmittedWorkDone().then(done) ?? done()) : setTimeout(look, 10));
  look();
});

/** All passes of the picture together; shadow maps and the mirror cube are drawn only now and then and stay apart. */
export function summed(passes) {
  const out = {};
  for (const { screen, size, kinds } of passes) for (const [kind, v] of Object.entries(kinds)) {
    const key = kind === 'shadow maps' || !screen ? '(shadow maps)' : size === '128x128' ? '(mirror cube)' : kind;
    out[key] = v.map((x, i) => x + (out[key]?.[i] ?? 0));
  }
  return out;
}

export const total = (kinds) => Object.entries(kinds).filter(([k]) => !k.startsWith('(')).reduce((s, [, v]) => s + v[1], 0);

/** People and cars never stand in the same place twice: the operations of `was` if each of its pixels had cost what it costs now. */
export const samePixels = (kinds, was) => Object.entries(was).filter(([k]) => !k.startsWith('(')).reduce((s, [k, [pixels, ops]]) => s + (kinds[k]?.[0] > 5000 ? (kinds[k][1] / kinds[k][0]) * pixels : ops), 0);

export function table(result, old) {
  const lines = [];
  for (const [id, { kinds, seconds }] of Object.entries(result)) {
    const was = old?.[id], all = total(kinds), same = was && samePixels(kinds, was.kinds);
    lines.push(`\n${id}: ${(all / 1e9).toFixed(2)} billion operations${was ? `, before ${(total(was.kinds) / 1e9).toFixed(2)}; the same pixels as before ${(same / 1e9).toFixed(2)} (${((same / total(was.kinds) - 1) * 100).toFixed(1)} %)` : ''}; software card ${seconds?.toFixed(2)} s of processor time per picture${was?.seconds ? `, before ${was.seconds.toFixed(2)} (${((seconds / was.seconds - 1) * 100).toFixed(0)} %)` : ''}`);
    for (const [kind, [pixels, ops, reads]] of Object.entries(kinds).sort((a, b) => b[1][1] - a[1][1])) {
      const b = was?.kinds[kind], each = (n, p) => (n / Math.max(1, p)).toFixed(0);
      if (ops > all * 0.002) lines.push(`  ${kind.padEnd(34)} ${(pixels / 1e6).toFixed(2).padStart(6)} M pixels, each ${each(ops, pixels).padStart(5)} / ${(reads / Math.max(1, pixels)).toFixed(1).padStart(4)}${b ? `  before ${each(b[1], b[0])} / ${(b[2] / Math.max(1, b[0])).toFixed(1)}` : ''}  ${((ops / all) * 100).toFixed(1)} %`);
    }
  }
  return lines.join('\n');
}

export async function card({ browser, base, screens, places, json, against, query, pictures, webgl }) {
  const result = {}, old = against && JSON.parse(readFileSync(against, 'utf8'));
  for (const screen of screens) {
    const context = await browser.newContext(SCREENS[screen]), tab = await context.newPage();
    tab.on('pageerror', (e) => console.log(`uncaught: ${e.message}`));
    await tab.addInitScript(watch);
    await tab.addInitScript(`if (window.__card) window.__card.counted = (${wgslCounter})();`);
    await tab.goto(`${base}?shot=1&settle=1&quality=medium&${PLACES[places[0]]}${webgl ? '&webgl=1' : ''}${query ? `&${query}` : ''}`, { waitUntil: 'commit' });
    await tab.waitForFunction('window.__shot && (window.__shot.done || window.__shot.error)', null, { timeout: 220000, polling: 200 });
    await tab.evaluate('window.owi.halt()');
    await tab.evaluate(name, KINDS);
    for (const [i, place] of places.entries()) {
      const id = `${place} ${screen}${webgl ? ' webgl' : ''}`;
      if (webgl && i) await tab.evaluate((q) => (window.owi.run(), window.__view(q)), PLACES[place]);
      const { failed, passes, lost } = webgl ? { passes: [], lost: [] } : await tab.evaluate(count, i ? PLACES[place] : '');
      if (failed) console.log(`${id}: ${failed.join('; ')}`);
      for (const [label, why] of lost) console.log(`not counted: ${label}: ${why}`);
      await tab.evaluate(still, 2);
      const from = cardSeconds();
      await tab.evaluate(still, pictures);
      result[id] = { kinds: summed(passes), passes, seconds: (cardSeconds() - from) / pictures };
      if (json) writeFileSync(json, JSON.stringify(result));
      console.log(table({ [id]: result[id] }, old));
    }
    await context.close();
  }
  return result;
}
