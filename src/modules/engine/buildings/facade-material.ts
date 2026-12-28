/**
 * The wall shader. Every instance is one piece of wall; the pixel finds its storey and bay, looks up which window or door
 * stands there and draws it with real depth: the glass lies behind the wall face, a room with curtains lies behind the glass.
 */
import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import {
  attribute, cameraPosition, dFdx, dFdy, float, floor, Fn, fract, fwidth, If, int, ivec2, length, max, min, mix, positionPrevious, positionWorld, property, select, smoothstep, step, texture, textureLoad, transformNormalToView, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { HEIGHT_MIN, HEIGHT_SPAN, STYLES, TABLE_WIDTH } from '@kit/facade/index.ts';
import { globals, sampleSurface, textureLayer, when } from '@kit/render/index.ts';
import { hash2 } from '@kit/render/noise.ts';
import { CURTAIN, roomBehind } from './facade-room.ts';
import { PANE, streetShade } from './distance.ts';
import type { FacadeTextures } from './facade-textures.ts';
import { facadeUniforms as live } from './facade-uniforms.ts';
import { WALL_FLAG } from './shell/wall-rows.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type I = Node<'int'>;

const flat = <T extends Node>(n: T): T => varying(n).setInterpolation('flat', 'first') as unknown as T;
/** Sharp edge that stays one pixel wide. */
const edge = (at: F, x: F, w: F): F => smoothstep(at.sub(w), at.add(w), x) as F;

/** Linear colour from 0xRRGGBB in a float. */
function rgb(packed: F): V3 {
  const r = packed.div(65536).floor(), g = packed.div(256).floor().sub(r.mul(256)), b = packed.sub(packed.div(256).floor().mul(256));
  return vec3(r, g, b).div(255).pow(2.2) as V3;
}

export function facadeMaterial(tex: FacadeTextures): MeshPhysicalNodeMaterial {
  const m = new MeshPhysicalNodeMaterial();
  const w = [0, 1, 2, 3, 4, 5].map((i) => attribute<'vec4'>(`w${i}`, 'vec4')) as V4[], corner = attribute<'vec3'>('position', 'vec3');
  const along = w[0].zw.sub(w[0].xy) as V2, len = length(along) as F, foot = mix(w[0].xy, w[0].zw, corner.x) as V2, at = vec3(foot.x, mix(w[1].x, w[1].y, corner.y), foot.y) as V3;
  m.positionNode = Fn(() => {
    positionPrevious.assign(at);
    return at;
  })() as V3;

  const uv = varying(vec2(w[1].w.add(corner.x.mul(len)), at.y.sub(w[1].z))) as V2, u = uv.x as F, v = uv.y as F;
  const grid = flat(w[2]), look = flat(w[3]), ground = flat(w[4]), dir = flat(along.div(len)) as V2;
  const bayW = grid.x as F, floorH = grid.y as F, groundH = grid.z as F, floors = grid.w as F, seed = look.w as F;
  const code = look.z.add(0.5).toInt() as I, style = code.bitAnd(15) as I, surface = code.shiftRight(4).bitAnd(63) as I, flags = code.shiftRight(10) as I;
  const flag = (bit: number): F => select(flags.bitAnd(bit).equal(0), float(0), float(1)) as F;
  // Colours are unpacked at the corners: three powers for every pixel are dear. The fourth number is the wear.
  const plainWear = flat(vec4(rgb(w[5].x as F), w[5].w) as V4), plain = plainWear.rgb as V3, edging = flat(rgb(w[5].y as F)), wood = flat(rgb(w[5].z as F));
  const tangent = vec3(dir.x, 0, dir.y) as V3, normal = vec3(dir.y.negate(), 0, dir.x) as V3;

  // Which storey, which bay.
  const inGround = v.greaterThanEqual(0).and(v.lessThan(groundH)), row = select(inGround, float(0), select(v.lessThan(0), floor(v.div(floorH)), floor(v.sub(groundH).div(floorH)).add(1))) as F;
  const base = select(inGround, float(0), select(v.lessThan(0), row.mul(floorH), groundH.add(row.sub(1).mul(floorH)))) as F, rowH = select(inGround, groundH, floorH) as F;
  const col = floor(u.div(bayW)).max(0) as F, cx = u.sub(col.add(0.5).mul(bayW)) as F, cy = v.sub(base) as F;
  const earth = (k: F): F => mix(ground.x, ground.y, k.div(ground.z).clamp(0, 1)) as F;
  const highest = max(earth(col.mul(bayW) as F), earth(col.add(1).mul(bayW) as F)) as F;
  // No window below the ground, above the last storey or where the hill covers it.
  const open = row.lessThan(floors).and(highest.sub(base).lessThan(select(inGround, float(0.92), float(0.7))));
  const bits = select(inGround, look.y, look.x).add(0.5).toInt() as I, shift = col.toInt().bitAnd(7).mul(3) as I;
  const kind = select(open, bits.shiftRight(shift).bitAnd(7).add(select(inGround, int(8), int(0))), int(0)) as I;
  const a = textureLoad(tex.table, ivec2(kind, style)) as unknown as V4, b = textureLoad(tex.table, ivec2(kind.add(16), style)) as unknown as V4;

  // From the eye into the wall, in metres along and up per metre of depth.
  const eye = positionWorld.sub(cameraPosition) as V3, away = length(eye) as F, facing = eye.dot(normal).negate() as F;
  const ray = vec2(eye.dot(tangent), eye.y).div(max(facing, away.mul(0.13))) as V2;
  const layer = select(away.lessThan(live.relief), a.x, a.y).add(0.5).toInt() as I, size = a.zw as V2, depth = b.x.mul(smoothstep(150, 70, away)) as F;
  const spot = vec2(cx.div(size.x).add(0.5), cy.div(size.y)) as V2, slopeX = vec2(dFdx(u), dFdx(v)) as V2, slopeY = vec2(dFdy(u), dFdy(v)) as V2, gx = slopeX.div(size) as V2, gy = slopeY.div(size) as V2;
  const read = (t: FacadeTextures['paint'], p: V2): V4 => texture(t, p.clamp(0.003, 0.997)).depth(layer).grad(gx, gy) as unknown as V4;
  const relief0 = read(tex.relief, spot), height0 = relief0.w.mul(HEIGHT_SPAN).add(HEIGHT_MIN) as F, hollow = smoothstep(-0.02, -0.05, height0) as F;
  const behind = spot.add(ray.mul(depth).div(size)) as V2;
  // Only an opening has something behind its face, and from afar both lie in one line.
  const deep = hollow.greaterThan(0).and(depth.greaterThan(0));
  const paint0 = read(tex.paint, spot), paint1 = when(deep, () => read(tex.paint, behind), paint0), relief1 = when(deep, () => read(tex.relief, behind), relief0), height1 = relief1.w.mul(HEIGHT_SPAN).add(HEIGHT_MIN) as F;
  // Looking sideways into the opening one sees its cheek instead of the glass.
  const cheek = hollow.mul(smoothstep(-0.055, -0.02, height1)) as F;
  const what = mix(paint0, paint1, hollow) as V4, shape = mix(relief0, relief1, hollow) as V4;

  const px = fwidth(v).max(0.004) as F, pu = fwidth(u).max(0.004) as F, solid = row.greaterThanEqual(-0.5).and(row.lessThan(floors));
  // String courses between the storeys, corner stones, the concrete frame of raw brick walls.
  const band = flag(WALL_FLAG.bands).mul(edge(rowH.sub(0.2) as F, cy, px)).mul(select(solid, float(1), float(0))) as F;
  const rim = min(u, ground.z.sub(u)) as F, block = floor(v.div(0.46)), stone = flag(WALL_FLAG.quoins).mul(edge(rim, mix(float(0.3), float(0.48), block.mul(0.5).fract().mul(2)) as F, pu)).mul(step(0, v)) as F;
  const joint = stone.mul(edge(float(0.94), fract(v.div(0.46)) as F, px.mul(2.2) as F)) as F;
  const frame = flag(WALL_FLAG.frame).mul(max(edge(bayW.mul(0.5).sub(0.16) as F, cx.abs() as F, pu), edge(rowH.sub(0.3) as F, cy, px))) as F;
  const free = max(band, max(stone, frame)).oneMinus() as F;
  const joinery = what.y.mul(free) as F, glass = what.z.mul(free).mul(cheek.oneMinus()) as F, trim = max(what.x.mul(free), free.oneMinus()).mul(glass.oneMinus()) as F;
  const wall = trim.add(joinery).add(glass).oneMinus().clamp(0, 1) as F;

  // Plaster, brick, boards.
  const worn = select(surface.equal(textureLayer('plaster-worn')), float(0.45), select(surface.equal(textureLayer('ashlar-rough')), float(0.6), float(1))) as F;
  const facts = textureLoad(tex.table, ivec2(surface.bitAnd(TABLE_WIDTH - 1), surface.shiftRight(5).add(STYLES.length))) as unknown as V4;
  const skin = sampleSurface(surface, vec2(u.add(seed.mul(61)), v).div(facts.x) as V2);
  // Glass and wood stay clean.
  const dull = wall.add(trim).greaterThan(0.004), streak = vec2(0.37, 0.035);
  const noise = sampleSurface(int(textureLayer('plaster-worn')), vec2(u.mul(0.37).add(seed.mul(17)), v.mul(0.035)) as V2, [slopeX.mul(streak) as V2, slopeY.mul(streak) as V2], dull);
  const blot = sampleSurface(int(textureLayer('concrete')), vec2(u.add(seed.mul(29)), v).div(9.3) as V2, [slopeX.div(9.3) as V2, slopeY.div(9.3) as V2], dull);
  const above = v.sub(earth(u)) as F, wear = plainWear.w as F, top = ground.w.sub(v) as F;
  // Rain runs down from the sill and from the edge of the roof; the street splashes the foot of the wall.
  const run = smoothstep(0.42, 0.62, noise.height).mul(max(smoothstep(3.2, 0, top), smoothstep(1, 0.7, cx.abs()).mul(smoothstep(0.15, 0.85, cy)).mul(smoothstep(1.05, 0.85, cy)).mul(0.8)).mul(0.75).add(0.25)).mul(wear).mul(0.5) as F;
  const splash = smoothstep(0.9, 0.05, above).mul(0.32).mul(blot.height.mul(0.9).add(0.35)) as F;
  const patch = smoothstep(0.5, 0.75, blot.height).mul(wear).mul(0.16) as F;
  const socle = smoothstep(0.42, 0.4, above).mul(flag(WALL_FLAG.party).oneMinus()) as F, clad = flag(WALL_FLAG.clad).mul(edge(v, groundH.sub(0.05) as F, px)) as F;
  const tint = mix(mix(plain, edging.mul(0.74), clad), vec3(0.3, 0.29, 0.27), socle.mul(0.75)) as V3;
  const tower = select(style.equal(STYLES.indexOf('glass-tower')), float(1), float(0)) as F;
  // Under the eaves and under an overhang the sky does not reach.
  const shelter = smoothstep(0, 0.9, top).mul(0.3).add(0.7).max(flag(WALL_FLAG.parapet)) as F, porch = mix(float(1), smoothstep(groundH.add(0.4), groundH.sub(2.4), v).mul(0.5).add(0.5), flag(WALL_FLAG.sheltered)) as F;
  const underBand = smoothstep(0.22, 0.0, rowH.sub(0.2).sub(cy).abs()).mul(flag(WALL_FLAG.bands)).mul(band.oneMinus()).mul(0.3).oneMinus() as F;

  const dirt = when(dull, () => run.add(splash).add(patch).clamp(0, 0.75) as F, float(0) as F);
  const grain = mix(vec3(1), skin.color, worn) as V3;
  const mass = tint.mul(grain).mul(wall).add(edging.mul(mix(vec3(1), grain, 0.5)).mul(trim)).mul(dirt.oneMinus()).mul(joint.mul(0.45).oneMinus()).add(wood.mul(joinery)) as V3;
  const light = what.w.mul(1.25).mul(mix(float(1), float(0.62), cheek)).mul(underBand) as F;

  const pane = hash2(vec2(col.add(seed.mul(83).floor()), row.add(seed.mul(311).floor()))) as F;
  // A room smaller than a pixel would flicker from frame to frame: show the average of all.
  const tiny = smoothstep(0.35, 0.9, max(pu.div(bayW), px.div(rowH))) as F;
  const lamps = property('vec3', 'RoomLight') as unknown as V3 & { assign(v: V3): void };
  const inside = Fn(() => {
    const through = vec2(cx, cy).add(ray.mul(depth)).toConst() as unknown as V2, blur = fwidth(through.x.add(ray.x.mul(CURTAIN))).toConst() as unknown as F, color = vec3(...PANE).toVar();
    lamps.assign(vec3(0) as V3);
    // Shops have their lamps on by day.
    If(glass.greaterThan(0.004).and(tiny.lessThan(1).or(globals.night.greaterThan(0)).or(b.y.sub(2).abs().lessThan(0.5))), () => {
      const room = roomBehind({ at: through, ray, blur, width: bayW, height: rowH, life: b.y as F, pane, seed, cell: vec2(col, row) as V2, away });
      color.assign(mix(room.color, color, tiny));
      lamps.assign(room.light);
    });
    return mix(color, plain.mul(1.6), tower.mul(0.75)).mul(glass);
  })() as unknown as V3;

  const wet = globals.wetness.mul(0.5) as F;
  m.colorNode = mass.mul(light).mul(mix(float(1), float(0.72), wet.mul(wall.add(trim)))).add(inside).mul(mix(float(1), streetShade(above), smoothstep(120, 420, away))) as V3;
  // three.js asks for the colour first, so the lamps are known by now.
  m.emissiveNode = lamps.mul(glass) as V3;
  m.roughnessNode = mix(mix(facts.y.mul(skin.roughness), float(0.5), joinery), mix(float(0.07), float(0.16), tower), glass).mul(mix(float(1), float(0.7), wet)).clamp(0.04, 1) as F;
  m.metalnessNode = glass.mul(tower).mul(0.25).add(facts.z.mul(wall).mul(0.6)) as F;
  m.iorNode = mix(float(1.5), float(1.85), glass) as F;
  m.aoNode = shape.z.mul(mix(float(1), skin.ao, wall)).mul(shelter).mul(porch) as F;
  // Panes never lie quite in one plane: each mirrors another piece of sky.
  const lean = vec2(pane.sub(0.5), pane.mul(7.7).fract().sub(0.5)).mul(0.035).mul(glass).mul(tiny.oneMinus()) as V2;
  const close = smoothstep(260, 60, away) as F, bump = shape.xy.mul(2).sub(1).mul(close.mul(0.8).add(0.2)).mul(glass.oneMinus()).add(skin.normal.xy.mul(facts.w.mul(wall).mul(close).mul(worn).mul(0.6))).add(lean) as V2;
  m.normalNode = transformNormalToView(tangent.mul(bump.x).add(vec3(0, bump.y, 0)).add(normal).normalize()) as V3;
  m.name = 'buildings / walls';
  return m;
}

