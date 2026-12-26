"""Writes public/characters: people.bin.gz (all geometry) and people-<n>.webp (texture layers).

people.bin: 'OWIP', u32 length of the JSON head, JSON, padding to 4, body. Arrays are stored column by column as zigzag differences, low bytes before high bytes.
A picture holds one RGBA layer of 1024 x 1024 as four grey tiles: R G / B A. Grey keeps full resolution and never mixes channels.
"""
from __future__ import annotations

import gzip
import json
import os

import meshoptimizer as opt
import numpy as np
from PIL import Image

import shapes
import stack
from levels import Part
from morphs import MORPHS
from piece import SLOTS

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/characters')
LAYER = 1024
STRANDS = 3           # layer of the hair strands; 0 and 1 are young and old faces, 2 their masks
FIRST_TILE = 4
PLAIN = 255           # no texture
POSITION = 5.2 / 65535   # half of the range: differences need the other half
COMPONENTS = 11


class Body:
    def __init__(self) -> None:
        self.data = bytearray()

    def add(self, a: np.ndarray, size: int) -> list[int]:
        """Integer array (rows, columns) -> [offset, rows, columns, bytes per value]."""
        a = np.asarray(a, np.int64)
        a = a.reshape(len(a), -1)
        d = np.diff(a, axis=0, prepend=0)
        z = np.where(d < 0, -2 * d - 1, 2 * d).T.ravel()
        limit = 1 << (8 * size)
        assert z.max(initial=0) < limit, (z.max(), size)
        at = len(self.data)
        for k in range(size):
            self.data += ((z >> (8 * k)) & 255).astype(np.uint8).tobytes()
        return [at, a.shape[0], a.shape[1], size]


def _reorder(p: Part) -> np.ndarray:
    """Vertex order of first use after sorting the triangles for the vertex cache."""
    n = len(p.source)
    for i, t in enumerate(p.levels):
        if not len(t):
            continue
        # Triangles stay grouped by zone, so hidden zones are cut out as ranges.
        order = np.argsort(p.zones[i], kind='stable')
        t, z = t[order], p.zones[i][order]
        parts = []
        for k in np.unique(z):
            q = np.ascontiguousarray(t[z == k].ravel(), np.uint32)
            out = np.zeros_like(q)
            opt.optimize_vertex_cache(out, q, q.size, n)
            parts.append(out.reshape(-1, 3).astype(np.int64))
        p.levels[i], p.zones[i] = np.concatenate(parts), z
    used = np.concatenate([l.ravel() for l in p.levels])
    _, first = np.unique(used, return_index=True)
    return used[np.sort(first)]


def strands() -> np.ndarray:
    """Hair, tiling in both directions: u across, v along the strands. The last channel says which strand lies on top; it is spread evenly over 0..1, so a threshold of 0.3 leaves 70 % of the hair."""
    n = LAYER
    rng = np.random.default_rng(12)
    v, u = np.mgrid[0:n, 0:n] / n
    bend = lambda k: sum(rng.uniform(-1, 1) * np.sin(2 * np.pi * (v * f + rng.uniform())) / f for f in (1, 2, 3)) * k
    height, tint = np.zeros((n, n)), np.zeros((n, n))
    # Locks, bundles, single hairs. Each family wanders in its own way, so hairs cross.
    for count, weight, sway in ((22, 0.55, 0.016), (70, 0.6, 0.012), (190, 0.8, 0.008), (330, 0.9, 0.005), (330, 0.7, 0.011)):
        offsets, level, tone = rng.uniform(-0.4, 0.4, count), rng.uniform(0.2, 1, count), rng.uniform(-1, 1, count)
        x = (u + bend(sway)) % 1 * count
        i = np.floor(x).astype(int)
        best, colour = np.zeros((n, n)), np.zeros((n, n))
        for step in (-1, 0, 1):
            j = (i + step) % count
            c = i + step + 0.5 + offsets[j]
            fade = 0.7 + 0.3 * np.sin(2 * np.pi * (v * rng.integers(1, 3) + offsets[j] * 7))
            here = np.clip(1 - np.abs(x - c) / 0.75, 0, 1) ** 0.6 * level[j] * fade
            colour = np.where(here > best, tone[j], colour)
            best = np.maximum(best, here)
        height += weight * best
        tint += 0.5 * weight * colour * (best > 0.1)
    height = np.argsort(np.argsort(height.ravel())).reshape(n, n) / (n * n - 1)
    slope = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 1.1
    nx = -slope / np.sqrt(1 + slope ** 2)
    shade = (0.62 + 0.5 * height) * (1 + 0.12 * tint)
    return np.round(np.stack([nx * 0.5 + 0.5, np.full((n, n), 0.5), np.clip(shade * 0.8, 0, 1), height], -1) * 255).astype(np.uint8)


