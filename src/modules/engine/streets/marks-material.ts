import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, fwidth, int, max, min, mix, modelWorldMatrix, normalMap, positionGeometry, positionLocal, select, smoothstep, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { globals, sampleSurface, textureLayer, weather } from '@kit/render/index.ts';
import { MARK, type Mark } from './build/mark-kinds.ts';
import { cloud, wear } from './noise.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Metres from a lane line to the middle of the lane on its right and from there to the tyres. The band painted beside a line ends at 2.25 m, so both are a little small. */
const LANE = 1.33, TYRE = 0.57, TRACK = 0.36;

/** What one kind of mark looks like at a pixel. */
interface Coat { color: V3; alpha: F; roughness: F; metalness: F }

/** Share of a pixel that a band of half width `h` around 0 covers; `f` = width of the pixel in the same units. */
const band = (x: F, h: F | number, f: F): F => x.add(h).div(f).add(0.5).clamp().sub(x.sub(h).div(f).add(0.5).clamp()) as F;
/** Distance to the nearest multiple of `p`. */
const wave = (x: F, p: F | number): F => x.div(p).add(0.5).fract().sub(0.5).mul(p) as F;
/** Repeated bands; far away they melt into their average instead of flickering. */
export const bands = (x: F, p: F | number, h: number, f: F): F => {
  const period = (typeof p === 'number' ? float(p) : p) as F;
  return mix(band(wave(x, period), h, f), float(h * 2).div(period), smoothstep(period.mul(0.4), period.mul(1.1), f)) as F;
};

const grey = (v: number): V3 => vec3(v, v, v) as V3;

/**
 * The four corners of a lamp open towards the camera. By day it is a small fitting; at night the point of light keeps
 * a size on the picture, as a real lamp does far beyond its own size.
 */
function lampPosition(): V3 {
  const data = attribute<'vec4'>('data', 'vec4'), corner = uv();
  const axis = (x: number, y: number): V3 => cameraViewMatrix.transpose().mul(vec4(x, y, 0, 0)).xyz as V3;
  const size = mix(float(0.14), cameraPosition.distance(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz).mul(0.0024).max(0.24), globals.night);
  const open = positionLocal.add(axis(1, 0).mul(corner.x.mul(size))).add(axis(0, 1).mul(corner.y.mul(size))).add(vec3(0, size.mul(0.6), 0));
  return select(data.x.mul(255).add(0.5).toInt().equal(MARK.lamp), open, positionLocal) as unknown as V3;
}

