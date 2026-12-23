import { BackSide, BoxGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, NodeMaterial, SRGBColorSpace, Vector3, type Node, type Texture } from 'three/webgpu';
import { atan, cameraPosition, dot, exp, float, Fn, fract, If, mix, normalize, positionWorld, reflect, sin, smoothstep, step, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import type { EnvironmentService } from '@contracts';
import type { InteriorPainting, InteriorView, PaintedStrip } from '@contracts/ext/interiors.ts';
import { globals } from '@kit/render/globals.ts';

/** Half the edge of the box that carries the view. */
const REACH = 60;
const WARM = vec3(1, 0.62, 0.3), COOL = vec3(0.8, 0.9, 1), RED = vec3(1, 0.12, 0.1);

function image(data: Uint8Array, { width, height }: PaintedStrip['frame'], colour: boolean): DataTexture {
  const t = new DataTexture(data as Uint8Array<ArrayBuffer>, width, height);
  if (colour) t.colorSpace = SRGBColorSpace;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * The city behind the glass: real sky, a painted skyline that never moves, painted roofs that do, and between them water
 * with waves, reflections, sun glitter and ferries. One mesh, one draw call. The sun, the hour and the weather are those
 * of the game, so the towers light up at dusk and vanish in the fog.
 */
export class WindowView {
  readonly mesh: Mesh;
  /** Metres of clear air. */
  readonly #visibility = uniform(40000);
  readonly #centre = uniform(new Vector3());
  readonly #textures: Texture[] = [];
  readonly #material = new NodeMaterial();

  constructor(view: InteriorView, painting: InteriorPainting, environment: EnvironmentService | undefined, centre: Vector3) {
    this.#centre.value.copy(centre);
    const m = this.#material;
    m.name = 'interiors / view';
    m.side = BackSide;
    m.fog = false;
    m.lights = false;
    m.fragmentNode = this.#paint(view, painting, environment);
    this.mesh = new Mesh(new BoxGeometry(REACH * 2, REACH * 2, REACH * 2), m);
    this.mesh.name = 'interior-view';
    this.mesh.frustumCulled = false;
    // After the room: most of the picture is wall.
    this.mesh.renderOrder = 900;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
  }

  update(camera: Vector3, visibility: number): void {
    this.mesh.position.copy(camera);
    this.#visibility.value = visibility;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.#material.dispose();
    for (const t of this.#textures) t.dispose();
  }

  #strip(s: PaintedStrip): { color(uv: Node<'vec2'>): Node<'vec4'>; info(uv: Node<'vec2'>): Node<'vec4'>; uv(u: Node<'float'>, v: Node<'float'>): Node<'vec2'>; inside(uv: Node<'vec2'>): Node<'float'> } {
    const { left, right, bottom, top } = s.frame, color = image(s.color, s.frame, true), info = image(s.info, s.frame, false);
    this.#textures.push(color, info);
    const inside = (uv: Node<'vec2'>): Node<'float'> => step(0.0005, uv.x).mul(step(uv.x, 0.9995)).mul(step(0.001, uv.y)).mul(step(uv.y, 0.999)) as Node<'float'>;
    return {
      uv: (u, v) => vec2(u.sub(left).div(right - left), v.sub(bottom).div(top - bottom)) as Node<'vec2'>,
      color: (uv) => texture(color, uv), info: (uv) => texture(info, uv), inside,
    };
  }

  #paint(view: InteriorView, painting: InteriorPainting, environment: EnvironmentService | undefined): Node {
    const far = this.#strip(painting.far), near = painting.near ? this.#strip(painting.near) : null, shape = painting.nearShape;
    const heading = (view.headingDeg * Math.PI) / 180, { night, sunColor, sunDirection, time } = globals;
    const ahead = vec3(Math.sin(heading), 0, -Math.cos(heading)), aside = vec3(Math.cos(heading), 0, Math.sin(heading));
    const degreesOf = (x: Node<'float'>): Node<'float'> => x.mul(180 / Math.PI) as Node<'float'>;
    const sky = (d: Node<'vec3'>): Node<'vec3'> => (environment?.skyColor?.(d) ?? mix(mix(vec3(0.62, 0.74, 0.86), vec3(0.2, 0.4, 0.75), d.y.max(0).sqrt()), mix(vec3(0.02, 0.022, 0.035), vec3(0.004, 0.006, 0.014), d.y.max(0).sqrt()), night)) as Node<'vec3'>;

    /** Light on painted walls that face the window. `gain`: far lamps are smaller than a pixel and have to be stronger. */
    const lit = (paint: Node<'vec4'>, info: Node<'vec4'>, d: Node<'vec3'>, ambient: Node<'vec3'>, gain = 1.5): Node<'vec3'> => {
      const facing = dot(vec3(d.x, 0, d.z).normalize().negate(), sunDirection).max(0);
      const sun = sunColor.mul(facing.mul(0.75).add(sunDirection.y.max(0).mul(0.3))).div(Math.PI);
      const lamp = mix(mix(WARM, COOL, smoothstep(0.2, 0.45, info.b)), RED, smoothstep(0.6, 0.85, info.b));
      // At sunset the panes of the other shore throw the sun back.
      const blaze = sunColor.mul(facing.pow(3)).mul(smoothstep(0.22, 0.04, sunDirection.y)).mul(info.r).mul(night.oneMinus()).mul(0.8);
      return paint.rgb.mul(sun.add(ambient)).add(lamp.mul(info.r.pow(1.4)).mul(smoothstep(0.3, 0.8, night)).mul(gain)).add(blaze) as Node<'vec3'>;
    };

    return Fn(() => {
      const d = normalize(positionWorld.sub(cameraPosition)).toVar();
      const offset = cameraPosition.sub(this.#centre).toVar();
      const horizon = sky(normalize(vec3(d.x, 0.02, d.z)) as Node<'vec3'>).toVar();
      const ambient = sky(vec3(0.2, 0.75, 0.2).normalize() as Node<'vec3'>).mul(0.55).add(horizon.mul(0.3)).toVar();
      const clear = (metres: Node<'float'>): Node<'float'> => exp(metres.mul(-2.4).div(this.#visibility)) as Node<'float'>;
      const out = sky(vec3(d.x, d.y.max(0.002), d.z) as Node<'vec3'>).toVar();
      const azimuth = degreesOf(atan(dot(d, aside), dot(d, ahead)) as Node<'float'>).toVar();
      const height = degreesOf(d.y.asin() as Node<'float'>).toVar();

      if (painting.ground === 'water') {
        // Height over the sea; the painted shore is stretched, so the water is as well.
        const eye = float(Math.max(2.2, view.height)).add(offset.y);
        If(d.y.lessThan(-0.001), () => {
          const away = eye.div(d.y.negate()).min(12000).toVar(), p = vec2(dot(d, aside), dot(d, ahead)).div(d.xz.length()).mul(away).toVar();
          // Three crossing waves; far away they melt into a rough mirror.
          const calm = smoothstep(30, 2600, away), t = time;
          const slope = vec2(
            sin(p.x.mul(0.61).add(p.y.mul(0.23)).add(t.mul(1.3))).mul(0.5).add(sin(p.x.mul(1.9).sub(p.y.mul(1.1)).sub(t.mul(2.1))).mul(0.3)).add(sin(p.x.mul(0.05).add(p.y.mul(0.09)).add(t.mul(0.35))).mul(0.6)),
            sin(p.y.mul(0.83).sub(p.x.mul(0.31)).add(t.mul(1.6))).mul(0.5).add(sin(p.y.mul(2.3).add(p.x.mul(0.9)).add(t.mul(2.6))).mul(0.3)).add(sin(p.y.mul(0.031).sub(p.x.mul(0.044)).sub(t.mul(0.28))).mul(0.6)),
          ).mul(mix(0.085, 0.03, calm)).toVar();
          const normal = normalize(ahead.mul(slope.y).add(aside.mul(slope.x)).add(vec3(0, 1, 0))).toVar();
          const r = reflect(d, normal).toVar();
          const mirror = sky(normalize(vec3(r.x, r.y.abs().add(0.03), r.z)) as Node<'vec3'>).toVar();
          // The other shore upside down, pulled into long streaks by the waves.
          const ripple = slope.x.mul(18), smear = float(0).toVar(), glow = vec3(0).toVar();
          for (const k of [0.6, 1.5, 3, 5.2]) {
            const uv = far.uv(azimuth.add(ripple.mul(k / 4)) as Node<'float'>, height.negate().mul(0.32).add(k * 0.55).sub(0.6) as Node<'float'>), c = far.color(uv), i = far.info(uv);
            smear.addAssign(c.a.mul(0.25));
            glow.addAssign(lit(c, i, d, ambient).mul(c.a).mul(0.25));
          }
          const back = glow.add(mirror.mul(smear.oneMinus()));
          const fresnel = float(0.03).add(dot(d.negate(), normal).max(0).oneMinus().pow(4).mul(0.8));
          const deep = vec3(0.012, 0.055, 0.075).mul(ambient.add(sunColor.mul(sunDirection.y.max(0)).mul(0.25))).mul(2.2);
          const spark = dot(r, sunDirection).max(0).pow(mix(420, 90, calm)).mul(sunColor).mul(2.2);
          out.assign(mix(horizon, mix(deep, back, fresnel).add(spark), clear(away)));
        });
      } else {
        out.assign(mix(out, ambient.mul(0.1), step(d.y, 0)));
      }

      const uv = far.uv(azimuth, height).toVar(), c = far.color(uv).toVar(), i = far.info(uv).toVar();
      const seen = smoothstep(0.35, 0.65, c.a).mul(far.inside(uv));
      out.assign(mix(out, mix(horizon, lit(c, i, d, ambient), clear(i.g.mul(12000) as Node<'float'>)), seen));

      if (painting.ground === 'water') {
        const flat = d.xz.length().max(1e-4), y = dot(d, ahead);
        this.#ferries(out, dot(d, aside).div(y.max(1e-3)) as Node<'float'>, float(Math.max(2.2, view.height)).add(offset.y) as Node<'float'>, d.y.div(flat) as Node<'float'>, step(0.05, y) as Node<'float'>, ambient, clear);
      }

      if (near && shape) {
        let at: Node<'vec2'>, front: Node<'float'> = float(1);
        if ('cylinder' in shape) {
          // From inside a cylinder there is always exactly one hit in front.
          const a = dot(d.xz, d.xz), b = dot(offset.xz, d.xz), k = dot(offset.xz, offset.xz).sub(shape.cylinder ** 2);
          const hit = offset.add(d.mul(b.negate().add(b.mul(b).sub(a.mul(k)).max(0).sqrt()).div(a.max(1e-6))));
          at = near.uv(degreesOf(atan(dot(hit, aside), dot(hit, ahead)) as Node<'float'>), degreesOf(atan(hit.y, hit.xz.length()) as Node<'float'>));
        } else {
          const speed = dot(d, ahead), hit = offset.add(d.mul(float(shape.plane).sub(dot(offset, ahead)).div(speed.max(1e-4))));
          at = near.uv(dot(hit, aside) as Node<'float'>, hit.y);
          front = step(0.01, speed) as Node<'float'>;
        }
        const q = at.toVar(), nc = near.color(q).toVar(), ni = near.info(q).toVar();
        // Fine grain: plaster and tiles are never one flat colour.
        const grain = fract(sin(dot(q.mul(2048).floor(), vec2(12.9898, 78.233))).mul(43758.5453)).mul(0.1).add(0.95);
        const cover = smoothstep(0.4, 0.6, nc.a).mul(near.inside(q)).mul(front);
        out.assign(mix(out, mix(horizon, lit(nc, ni, d, ambient, 0.5).mul(grain), clear(ni.g.mul(12000) as Node<'float'>)), cover));
      }
      return vec4(out.max(0), 1);
    })() as unknown as Node;
  }

  /** Two ferries on their way, drawn as rectangles on the water: white hull, two decks of windows, yellow funnel. */
  #ferries(out: Node<'vec3'> & { assign(v: unknown): void }, across: Node<'float'>, eye: Node<'float'>, climb: Node<'float'>, front: Node<'float'>, ambient: Node<'vec3'>, clear: (m: Node<'float'>) => Node<'float'>): void {
    const { time, night, sunColor } = globals;
    for (const [distance, speed, start] of [[1450, -5.5, 700], [820, 6.5, 0]] as const) {
      // Metres on an upright plane through the ship: along its way and above the water line.
      const x = across.mul(distance).sub(fract(time.mul(speed / 2400).add(start / 2400)).sub(0.5).mul(2400)).toVar(), y = eye.add(climb.mul(distance)).toVar();
      const box = (x0: number, x1: number, y0: number, y1: number): Node<'float'> => step(x0, x).mul(step(x, x1)).mul(step(y0, y)).mul(step(y, y1)) as Node<'float'>;
      const hull = box(-32, 32, 0.2, 4), deck = box(-27, 25, 4, 7), upper = box(-22, 17, 7, 9.6), bridge = box(8, 15, 9.6, 12), funnel = box(-6, -2, 9.6, 14);
      const ship = hull.add(deck).add(upper).add(bridge).add(funnel).clamp();
      const pane = step(0.45, fract(x.mul(0.38))).mul(box(-26, 24, 4.9, 6.4).add(box(-21, 16, 7.7, 9)));
      const paint = mix(mix(vec3(0.78, 0.78, 0.74), vec3(0.75, 0.5, 0.06), funnel), vec3(0.03, 0.06, 0.09), box(-32, 32, 0.2, 1.5).max(pane));
      const color = paint.mul(sunColor.mul(0.2).add(ambient)).add(WARM.mul(pane).mul(night).mul(0.8));
      const behind = x.mul(-Math.sign(speed));
      const wake = smoothstep(1.4, 0, y.abs()).mul(step(0, behind)).mul(smoothstep(190, 20, behind)).mul(0.35);
      out.assign(mix(out, ambient, wake.mul(front)));
      out.assign(mix(out, mix(ambient, color, clear(float(distance) as Node<'float'>)), ship.mul(front)));
    }
  }
}
