"""python seams.py: last repair of `public/characters/people.bin.gz`, after `settle.ts`.

Two faults of the coarse levels, both seen as a black slit on somebody's back. Where a deep fold was left out there is a small hole: it is closed. And a few triangles reach across a seam of the unfolded cloth. Their texture coordinates then run through the dark inside of a hem. Such triangles get corners of their own that all point at one clean texel: they are plain, and nobody sees it from ten metres.
A second run finds nothing to do.
"""
from __future__ import annotations

import gzip
import json
import os

import numpy as np
from PIL import Image

import pack

# No cloth in the open is as dark as this; the second is the inside of a hem.
DARK, BLACK = 0.45, 0.3


def unpack(data: bytes, packed: list[int]) -> np.ndarray:
    at, rows, columns, size = packed
    n = rows * columns
    a = np.frombuffer(data[at:at + n * size], np.uint8).astype(np.int64)
    z = a[:n] + (a[n:] << 8 if size == 2 else 0)
    return np.cumsum(np.where(z & 1, -((z + 1) >> 1), z >> 1).reshape(columns, rows), 1).T


def wrong(shade: np.ndarray, uv: np.ndarray, x: np.ndarray, t: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Numbers of the bad triangles, and a clean place in the picture for each. shade: brightness of the layer, 1 = full."""
    size = len(shade)
    g = np.array([[a, b, 1 - a - b] for a in np.linspace(0.02, 0.96, 16) for b in np.linspace(0.02, 0.96, 16) if a + b < 0.99])
    q = np.einsum('kc,ncd->nkd', g, uv[t])
    texel = np.clip((q * size).astype(int), 0, size - 1)
    s = shade[texel[..., 1], texel[..., 0]]
    corner = x[t]
    area = np.linalg.norm(np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0]), axis=1) / 2
    c = uv[t]
    a, b = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]
    ratio = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2 / (area + 1e-12)
    usual = np.median(ratio[area > 1e-4])
    middle = np.median(s, 1)
    flat = ratio < usual * 1e-3
    dark = (area > 1e-4) & (((s < DARK).mean(1) > 0.1) | ((s < BLACK).sum(1) > 1)) & (middle > DARK + 0.05)
    bad = np.nonzero((dark | (area > 3e-4) & ((ratio > 3.5 * usual) | (ratio < 0.15 * usual))) & ~flat)[0]
    # The texel that is closest to what most of the triangle shows; at least as bright as cloth in the light of a street.
    best = np.abs(s[bad] - np.maximum(middle[bad], 0.75)[:, None]).argmin(1)
    return bad, q[bad, best]


def holes(t: np.ndarray, weld: np.ndarray, x: np.ndarray) -> list[tuple[np.ndarray, int]]:
    """Triangles that close every small hole, each with the number of a triangle next to it."""
    w = weld[t].reshape(-1, 3)
    edge = {(int(a), int(b)): i for i, f in enumerate(w) for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))}
    after: dict[int, tuple[int, int]] = {}
    twice = set()
    for (a, b), i in edge.items():
        if (b, a) not in edge and a != b:
            twice |= {a} if a in after else set()
            after[a] = (b, i)
    out, seen = [], set()
    for start in after:
        loop, i, near = [], start, 0
        while i in after and i not in seen and i not in twice:
            seen.add(i)
            loop.append(i)
            i, near = after[i]
        if not 3 <= len(loop) <= 9 or i != start:
            continue
        ring = x[loop]
        if np.linalg.norm(ring - np.roll(ring, 1, 0), axis=1).sum() < 0.3:
            out += [(np.array([loop[0], loop[k + 1], loop[k]]), near) for k in range(1, len(loop) - 1)]
    return out


def main() -> None:
    path = os.path.join(pack.OUT, 'people.bin.gz')
    with open(path, 'rb') as f:
        raw = gzip.decompress(f.read())
    length = int.from_bytes(raw[4:8], 'little')
    head, data, body = json.loads(raw[8:8 + length]), raw[8 + length:], pack.Body()
    pictures: dict[int, np.ndarray] = {}
    for name, p in head['parts'].items():
        rows = {k: unpack(data, p[k]) for k in ('position', 'shift', 'uv', 'weld', 'joint', 'weight', 'tone')}
        levels = [unpack(data, l['index']).reshape(-1, 3) if l['index'] else None for l in p['level']]
        more, places = [], []
        first = {int(v): i for i, v in reversed(list(enumerate(rows['weld'][:, 0])))}
        for level, l in enumerate(p['level']):
            if not level or levels[level] is None or not pack.FIRST_TILE <= p['layer'] < pack.PLAIN:
                continue
            t, ends = levels[level], np.cumsum([z[2] for z in l['zones']])
            closed = holes(t, rows['weld'][:, 0], rows['position'] * head['position'])
            for f, near in closed:
                zone = l['zones'][int(np.searchsorted(ends, near, side='right'))]
                l['zones'].append([zone[0], 0, 1])
            if closed:
                print(name, 'level', level, 'closes', len(closed))
                levels[level] = np.concatenate([t, [[first[int(v)] for v in f] for f, _ in closed]])
        if pack.FIRST_TILE <= p['layer'] < pack.PLAIN:
            if p['layer'] not in pictures:
                pictures[p['layer']] = np.asarray(Image.open(os.path.join(pack.OUT, f'people-{p["layer"]}.webp')).convert('L'))[pack.LAYER:, :pack.LAYER] / 204
            uv, x, n = rows['uv'] * p['uvScale'], rows['position'] * head['position'], p['n']
            for t in levels[1:]:
                if t is None:
                    continue
                bad, at = wrong(pictures[p['layer']], uv, x, t)
                more.append(t[bad].ravel())
                places.append(np.repeat(at, 3, 0))
                t[bad] = n + sum(len(m) for m in more[:-1]) + np.arange(len(bad) * 3).reshape(-1, 3)
        if sum(map(len, more)):
            source = np.concatenate(more)
            print(name, len(source) // 3, 'triangles across seams')
            rows = {k: np.concatenate([a, a[source]]) for k, a in rows.items()}
            rows['uv'][p['n']:] = np.round(np.concatenate(places) / p['uvScale'])
        else:
            source = np.zeros(0, int)
        size = {k: p[k][3] for k in rows}
        for k, a in rows.items():
            p[k] = body.add(a, size[k])
        p['n'] += len(source)
        for l, t in zip(p['level'], levels):
            if t is not None:
                l['index'] = body.add(t.reshape(-1, 1), 2)
        for entry in [*p['under'], *p.get('morph', [])]:
            if entry[2]:
                a = unpack(data, entry[2])
                entry[2] = body.add(np.concatenate([a, a[source]]), entry[2][3])
    with open(path, 'wb') as f:
        f.write(pack.container(head, body))
    print(os.path.getsize(path), 'bytes')


if __name__ == '__main__':
    main()
