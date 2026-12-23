"""Downloads CC0 texture sets into a scratch cache and opens them as linear float maps."""
from __future__ import annotations

import io
import json
import os
import tempfile
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

CACHE = Path(os.environ.get('OWI_TEXTURE_CACHE', Path(tempfile.gettempdir()) / 'owi-textures'))
AGENT = {'User-Agent': 'texture-builder/1.0'}
Image.MAX_IMAGE_PIXELS = None


def _download(url: str, target: Path) -> Path:
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as r:
            data = r.read()
        part = target.with_suffix('.part')
        part.write_bytes(data)
        part.rename(target)
    return target


def to_linear(srgb: np.ndarray) -> np.ndarray:
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def to_srgb(linear: np.ndarray) -> np.ndarray:
    v = np.clip(linear, 0, 1)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


def _open(data: bytes, grey: bool) -> np.ndarray:
    im = Image.open(io.BytesIO(data))
    if im.mode.startswith('I'):
        return np.asarray(im, np.float32) / 65535
    return np.asarray(im.convert('L' if grey else 'RGB'), np.float32) / 255


def ambientcg(asset: str, resolution: str = '1K') -> dict[str, np.ndarray]:
    """Maps of an ambientCG asset: color (linear), normal, rough, ao, height, opacity; only those that exist."""
    path = _download(f'https://ambientcg.com/get?file={asset}_{resolution}-JPG.zip', CACHE / 'ambientcg' / f'{asset}_{resolution}.zip')
    names = {'color': '_Color.', 'normal': '_NormalGL.', 'rough': '_Roughness.', 'ao': '_AmbientOcclusion.', 'height': '_Displacement.', 'opacity': '_Opacity.', 'metal': '_Metalness.'}
    maps = {}
    with zipfile.ZipFile(path) as z:
        for key, mark in names.items():
            hit = next((n for n in z.namelist() if mark in n), None)
            if hit:
                maps[key] = _open(z.read(hit), key not in ('color', 'normal'))
    maps['color'] = to_linear(maps['color'])
    return maps


def polyhaven(asset: str, resolution: str = '1k') -> dict[str, np.ndarray]:
    """The same maps for a Poly Haven texture."""
    index = json.loads(_download(f'https://api.polyhaven.com/files/{asset}', CACHE / 'polyhaven' / f'{asset}.json').read_text())
    names = {'color': ('Diffuse', 'diff_png', 'Color'), 'normal': ('nor_gl',), 'rough': ('Rough',), 'ao': ('AO',), 'height': ('Displacement',)}
    maps = {}
    for key, options in names.items():
        entry = next((index[o] for o in options if o in index), None)
        if entry:
            url = entry[resolution]['jpg']['url']
            maps[key] = _open(_download(url, CACHE / 'polyhaven' / url.rsplit('/', 1)[1]).read_bytes(), key not in ('color', 'normal'))
    maps['color'] = to_linear(maps['color'])
    return maps


def open_source(source: str) -> dict[str, np.ndarray]:
    """`acg:Bricks093` or `ph:clay_roof_tiles_02`; an optional `@2K` picks the resolution."""
    kind, _, name = source.partition(':')
    name, _, resolution = name.partition('@')
    if kind == 'acg':
        return ambientcg(name, resolution or '1K')
    if kind == 'ph':
        return polyhaven(name, (resolution or '1K').lower())
    raise ValueError(f'Unknown texture source "{source}"; use acg:<id> or ph:<id>')


def source_url(source: str) -> str:
    kind, _, name = source.partition(':')
    name = name.partition('@')[0]
    return f'https://ambientcg.com/view?id={name}' if kind == 'acg' else f'https://polyhaven.com/a/{name}'