/** Paint, rails, covers and stains, blended over the paving. Vertex data: kind, half width · 50, seed, half length / 25 m. */
export function marksMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false });
  const data = varying(attribute<'vec4'>('data', 'vec4')) as unknown as V4, kind = data.x.mul(255).add(0.5).toInt(), half = data.y.mul(5.1) as F, seed = data.z as F, long = data.w.mul(25) as F;
  const u = uv().x as F, v = uv().y as F, fu = fwidth(u).max(1e-4) as F, fv = fwidth(v).max(1e-4) as F, r = vec2(u, v).length() as F, fr = max(fu, fv) as F;
  const ground = positionGeometry.xz as V2, small = cloud(ground, 2), wide = cloud(ground, 32), drift = cloud(vec2(u.add(seed.mul(91)), v) as V2, 8);
  const asphalt = sampleSurface(select(kind.equal(MARK.painted), int(textureLayer('paving-interlock')), int(textureLayer('asphalt'))) as unknown as Node<'int'>, ground.div(1.6) as V2);

  // Paint wears off where tyres run and where the stones of the asphalt stick out.
  const holes = asphalt.height.mul(0.45).add(small.r.mul(0.5)).add(wide.g.mul(0.55)).add(seed.mul(0.18)) as F;
  const kept = smoothstep(wear.mul(0.42), wear.mul(0.42).add(0.24), holes).mul(0.92) as F;
  const white = grey(0.7).mul(vec3(1, 0.985, 0.94)).mul(small.b.mul(0.22).add(wide.b.mul(0.2)).add(0.72)) as V3;
  // Glass beads in the paint send the light of lamps back: brighter at night, with fine smooth points.
  const beads = smoothstep(0.55, 0.8, small.a).mul(smoothstep(0.03, 0.01, fr)) as F, coat = white.mul(globals.night.mul(beads.mul(0.5).add(0.25)).add(1)) as V3, gloss = beads.mul(-0.3).add(0.62) as F;
  const paint = (shape: F): Coat => ({ color: coat, alpha: shape.mul(kept) as F, roughness: gloss, metalness: float(0) as F });

  const line = band(v, half, fv), dashes = band(wave(u, long.max(0.5) as F), 1.5, fu);
  // Oil in the middle of the lane, darker where cars wait.
  const bump = (at: number, wide: number): F => { const d = v.sub(at).div(wide); return d.mul(d).oneMinus().max(0).pow(2) as F; };
  const oil = bump(LANE, 0.45).mul(drift.r.mul(0.5).add(wide.r.mul(0.5))).mul(0.4) as F;
  // Tyres press the stones down and rub them dark and smooth. Against a low sun and under lamps these two bands shine, the crown between them does not.
  const track = bump(LANE - TYRE, TRACK).add(bump(LANE + TYRE, TRACK)).mul(drift.b.mul(0.6).add(wide.a.mul(0.7)).add(0.1).min(1)).mul(wear.min(1)) as F;
  // Before a track gets thinner than two pixels it becomes an even shade.
  const dark = max(oil, mix(track.mul(0.62), wear.min(1).mul(0.16), smoothstep(0.12, 0.3, fv))) as F;
  const lane = (shape: F): Coat => {
    const p = paint(shape), alpha = max(p.alpha, dark) as F, bare = mix(vec3(0.05, 0.049, 0.047).mul(asphalt.color), grey(0.022), oil.div(dark.max(1e-3)).mul(0.7).clamp());
    return { ...p, color: mix(bare, coat, p.alpha.div(alpha.max(1e-3))) as V3, alpha, roughness: mix(asphalt.height.mul(-0.12).add(0.68), gloss, p.alpha) as F };
  };

  const seep = smoothstep(0.04, 0.3, globals.wetness) as F;
  const inside = band(u, long, fu).mul(band(v, half, fv)) as F, toEdge = min(long.sub(u.abs()), half.sub(v.abs())) as F;
  const coats: Partial<Record<Mark, Coat>> = {
    [MARK.solid]: paint(line),
    [MARK.lane]: lane(line),
    [MARK.dashedLane]: lane(line.mul(dashes) as F),
    [MARK.zebra]: paint(bands(u.add(seed) as F, 1, 0.25, fu).mul(line) as F),
    [MARK.painted]: {
      color: select(wave(u.add(seed) as F, 1.1).abs().greaterThan(0.275), vec3(0.738, 0.723, 0.665), vec3(0.768, 0.485, 0.051)).mul(asphalt.color.mul(0.55).add(0.5)).mul(small.b.mul(0.2).add(0.85)) as V3,
      alpha: line.mul(smoothstep(0.1, 0.3, asphalt.height.add(wide.g.sub(0.35).mul(0.5)))).mul(0.95) as F, roughness: float(0.8) as F, metalness: float(0) as F,
    },
    [MARK.gutter]: {
      // Kerb at v = 0: dust, leaves and black water collect here.
      // Pale grit lies on it. After rain this strip stays wet when the crown of the road is dry again.
      color: mix(mix(vec3(0.05, 0.045, 0.038), vec3(0.12, 0.1, 0.07), small.g), vec3(0.3, 0.27, 0.22), smoothstep(0.6, 0.78, small.a)).mul(mix(1, 0.35, seep)) as V3,
      alpha: v.div(half).oneMinus().clamp().pow(1.6).mul(wide.r.mul(0.6).add(small.r.mul(0.7)).add(seep.mul(0.5))).mul(0.85).min(1) as F, roughness: mix(0.95, 0.3, seep) as F, metalness: float(0) as F,
    },
    [MARK.verge]: {
      // Edge of the asphalt at v = 0, the ground beside it at v > 0.
      color: mix(vec3(0.17, 0.135, 0.09), vec3(0.24, 0.215, 0.17), small.r.mul(0.6).add(wide.g.mul(0.4))).mul(asphalt.color) as V3,
      alpha: select(v.greaterThan(0), smoothstep(1, 0.35, v.div(half).add(small.g.sub(0.5).mul(0.9)).add(wide.b.sub(0.5).mul(0.5))), v.mul(4).add(1).clamp().pow(2).mul(small.r.add(wide.b.mul(0.5)).mul(0.75)).min(1)).mul(0.96) as F,
      roughness: float(0.98) as F, metalness: float(0) as F,
    },
    [MARK.stain]: { color: grey(0.018), alpha: smoothstep(1, 0.1, r.div(half).add(small.r.sub(0.5).mul(1.1))).mul(0.5) as F, roughness: float(0.45) as F, metalness: float(0) as F },
    [MARK.seal]: {
      color: grey(0.02), alpha: band(v.sub(drift.g.sub(0.5).mul(0.5)) as F, 0.028, fv).mul(band(u, long, fu)).mul(0.85) as F, roughness: float(0.36) as F, metalness: float(0) as F,
    },
  };
  // Airfield.
  coats[MARK.yellow] = { ...paint(line), color: vec3(0.72, 0.45, 0.03).mul(small.b.mul(0.3).add(0.75)) as V3 };
  // Streaks along the runway, fading at the sides and at both ends of a piece of 50 m.
  const streaks = cloud(vec2(u.div(9), v) as V2, 4).r.mul(cloud(vec2(u.div(30).add(seed.mul(7)), v.div(3)) as V2, 8).g.add(0.4));
  coats[MARK.rubber] = {
    color: grey(0.012), alpha: smoothstep(0.1, 0.55, streaks).mul(seed).mul(smoothstep(half, half.mul(0.25), v.abs())).mul(smoothstep(25, 10, u.abs())).mul(0.85) as F,
    roughness: float(0.6) as F, metalness: float(0) as F,
  };
  coats[MARK.slabJoint] = { color: grey(0.035), alpha: line.mul(0.7) as F, roughness: float(0.7) as F, metalness: float(0) as F };
  const hue = select(seed.lessThan(0.1), vec3(1, 0.92, 0.75), select(seed.lessThan(0.35), vec3(0.01, 1, 0.22), select(seed.lessThan(0.6), vec3(1, 0.04, 0.02), vec3(0.04, 0.18, 1)))) as V3;
  coats[MARK.lamp] = { color: hue.mul(mix(0.45, 0.05, globals.night)) as V3, alpha: smoothstep(1, 0.55, r) as F, roughness: float(0.3) as F, metalness: float(0) as F };
  // Rail: running head, groove, guard, and the joint sealed with bitumen on both sides.
  const head = band(v.add(0.004) as F, 0.032, fv), groove = band(v.sub(0.049) as F, 0.021, fv), guard = band(v.sub(0.078) as F, 0.009, fv), steel = head.add(guard).clamp() as F;
  coats[MARK.rail] = {
    color: mix(mix(grey(0.085), grey(0.008), groove), vec3(0.46, 0.46, 0.47), steel) as V3,
    alpha: max(steel, groove, band(v, half, fv).mul(0.62)) as F, roughness: mix(0.9, 0.3, steel) as F, metalness: steel.mul(0.85) as F,
  };
  // Manhole cover in a collar of newer asphalt.
  const disc = band(r, 0.325, fr), slit = band(r.sub(0.335) as F, 0.009, fr), studs = bands(u, 0.075, 0.022, fu).mul(bands(v, 0.075, 0.022, fv)) as F;
  coats[MARK.manhole] = {
    color: mix(mix(grey(0.06).mul(asphalt.color), grey(0.075).mul(studs.mul(1.3).add(0.6)).mul(small.r.mul(0.7).add(0.7)), disc), grey(0.006), slit) as V3,
    alpha: max(disc, slit, band(r, half, fr).mul(0.55)) as F, roughness: mix(0.9, 0.5, disc) as F, metalness: disc.mul(0.55) as F,
  };
  // Drain: cast-iron grate with slots across.
  const slots = bands(u, 0.075, 0.019, fu).mul(band(v, 0.16, fv)) as F;
  coats[MARK.drain] = { color: mix(grey(0.085).mul(small.r.mul(0.7).add(0.7)), grey(0.004), slots) as V3, alpha: inside, roughness: float(0.55) as F, metalness: slots.oneMinus().mul(0.5) as F };
  // Closed trench: fresh dark, old pale, or concrete; a seam of tar around it.
  const fresh = select(seed.lessThan(0.55), grey(0.04), select(seed.lessThan(0.86), grey(0.115), vec3(0.3, 0.29, 0.27))) as V3, ragged = toEdge.sub(0.1).add(small.g.sub(0.5).mul(0.08)).add(cloud(ground, 8).a.sub(0.5).mul(0.36)) as F;
  const seam = smoothstep(0.05, 0.02, ragged).mul(smoothstep(0.75, 0.5, seed)) as F;
  coats[MARK.patch] = {
    color: mix(fresh.mul(asphalt.color).mul(wide.b.mul(0.3).add(0.85)), grey(0.018), seam.mul(0.8)) as V3, alpha: smoothstep(0, fr.add(seed.mul(0.16)).add(0.012), ragged).mul(mix(0.9, 0.55, seed)) as F, roughness: float(0.74) as F, metalness: float(0) as F,
  };
  // Yellow slabs with studs that guide the blind.
  const stud = smoothstep(0.02, 0.012, vec2(wave(u, 0.06), wave(v, 0.06)).length()) as F, gap = bands(u, 0.3, 0.004, fu).add(bands(v.add(0.15) as F, 0.3, 0.004, fv)).clamp() as F;
  coats[MARK.tactile] = { color: vec3(0.62, 0.39, 0.055).mul(stud.mul(0.35).add(0.78)).mul(small.r.mul(0.4).add(0.72)).mul(gap.mul(0.5).oneMinus()) as V3, alpha: inside.mul(0.97) as F, roughness: float(0.85) as F, metalness: float(0) as F };
  // Expansion joint: steel edges and a rubber strip.
  const edges = band(v.abs().sub(0.085) as F, 0.028, fv);
  coats[MARK.joint] = { color: mix(grey(0.02), vec3(0.3, 0.3, 0.31), edges) as V3, alpha: inside, roughness: mix(0.8, 0.42, edges) as F, metalness: edges.mul(0.8) as F };

  const pick = <T extends F | V3>(of: (c: Coat) => T): T => Object.entries(coats).reduce((rest, [k, coat]) => select(kind.equal(Number(k)), of(coat), rest) as unknown as T, of(coats[MARK.solid]!));
  const s = weather({ color: pick((c) => c.color), roughness: pick((c) => c.roughness), metalness: pick((c) => c.metalness), normal: vec3(asphalt.normal.xy.mul(0.45), asphalt.normal.z) as V3 }, { height: asphalt.height, open: float(1) });
  m.colorNode = s.color;
  m.roughnessNode = s.roughness;
  m.metalnessNode = s.metalness;
  m.normalNode = normalMap(s.normal.mul(0.5).add(0.5));
  const isLamp = kind.equal(MARK.lamp);
  m.opacityNode = pick((c) => c.alpha).mul(select(isLamp, float(1), s.snow.oneMinus()));
  m.emissiveNode = select(isLamp, hue.mul(globals.night.mul(1.6)), vec3(0, 0, 0));
  m.positionNode = lampPosition();
  return m;
}
