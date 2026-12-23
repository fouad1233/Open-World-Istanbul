"""Reads the MakeHuman core assets (CC0): base mesh, morph targets, rig weights. Pure data access, no modelling.

Everything leaves this module in game space: metres, +X right, +Y up, the person looks to -Z, own left at -X.
"""
from __future__ import annotations

import gzip
import json
import os
from dataclasses import dataclass, field
from functools import lru_cache

import numpy as np

SOURCE = os.environ.get('OWI_HUMAN_SOURCE', '/tmp/claude-0/s/772321311454/scratchpad/human/archive/data')
CACHE = os.environ.get('OWI_HUMAN_CACHE', '/tmp/claude-0/s/772321311454/scratchpad/person-body/cache')
# Source: decimetres, looking to +Z. Half a turn around Y brings it to -Z without mirroring.
TO_GAME = np.array([-0.1, 0.1, -0.1])


@dataclass
class Base:
    v: np.ndarray                                   # (19158, 3)
    vt: np.ndarray
    groups: dict[str, np.ndarray] = field(default_factory=dict)      # name -> (faces, 4) vertex indices
    groups_uv: dict[str, np.ndarray] = field(default_factory=dict)   # name -> (faces, 4) uv indices


@lru_cache(maxsize=1)
def base() -> Base:
    v, vt, faces, faces_uv, cur = [], [], {}, {}, ''
    with open(f'{SOURCE}/3dobjs/base.obj') as f:
        for line in f:
            p = line.split()
            if not p:
                continue
            if p[0] == 'v':
                v.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt':
                vt.append([float(x) for x in p[1:3]])
            elif p[0] == 'g':
                cur = p[1]
                faces.setdefault(cur, [])
                faces_uv.setdefault(cur, [])
            elif p[0] == 'f':
                q = [c.split('/') for c in p[1:]]
                faces[cur].append([int(c[0]) - 1 for c in q])
                faces_uv[cur].append([int(c[1]) - 1 if len(c) > 1 and c[1] else -1 for c in q])
    return Base(np.array(v) * TO_GAME, np.array(vt),
                {k: np.array(x, dtype=np.int32) for k, x in faces.items()},
                {k: np.array(x, dtype=np.int32) for k, x in faces_uv.items()})


@lru_cache(maxsize=None)
def target(name: str) -> np.ndarray:
    """Dense displacement (19158, 3) of one morph target, for example `nose/nose-hump-incr`."""
    os.makedirs(f'{CACHE}/targets', exist_ok=True)
    cached = f'{CACHE}/targets/{name.replace("/", "__")}.npy'
    if os.path.exists(cached):
        return np.load(cached)
    out = np.zeros((19158, 3), dtype=np.float32)
    with gzip.open(f'{SOURCE}/targets/{name}.target.gz', 'rt') as f:
        for line in f:
            p = line.split()
            if len(p) == 4 and not line.startswith('#'):
                out[int(p[0])] = [float(p[1]), float(p[2]), float(p[3])]
    out *= TO_GAME.astype(np.float32)
    np.save(cached, out)
    return out


def rig(name: str) -> dict:
    with open(f'{SOURCE}/rigs/standard/rig.{name}.json') as f:
        r = json.load(f)
    return r.get('bones', r)


@lru_cache(maxsize=None)
def rig_weights(name: str) -> dict[str, np.ndarray]:
    with open(f'{SOURCE}/rigs/standard/weights.{name}.json') as f:
        raw = json.load(f)['weights']
    out = {}
    for bone, pairs in raw.items():
        w = np.zeros(19158, dtype=np.float32)
        for i, x in pairs:
            w[i] = x
        out[bone] = w
    return out


def joint(v: np.ndarray, name: str) -> np.ndarray:
    """Centre of a `joint-*` helper cube for a morphed vertex array."""
    return v[np.unique(base().groups[f'joint-{name}'])].mean(0)
