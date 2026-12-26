"""python hero.py [--only jacket,short] [--pack]: the fine level of the player, `public/characters/hero.bin.gz` and `hero-<part>.webp`.

Same format and the same 18 bodies as `people.bin.gz` (see `pack.py`), but one level only, cut from the modelled pieces with four times the triangles, and
a picture of its own for every garment. A part that is missing here is worn in its ordinary form.
"""
from __future__ import annotations

import argparse
import gzip
import json
import os
import pickle
import time

import numpy as np
from PIL import Image

import mh
import pack
import parts
import paint
import bake
import fit
import levels
import stack
import portrait
from garments import strands
from occlusion import visibility

SIZE = 1024
CLOTH = {'jacket': 6400, 'tshirt': 5200, 'shirt': 6400, 'hoodie': 6600, 'sweater': 6200, 'coat': 7000, 'suit': 7000, 'jeans': 3900, 'trousers': 3900, 'undershirt': 600, 'sneakers': 2000, 'dress_shoes': 2000}
PICTURE = {'sneakers': 0, 'dress_shoes': 0, 'undershirt': 0}
SKIN = {'head': 9000, 'eyes': 200, 'mouth': 50, 'hands': 3600, 'arms': 1200}
BOTTOMS = ('jeans', 'trousers')
HAIR = ('short', 'crop', 'lashes')
OUT = pack.OUT


def _one(p: levels.Part) -> levels.Part:
    p.levels, p.zones = [p.levels[0]], [p.zones[0]]
    return p


def make(name: str) -> tuple[levels.Part, np.ndarray | None]:
    if name in SKIN:
        s = portrait.SOURCES.get(name, getattr(parts.skin, name))()
        p = _one(levels.make(name, s, (SKIN[name], 0, 0), 0))
        k = p.source
        if name in portrait.SOURCES:
            p.uv = portrait.place(s.v['source uv'][k], name == 'hands') / [portrait.W, portrait.H]
        p.data = {'x': s.v['all'][k].reshape(len(k), 18, 3).transpose(1, 0, 2), 'w': s.v['w'][k], 'blush': s.v['blush'][k], 'shade': np.ones(len(k)) if name == 'head' else s.v['shade'][k]}
        if name in ('head', 'eyes', 'mouth'):
            p.data['morph'] = s.v['morph'][k].reshape(len(k), -1, 3)
        return p, None
    if name in HAIR:
        s = getattr(strands, name)('male')
        p = _one(levels.make(name, s, (99999, 0, 0), 0))
        k = p.source
        everywhere = fit.fit(s, parts.REFERENCE['male'], 0)
        p.data = {'x': everywhere[:, k], 'w': s.v['w'][k], 'blush': s.v['blush'][k], 'shade': s.v['shade'][k], 'morph': fit.cage(parts.REFERENCE['male']).shift(s.v['p'][k], s.v['w'][k], parts.everything())}
        return p, None
    spec = next(s for s in parts.SPECS if s.name == name)
    s, ref = parts.piece(spec), parts.REFERENCE[spec.sex]
    v, t = parts._body(spec.sex)
    seen = visibility(s.x, s.normals(), [(v, t), (s.x, s.t)], 60, 700)
    size = PICTURE.get(name, SIZE)
    p = _one(levels.make(name, s, (CLOTH[name], 0, 0), size or spec.tile))
    k = p.source
    p.data = {'x': fit.fit(s, ref, spec.soft, spec.hold)[:, k], 'w': s.v['w'][k], 'blush': s.v['blush'][k], 'shade': np.ones(len(k)) if spec.tile else np.clip(s.v['shade'][k] * (0.35 + 0.65 * seen[k]), 0, 1)}
    # Contact: where little sky is seen it gets darker than on the people of the street.
    picture = bake.tile(p, s, seen ** 1.35, size or spec.tile, getattr(paint, name, None)) if spec.tile else None
    return p, picture


