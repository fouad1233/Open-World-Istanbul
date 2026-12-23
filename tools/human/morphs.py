"""The axes along which faces differ."""
from __future__ import annotations

import os
from functools import lru_cache

import numpy as np

import mh
import shapes
from piece import smoothstep

# Faces: every axis runs from -1 to 1. `l|r` pairs move together.
MORPHS = {
    'nose-hump': 'nose/nose-hump', 'nose-curve': 'nose/nose-curve-concave:nose/nose-curve-convex', 'nose-wide': 'nose/nose-scale-horiz', 'nose-long': 'nose/nose-scale-vert',
    'nose-deep': 'nose/nose-scale-depth', 'nose-tip': 'nose/nose-point-down:nose/nose-point-up', 'nose-bridge': 'nose/nose-width1', 'nostrils': 'nose/nose-flaring',
    'cheek-bones': 'cheek/*-cheek-bones', 'cheek-volume': 'cheek/*-cheek-volume', 'cheek-inner': 'cheek/*-cheek-inner',
    'chin-wide': 'chin/chin-width', 'chin-tall': 'chin/chin-height', 'chin-forward': 'chin/chin-prominent', 'jaw': 'chin/chin-bones', 'jaw-forward': 'chin/chin-prognathism',
    'mouth-wide': 'mouth/mouth-scale-horiz', 'lip-upper': 'mouth/mouth-upperlip-volume', 'lip-lower': 'mouth/mouth-lowerlip-volume', 'mouth-height': 'mouth/mouth-trans-down:mouth/mouth-trans-up',
    'mouth-corners': 'mouth/mouth-angles-down:mouth/mouth-angles-up',
    'eye-size': 'eyes/*-eye-scale', 'eye-tilt': 'eyes/*-eye-corner2-down:eyes/*-eye-corner2-up', 'eye-open': 'eyes/*-eye-height2', 'eye-apart': 'eyes/*-eye-trans-in:eyes/*-eye-trans-out',
    'eye-bag': 'eyes/*-eye-bag', 'brow-height': 'eyebrows/eyebrows-trans-down:eyebrows/eyebrows-trans-up', 'brow-angle': 'eyebrows/eyebrows-angle-down:eyebrows/eyebrows-angle-up',
    'brow-ridge': 'eyebrows/eyebrows-trans-backward:eyebrows/eyebrows-trans-forward',
    'head-wide': 'head/head-scale-horiz', 'head-long': 'head/head-scale-vert', 'head-fat': 'head/head-fat', 'head-square': 'head/head-oval:head/head-square',
    'ear-size': 'ears/*-ear-scale', 'ear-wing': 'ears/*-ear-wing', 'african': 'macrodetails/caucasian-%-young:macrodetails/african-%-young', 'asian': 'macrodetails/caucasian-%-young:macrodetails/asian-%-young',
}


def morph(name: str) -> np.ndarray:
    """Displacement (19158, 3) of the source mesh for +1; -1 is its mirror."""
    spec = MORPHS[name]
    low, high = spec.split(':') if ':' in spec else (f'{spec}-decr', f'{spec}-incr')
    out = np.zeros((19158, 3))
    names = [('l', ''), ('r', '')] if '*' in spec else [('', '')]
    if '%' in spec:
        for sex in ('male', 'female'):
            out += 0.5 * (mh.target(high.replace('%', sex)) - mh.target(low.replace('%', sex)))
    else:
        for side, _ in names:
            out += 0.5 * (mh.target(high.replace('*', side)) - mh.target(low.replace('*', side)))
    # Nothing below the throat moves.
    v = shapes.all_shapes()[0][shapes.MALE]
    if '%' in spec:
        # These targets also move and scale the whole figure; keep only the change of form.
        head = np.nonzero(v[:13380, 1] > 1.53)[0]
        a, b = v[head], v[head] + out[head]
        ca, cb = a.mean(0), b.mean(0)
        size = ((a - ca) * (b - cb)).sum() / ((a - ca) ** 2).sum()
        out = (v + out - cb) / size + ca - v
    return out * smoothstep(1.47, 1.53, v[:, 1])[:, None]


@lru_cache(maxsize=1)
def everything() -> np.ndarray:
    """(19158, morphs, 3)"""
    path = f'{mh.CACHE}/morphs.npy'
    if os.path.exists(path) and os.path.getmtime(path) > os.path.getmtime(__file__):
        return np.load(path)
    out = np.stack([morph(m) for m in MORPHS], 1).astype(np.float32)
    np.save(path, out)
    return out