def save_layer(a: np.ndarray, i: int) -> int:
    """Writes `people-<i>.webp`; returns its size in bytes."""
    path = os.path.join(OUT, f'people-{i}.webp')
    Image.fromarray(np.concatenate([np.concatenate([a[..., 0], a[..., 1]], 1), np.concatenate([a[..., 2], a[..., 3]], 1)], 0)).save(path, quality=84 if i < FIRST_TILE else 80, method=5)
    return os.path.getsize(path)


def entry(body: Body, p: Part, o: np.ndarray, m: np.ndarray, b: np.ndarray, uv: np.ndarray, layer: int, over: list[stack.Cover]) -> dict:
    """One part in the file. o: order of the vertices, m: mean of all bodies, b: (components, n, 3) what the bodies add."""
    n = len(o)
    inverse = np.full(len(p.source), -1)
    inverse[o] = np.arange(n)
    scale = np.abs(b).reshape(COMPONENTS, -1).max(1) / 16383 + 1e-12
    uv_scale = np.abs(uv).max() / 16383 + 1e-12
    w = p.data['w'][o]
    joints = np.argsort(-w, axis=1, kind='stable')[:, :4]
    k = np.take_along_axis(w, joints, 1)
    k /= k.sum(1, keepdims=True)
    q = np.floor(k * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    joints = np.where(q > 0, joints, 0)
    weld = inverse[p.weld[o]]
    # The first vertex of a place may have been dropped with its triangles.
    bad = weld < 0
    if bad.any():
        groups: dict[int, int] = {}
        for i in np.nonzero(bad)[0]:
            weld[i] = groups.setdefault(int(p.weld[o[i]]), int(i))
    out = {'n': n, 'layer': layer, 'position': body.add(np.round(m / POSITION), 2), 'shift': body.add(np.round(b / scale[:, None, None]).transpose(1, 0, 2).reshape(n, -1), 2), 'shiftScale': scale.tolist(),
             'uv': body.add(np.round(uv / uv_scale), 2), 'uvScale': float(uv_scale), 'weld': body.add(weld, 2), 'joint': body.add(joints, 1 if joints.max() * 2 < 256 else 2), 'weight': body.add(q, 2),
             'tone': body.add(np.round(np.stack([np.clip(p.data['shade'][o] * 0.8, 0, 1) * 255, np.clip(p.data['blush'][o], 0, 1) * 255, p.slot[o]], 1)), 2), 'level': []}
    for t, z in zip(p.levels, p.zones):
        zones = [[int(k) & 15, int(k) >> 4, int((z == k).sum())] for k in np.unique(z)] if len(z) else []
        out['level'].append({'index': body.add(inverse[t].reshape(-1, 1), 2) if len(t) else None, 'zones': zones})
    if 'morph' in p.data:
        out['morph'] = []
        for i in range(len(MORPHS)):
            a = p.data['morph'][o, i]
            top = np.abs(a).max()
            if top > 0.0004:
                out['morph'].append([i, float(top / 127), body.add(np.round(a / top * 127), 2)])
    out['under'] = []
    for cover in over:
        a = cover.shift[o]
        top = np.abs(a).max()
        out['under'].append([cover.outer, float(top / 127), body.add(np.round(a / top * 127), 2) if top > 0.0005 else None])
    return out


def container(head: dict, body: Body) -> bytes:
    text = json.dumps(head, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    return gzip.compress(b'OWIP' + len(text).to_bytes(4, 'little') + text + bytes(body.data), 9, mtime=0)


def write(garments: dict[str, tuple[Part, np.ndarray | None]], skins: tuple[dict[str, Part], tuple[np.ndarray, ...]]) -> None:
    os.makedirs(OUT, exist_ok=True)
    skin_parts, faces = skins
    layers = [*faces, strands()]
    tiles = [(name, picture) for name, (_, picture) in garments.items() if picture is not None]
    place = {}
    for i, (name, picture) in enumerate(tiles):
        size = picture.shape[0]
        per = LAYER // size
        slot = i % (per * per)
        if slot == 0:
            layers.append(np.zeros((LAYER, LAYER, 4), np.uint8))
        y, x = slot // per * size, slot % per * size
        layers[-1][y:y + size, x:x + size] = picture
        place[name] = (len(layers) - 1, x / LAYER, y / LAYER, size / LAYER)

    parts = {**{k: (p, None) for k, p in skin_parts.items()}, **garments}
    over = stack.covers({k: p for k, (p, _) in parts.items()})
    for name, above in over.items():
        stack.mark(parts[name][0], above)
    order = {name: _reorder(p) for name, (p, _) in parts.items()}
    everything = np.concatenate([p.data['x'][:, order[name]] for name, (p, _) in parts.items()], 1).astype(np.float64)
    mean = everything.mean(0)
    d = (everything - mean).reshape(18, -1)
    value, vector = np.linalg.eigh(d @ d.T)
    # Coefficients of the 18 bodies in the most useful directions.
    c = vector[:, ::-1][:, :COMPONENTS]
    basis = (c.T @ d).reshape(COMPONENTS, -1, 3)
    error = np.linalg.norm((c @ basis.reshape(COMPONENTS, -1)).reshape(18, -1, 3) + mean - everything, axis=2)
    print(f'{COMPONENTS} body components: error mean {error.mean() * 1000:.2f} mm, 99.9 % {np.quantile(error, 0.999) * 1000:.2f} mm, max {error.max() * 1000:.2f} mm')

    body, table, at, total = Body(), {}, 0, np.zeros(3, int)
    for name, (p, picture) in parts.items():
        o = order[name]
        n = len(o)
        m, b = mean[at:at + n], basis[:, at:at + n]
        at += n
        uv = p.uv[o].copy()
        layer = PLAIN
        if name in place:
            layer, x, y, size = place[name]
            uv = uv * size + [x, y]
        elif name == 'head':
            layer = 0
        elif p.slot[0] in (SLOTS.index('hair'), SLOTS.index('brow')):
            layer = STRANDS
        table[name] = entry(body, p, o, m, b, uv, layer, over.get(name, []))
        total += [len(t) for t in p.levels]
    head = {'position': POSITION, 'components': COMPONENTS, 'shapes': ['/'.join(s) for s in shapes.SHAPES], 'coefficients': np.round(c, 7).tolist(), 'joints': np.round(shapes.all_shapes()[1], 5).reshape(18, -1).tolist(),
            'bind': [np.round(shapes.BIND[b], 7).ravel().tolist() for b, _ in shapes.BONES], 'morphs': list(MORPHS), 'layers': len(layers), 'strands': STRANDS, 'plain': PLAIN, 'parts': table}
    data = container(head, body)
    path = os.path.join(OUT, 'people.bin.gz')
    with open(path, 'wb') as f:
        f.write(data)
    size = os.path.getsize(path)
    print(f'{at} vertices, triangles per level {total.tolist()}, {size / 1e6:.2f} MB packed')
    for old in os.listdir(OUT):
        if old.startswith('people-') and old.endswith('.webp'):
            os.remove(os.path.join(OUT, old))
    pictures = 0
    for i, a in enumerate(layers):
        pictures += save_layer(a, i)
    print(f'{len(layers)} layers, {pictures / 1e6:.2f} MB pictures, {(size + pictures) / 1e6:.2f} MB in all')
