"""The list of everything that is built, and the steps from a modelled piece to a finished part."""
from __future__ import annotations

import importlib
import os
import pickle
from dataclasses import dataclass

import numpy as np

import bake
import face
import fit
import levels
import mesh
import mh
import paint
import shapes
import skin
from garments.head import head as skull
from morphs import MORPHS, everything
from occlusion import visibility
from piece import Piece

REFERENCE = {'male': shapes.MALE, 'female': shapes.FEMALE}


@dataclass(frozen=True)
class Spec:
    name: str
    module: str
    sex: str
    counts: tuple[int, int, int]          # triangles per level
    tile: int = 0                         # texels, 0 = colour only
    soft: int = 0                         # see `fit.fit`
    hold: float = 0.95
    alone: bool = False                   # occlusion without the body (it is removed below this part)


def _cloth(module: str, sex: str, counts: tuple[int, int, int], names: str, hold: float = 0.95, tile: int = 512) -> list[Spec]:
    return [Spec(n, module, sex, counts, tile, 40, hold) for n in names.split()]


SPECS = [
    *_cloth('tops', 'male', (1350, 400, 110), 'tshirt jersey sweater'),
    *_cloth('tops', 'male', (1600, 500, 130), 'shirt jacket suit hoodie'),
    *_cloth('tops', 'male', (1900, 540, 140), 'coat robe'),
    *_cloth('tops', 'female', (1900, 500, 110), 'dress'),
    *_cloth('layers', 'male', (700, 220, 50), 'knit_vest safety_vest apron', 1.0),
    *_cloth('layers', 'male', (1700, 430, 120), 'tucked_shirt', 0.8),
    *_cloth('layers', 'male', (560, 130, 20), 'dickey', 0.6, 0),
    *_cloth('layers', 'male', (260, 80, 12), 'undershirt belt', 0.6, 0),
    *_cloth('bottoms', 'male', (950, 270, 76), 'jeans trousers shorts shalwar', 0.65),
    *_cloth('bottoms', 'female', (900, 260, 60), 'skirt long_skirt', 0.65),
    Spec('sneakers', 'extras', 'male', (560, 110, 44), 512),
    Spec('dress_shoes', 'extras', 'male', (480, 100, 44), 512),
    Spec('glasses', 'extras', 'male', (300, 60, 0)),
    Spec('backpack', 'extras', 'male', (560, 150, 36), 512),
    *[Spec(n, 'hair', 'male', (640, 190, 40)) for n in ('short', 'crop')],
    Spec('curly', 'hair', 'male', (800, 200, 40)),
    Spec('bald_ring', 'hair', 'male', (360, 100, 16)),
    *[Spec(n, 'hair', 'female', (640, 190, 40)) for n in ('ponytail', 'bun')],
    *[Spec(n, 'hair', 'female', (800, 210, 48)) for n in ('long', 'bob')],
    Spec('headscarf', 'hair', 'female', (900, 260, 60), 512),
    Spec('beard', 'hair', 'male', (420, 90, 12)),
    Spec('moustache', 'hair', 'male', (170, 36, 0)),
    *[Spec(n, 'hats', 'male', (520, 160, 32)) for n in ('cap', 'beanie', 'flat_cap', 'fez', 'helmet', 'police_cap', 'captain', 'chef', 'sun_hat', 'hard_hat')],
]
SKIN = {'head': (1750, 360, 60), 'eyes': (112, 28, 0), 'mouth': (50, 0, 0), 'arms': (300, 90, 20), 'hands': (760, 110, 20), 'legs': (320, 90, 24)}

def _file(kind: str, name: str) -> str:
    os.makedirs(f'{mh.CACHE}/{kind}', exist_ok=True)
    return f'{mh.CACHE}/{kind}/{name}.pkl'


def cached(kind: str, name: str, make, fresh: bool = False):
    path = _file(kind, name)
    if os.path.exists(path) and not fresh:
        with open(path, 'rb') as f:
            return pickle.load(f)
    out = make()
    with open(path, 'wb') as f:
        pickle.dump(out, f)
    return out


def piece(spec: Spec, fresh: bool = False) -> Piece:
    return cached('piece', spec.name, lambda: getattr(importlib.import_module(f'garments.{spec.module}'), spec.name)(spec.sex), fresh)


def _body(sex: str) -> tuple[np.ndarray, np.ndarray]:
    return shapes.all_shapes()[0][REFERENCE[sex]], mesh.triangles(mh.base().groups['body'])


def finish(spec: Spec) -> tuple[levels.Part, np.ndarray | None]:
    s = piece(spec)
    ref = REFERENCE[spec.sex]
    v, t = _body(spec.sex)
    n = s.normals()
    seen = visibility(s.x, n, [(v, t), (s.x, s.t)], 60, 700)
    part = levels.make(spec.name, s, spec.counts, spec.tile)
    everywhere = fit.fit(s, ref, spec.soft, spec.hold)
    k = part.source
    part.data = {'x': everywhere[:, k], 'w': s.v['w'][k], 'blush': s.v['blush'][k], 'shade': np.ones(len(k)) if spec.tile else np.clip(s.v['shade'][k] * (0.35 + 0.65 * seen[k]) * 0.8, 0, 1) / 0.8}
    if spec.module in ('hair', 'hats') or spec.name == 'glasses':
        cage = fit.cage(ref)
        # Rigid things follow the skin they touch as a whole, hair and beards point by point.
        moved = cage.shift(s.v['p'][k], s.v['w'][k], everything())
        if spec.name == 'glasses':
            moved = np.broadcast_to(moved[np.abs(s.x[k][:, 0]) < 0.02].mean(0), moved.shape).copy()
        part.data['morph'] = moved
    picture = bake.tile(part, s, seen, spec.tile, getattr(paint, spec.name, None)) if spec.tile else None
    return part, picture


def skins() -> tuple[dict[str, levels.Part], tuple[np.ndarray, np.ndarray, np.ndarray]]:
    pieces = {name: getattr(skin, name)() for name in SKIN}
    parts = {}
    eye = skull('male').eye
    for name, s in pieces.items():
        detail = None
        if name == 'head':
            q = s.x - eye
            front = (q[:, 2] < 0.03) & (q[:, 1] > -0.12) & (q[:, 1] < 0.05)
            bump = lambda x, y, wide: np.exp(-(np.hypot((np.abs(q[:, 0]) - x) / wide, q[:, 1] - y) / 0.012) ** 2)
            detail = 1 + 1.5 * front + 3 * bump(0, -0.0685, 1.8) + 3 * bump(0.033, 0, 1.6)
        p = levels.make(name, s, SKIN[name], 0, detail)
        p.baked = name == 'head'
        k = p.source
        p.data = {'x': s.v['all'][k].reshape(len(k), 18, 3).transpose(1, 0, 2), 'w': s.v['w'][k], 'blush': s.v['blush'][k], 'shade': np.ones(len(k)) if name == 'head' else s.v['shade'][k]}
        if name in ('head', 'eyes', 'mouth'):
            p.data['morph'] = s.v['morph'][k].reshape(len(k), -1, 3)
        parts[name] = p
    return parts, face.layers(parts['head'], pieces['head'], pieces['eyes'])
