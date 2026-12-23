import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { cameraPosition, cos, distance, exp, float, floor, Fn, max, mix, positionGeometry, sin, smoothstep, texture, vec2, vec3, vec4, varyingProperty } from 'three/tsl';
import { pathNode } from './motion-nodes.ts';
import { cellUv, fireColor, scramble, unpackColor, type Shading } from './shading.ts';
import { alive, particleAttributes } from './sprite-material.ts';

/** Small solid bodies: broken stone, sheet metal, glass, leaves, confetti. A box that is bent out of shape, or pressed flat and cut out by the sprite. */
export function chunkMaterial(shading: Shading): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ flatShading: true, alphaTest: 0.35 });
  m.name = 'vfx chunk';
  const place = varyingProperty('vec4', 'vfxPlace'), look = varyingProperty('vec4', 'vfxColor'), glow = varyingProperty('vec3', 'vfxGlow');

  m.positionNode = Fn(() => {
    const p = particleAttributes(shading);
    const forces = p.row(0), growth = p.row(1), fade = p.row(2), from = p.row(3), to = p.row(4), light = p.row(5), form = p.row(6), extra = p.row(7);
    const random = scramble(p.seed).toConst(), more = scramble(p.seed, 1).toConst();
    const at = pathNode({ start: p.start, speed: p.speed, wind: p.wind, forces, hit: form.w, ground: p.ground, random }, p.age).toVar();
    const rests = form.w.lessThan(0).toConst(), above = at.y.sub(p.ground).toConst();
    at.y.assign(at.y.max(p.ground));
    const thickness = form.z.toConst(), flat = thickness.lessThan(0.1).toConst();
    // Leaves and splinters stay about two pixels wide, or they would vanish a few metres away.
    const least = shading.pixel.mul(distance(cameraPosition, at)).mul(flat.select(float(2.2), 1)).toConst();
    const size = max(growth.x.mul(p.size), least).mul(smoothstep(0, fade.x, p.share)).mul(smoothstep(1, fade.y, p.share)).mul(alive(p.age, p.share)).toConst();

    // Every corner of a stone is pushed somewhere else; flat things keep their shape for the cut-out.
    const corner = positionGeometry.toConst();
    const push = sin(corner.mul(vec3(37, 53, 71)).add(corner.yzx.mul(vec3(19, 29, 43))).add(p.seed.mul(97))).mul(0.17);
    const local = corner.add(flat.select(vec3(0), push)).mul(vec3(1, flat.select(float(1), more.x.mul(0.5).add(0.5)), thickness)).mul(size).toConst();

    // Lying flat is angle 0. Stones roll until they lie; leaves flutter and calm down close to the ground.
    const phase = random.x.mul(6.283).toConst(), spin = growth.w.mul(random.y.mul(0.7).add(0.5)).toConst();
    const roll = spin.mul(exp(p.age.max(0).mul(-1.6))).mul(1.7);
    const flutter = sin(phase.add(spin.mul(p.age))).mul(1.15).add(sin(phase.mul(3).add(spin.mul(0.43).mul(p.age))).mul(0.6)).mul(smoothstep(0, 0.35, above));
    const tilt = rests.select(flutter, roll).toConst(), yaw = random.z.mul(6.283).add(rests.select(spin.mul(p.age).mul(0.35).mul(smoothstep(0, 0.35, above)), float(0))).toConst();
    const ct = cos(tilt).toConst(), st = sin(tilt).toConst(), cy = cos(yaw).toConst(), sy = sin(yaw).toConst();
    // The box lies on its back: its thin axis z points up.
    const lying = vec3(local.x, local.z, local.y.negate()).toConst();
    const tilted = vec3(lying.x.mul(ct).sub(lying.y.mul(st)), lying.x.mul(st).add(lying.y.mul(ct)), lying.z).toConst();
    const turned = vec3(tilted.x.mul(cy).add(tilted.z.mul(sy)), tilted.y, tilted.z.mul(cy).sub(tilted.x.mul(sy)));

    // The border of a cell is empty; stones must not get holes from it.
    place.assign(vec4(corner.xy.mul(flat.select(float(1), 0.8)).add(0.5), floor(random.w.mul(form.y).min(form.y.sub(0.5))).add(form.x), extra.w));
    const shade = more.y.mul(0.5).add(0.75);
    look.assign(vec4(mix(from.xyz, to.xyz, more.z).mul(shade).mul(unpackColor(p.color)), p.opacity));
    glow.assign(fireColor(p.share.oneMinus().max(0).pow(light.y)).mul(light.x).mul(to.w));
    // A splinter flashes when it turns through the light.
    glow.addAssign(shading.sun.mul(extra.w.lessThan(0.1).select(sin(phase.add(p.age.mul(spin))).max(0).pow(24).mul(2.5), 0)));
    return at.add(turned).add(vec3(0, thickness.mul(size).mul(0.4).add(0.012), 0));
  })();

  const sprite = texture(shading.sprites, cellUv(place.z as Node<'float'>, place.xy as Node<'vec2'>)).bias(float(-1));
  m.colorNode = vec4(look.rgb.mul(sprite.g), sprite.r);
  m.emissiveNode = glow.mul(sprite.g);
  m.roughnessNode = place.w;
  m.metalnessNode = float(0);
  return m;
}
