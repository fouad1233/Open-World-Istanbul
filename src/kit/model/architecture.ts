/** Roofs and stairs. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { polygon, quad, tri } from './flat.ts';
import { compose } from './matrix.ts';
import { HALF_PI, type Pen } from './pen.ts';

type RoofKind = Parameters<ModelBuilderApi['roof']>[0];
type RoofOptions = NonNullable<Parameters<ModelBuilderApi['roof']>[4]>;
type StairOptions = NonNullable<Parameters<ModelBuilderApi['stairs']>[4]>;

export function roof(p: Pen, kind: RoofKind, w: number, d: number, h: number, opts: RoofOptions = {}): void {
  p.need('w', w, 'd', d, 'h', h);
  const o = opts.overhang ?? 0.3;
  const t = p.lod === 2 ? 0 : (opts.thickness ?? 0.12);
  // The ridge runs along the longer side.
  const turn = d > w && kind !== 'shed' && kind !== 'pyramid';
  const [W, D] = turn ? [d, w] : [w, d];
  const [x, z] = [W / 2 + o, D / 2 + o];
  const drop = (h * o) / (kind === 'shed' ? D : D / 2);
  p.placed(opts, () => p.inside(compose([0, 0, 0], [0, turn ? HALF_PI : 0, 0], [1, 1, 1]), () => {
    const e = -drop;
    const fl: Vec3 = [x, e, -z], fr: Vec3 = [-x, e, -z], br: Vec3 = [-x, e, z], bl: Vec3 = [x, e, z];
    const low = (q: Vec3): Vec3 => [q[0], q[1] - t, q[2]];
    if (kind === 'shed') {
      const tr: Vec3 = [-x, h + drop, z], tl: Vec3 = [x, h + drop, z];
      quad(p, fl, fr, tr, tl);
      if (t <= 0) return;
      quad(p, low(fl), low(fr), fr, fl);
      quad(p, low(tr), low(tl), tl, tr);
      quad(p, low(fr), low(tr), tr, fr);
      quad(p, low(tl), low(fl), fl, tl);
      quad(p, low(tl), low(tr), low(fr), low(fl));
      return;
    }
    const r = kind === 'gable' ? x : kind === 'hip' ? Math.max(0, x - z) : 0;
    const a: Vec3 = [r, h, 0], b: Vec3 = [-r, h, 0];
    if (r > 0) {
      quad(p, fl, fr, b, a);
      quad(p, br, bl, a, b);
      tri(p, bl, fl, a);
      tri(p, fr, br, b);
    } else {
      tri(p, fl, fr, a);
      tri(p, br, bl, a);
      tri(p, bl, fl, a);
      tri(p, fr, br, a);
    }
    if (t <= 0) return;
    quad(p, low(fl), low(fr), fr, fl);
    quad(p, low(br), low(bl), bl, br);
    quad(p, low(fr), low(br), br, fr);
    quad(p, low(bl), low(fl), fl, bl);
    quad(p, low(bl), low(br), low(fr), low(fl));
  }));
}

export function stairs(p: Pen, w: number, rise: number, run: number, steps: number, opts: StairOptions = {}): void {
  p.need('w', w, 'rise', rise, 'run', run, 'steps', steps);
  const x = w / 2, end = run * steps, H = rise * steps;
  p.placed(opts, () => {
    if (p.lod === 2) {
      quad(p, [x, 0, 0], [-x, 0, 0], [-x, H, end], [x, H, end]);
      return;
    }
    for (let i = 0; i < steps; i++) {
      const [y0, y1, z0, z1] = [rise * i, rise * (i + 1), run * i, run * (i + 1)];
      quad(p, [x, y0, z0], [-x, y0, z0], [-x, y1, z0], [x, y1, z0]);
      quad(p, [x, y1, z0], [-x, y1, z0], [-x, y1, z1], [x, y1, z1]);
    }
    const solid = opts.solid ?? true;
    const profile: Vec2[] = [];
    for (let i = 0; i < steps; i++) profile.push([run * i, rise * i], [run * i, rise * (i + 1)]);
    profile.push([end, H], ...(solid ? ([[end, 0]] as Vec2[]) : ([[end, H - rise * 1.6], [run * 0.8, 0]] as Vec2[])));
    polygon(p, profile.map(([z, y]): Vec3 => [-x, y, z]).reverse());
    polygon(p, profile.map(([z, y]): Vec3 => [x, y, z]));
    if (solid) quad(p, [-x, 0, end], [x, 0, end], [x, H, end], [-x, H, end]);
    else quad(p, [-x, 0, run * 0.8], [x, 0, run * 0.8], [x, H - rise * 1.6, end], [-x, H - rise * 1.6, end]);
  });
}