def _covers(all_parts: dict[str, levels.Part], fresh: set[str]) -> dict[str, list[stack.Cover]]:
    out: dict[str, list[stack.Cover]] = {}
    os.makedirs(f'{mh.CACHE}/hero-cover', exist_ok=True)
    for outer, inners in stack.UNDER.items():
        for inner in inners:
            if outer not in all_parts or inner not in all_parts:
                continue
            path = f'{mh.CACHE}/hero-cover/{outer}-{inner}.pkl'
            if os.path.exists(path) and not {outer, inner} & fresh:
                with open(path, 'rb') as f:
                    c = pickle.load(f)
            else:
                c = stack._cover(outer, all_parts[outer], all_parts[inner])
                with open(path, 'wb') as f:
                    pickle.dump(c, f)
            out.setdefault(inner, []).append(c)
    return out


def write(done: dict[str, tuple[levels.Part, np.ndarray | None]], fresh: set[str]) -> None:
    with open(os.path.join(OUT, 'people.bin.gz'), 'rb') as f:
        raw = gzip.decompress(f.read())
    people = json.loads(raw[8:8 + int.from_bytes(raw[4:8], 'little')])
    c, body, table = np.array(people['coefficients']), pack.Body(), {}
    over = _covers({k: p for k, (p, _) in done.items()}, fresh)
    small = [n for n, (_, a) in done.items() if a is not None and a.shape[0] < SIZE]
    sheet, place = np.zeros((SIZE, SIZE, 4), np.uint8), {}
    for i, name in enumerate(small):
        a = done[name][1]
        y, x = i // 2 * 512, i % 2 * 512
        sheet[y:y + 512, x:x + 512] = a
        place[name] = (x / SIZE, y / SIZE, 0.5)
    triangles = 0
    for name, (p, picture) in done.items():
        stack.mark(p, over.get(name, []))
        order = pack._reorder(p)
        everything = p.data['x'][:, order].astype(np.float64)
        mean = everything.mean(0)
        basis = np.einsum('sc,snk->cnk', np.linalg.pinv(c).T, everything - mean)
        layer, uv = pack.PLAIN, p.uv[order].copy()
        if picture is not None:
            # See `Picture` in src/kit/person/hero.ts.
            layer = 102 if name in place else 101 if name in BOTTOMS else 100
            if name in place:
                uv = uv * place[name][2] + place[name][:2]
        elif name in portrait.SOURCES:
            layer = 103
        elif name in HAIR:
            layer = pack.STRANDS
        table[name] = pack.entry(body, p, order, mean, basis, uv, layer, over.get(name, []))
        triangles += len(p.levels[0])
        if picture is not None and name not in place:
            _save(picture, name)
    _save(sheet, 'small')
    head = {**{k: v for k, v in people.items() if k != 'parts'}, 'parts': table}
    path = os.path.join(OUT, 'hero.bin.gz')
    data = pack.container(head, body)
    with open(path, 'wb') as f:
        f.write(data)
    print(f'hero: {len(done)} parts, {triangles} triangles, {len(data) / 1e6:.2f} MB')


def _save(a: np.ndarray, name: str) -> None:
    Image.fromarray(np.concatenate([np.concatenate([a[..., 0], a[..., 1]], 1), np.concatenate([a[..., 2], a[..., 3]], 1)], 0)).save(os.path.join(OUT, f'hero-{name}.webp'), quality=82, method=5)


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument('--only', default='')
    a.add_argument('--no-pack', action='store_true')
    o = a.parse_args()
    fresh, folder = set(filter(None, o.only.split(','))), f'{mh.CACHE}/hero'
    os.makedirs(folder, exist_ok=True)
    for name in fresh:
        t = time.time()
        with open(f'{folder}/{name}.pkl', 'wb') as f:
            part = make(name)
            pickle.dump(part, f)
        print(name, len(part[0].levels[0]), 'triangles', len(part[0].source), 'vertices', round(time.time() - t, 1), 's', flush=True)
    if o.no_pack:
        return
    done = {}
    for file in sorted(os.listdir(folder)):
        with open(f'{folder}/{file}', 'rb') as f:
            done[file[:-4]] = pickle.load(f)
    write(done, fresh)


if __name__ == '__main__':
    main()
