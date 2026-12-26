"""Writes layers to `public/textures/<size>/<id>.webp`; `src/kit/render/surface-worker.ts` reads the same layout.

One square sheet of twice the layer size. WebP stores colour at half resolution, so everything that is not albedo
is written as grey tiles:

    albedo     | normal x
    -----------+-------------------
    fine plane | roughness | ao
               | half      | (empty)

`fine plane` is normal y and `half` is height. For leaf layers they swap places, because there height is the
opacity mask and needs the sharp tile.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

from fetch import to_srgb
from process import Layer, fit

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'textures'
#: Albedo is stored times this factor, which leaves room for highlights above the mean of a tintable layer.
ALBEDO_SCALE = 0.7


def sheet(layer: Layer, size: int, mask: bool) -> Image.Image:
    half = size // 2
    p = {k: fit(v, size) for k, v in layer.items()}
    nx, ny = (p['normal'][..., i] * 0.5 + 0.5 for i in (0, 1))
    fine, coarse = (p['height'], ny) if mask else (ny, p['height'])
    out = np.full((size * 2, size * 2, 3), 0.5, np.float32)
    out[:size, :size] = to_srgb(p['albedo'] * ALBEDO_SCALE)
    for plane, y, x, n in ((nx, 0, size, size), (fine, size, 0, size), (p['rough'], size, size, half),
                           (p['ao'], size, size + half, half), (coarse, size + half, size, half)):
        out[y:y + n, x:x + n] = fit(plane, n)[..., None]
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))


def write(name: str, layer: Layer, mask: bool, sharp: bool) -> int:
    """512 px for phones and for what nobody looks at closely, 1024 px on top for `sharp` layers. Returns the bytes."""
    total = 0
    for size, quality in ((512, 32), (1024, 50))[:2 if sharp else 1]:
        path = OUT / str(size) / f'{name}.webp'
        path.parent.mkdir(parents=True, exist_ok=True)
        sheet(layer, size, mask).save(path, 'WEBP', quality=quality, method=6)
        total += path.stat().st_size
    return total
