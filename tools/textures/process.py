"""Turns raw texture maps into one array layer: tintable albedo, roughness factor, normal, occlusion, height."""
from __future__ import annotations

import numpy as np
from scipy import ndimage

SIZE = 1024
#: Reliefs and blurs below are written in pixels of a 512 px layer.
K = SIZE // 512
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)
Layer = dict[str, np.ndarray]


def blur(a: np.ndarray, sigma: float) -> np.ndarray:
    """Gaussian that wraps around the tile."""
    s = (sigma, sigma, 0) if a.ndim == 3 else sigma
    return ndimage.gaussian_filter(a, s, mode='wrap')


def fit(a: np.ndarray, size: int = SIZE) -> np.ndarray:
    """Repeats a 2:1 map to a square, then averages down (or interpolates up) without breaking the wrap."""
    h, w = a.shape[:2]
    if h < w:
        a = np.concatenate([a] * (w // h))
    elif w < h:
        a = np.concatenate([a] * (h // w), axis=1)
    n = a.shape[0]
    if n % size == 0:
        k = n // size
        return a.reshape(size, k, size, k, *a.shape[2:]).mean((1, 3))
    at = (np.arange(size) + 0.5) * n / size - 0.5
    grid = np.meshgrid(at, at, indexing='ij')
    if a.ndim == 2:
        return ndimage.map_coordinates(a, grid, order=1, mode='grid-wrap')
    return np.stack([ndimage.map_coordinates(a[..., c], grid, order=1, mode='grid-wrap') for c in range(a.shape[2])], -1)


def stretch(a: np.ndarray, low: float = 1, high: float = 99) -> np.ndarray:
    lo, hi = np.percentile(a, [low, high])
    return np.clip((a - lo) / max(hi - lo, 1e-6), 0, 1)


def normal_from_height(height: np.ndarray, depth: float) -> np.ndarray:
    """xy of the OpenGL normal. `depth` = relief in pixels: height 1 rises this many pixels."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * depth
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * 0.5 * depth
    n = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx * n, -dy * n], -1)


def occlusion(height: np.ndarray, strength: float = 1) -> np.ndarray:
    """Cheap ambient occlusion: how far a point lies under its surroundings, at two scales."""
    dark = np.maximum(blur(height, 3 * K) - height, 0) * 2.2 + np.maximum(blur(height, 10 * K) - height, 0) * 1.2
    return np.clip(1 - dark * strength, 0.15, 1)


def tintable(color: np.ndarray, chroma: float, contrast: float, flatten: float) -> np.ndarray:
    """Albedo relative to its mean, so the material table's tint becomes the average colour of the surface."""
    if flatten > 0:
        color = color * (1 - flatten + flatten * color.mean((0, 1)) / np.maximum(blur(color, color.shape[0] / 7), 1e-4))
    ratio = color / np.maximum(color.mean((0, 1)), 1e-4)
    grey = (ratio @ LUMA)[..., None]
    ratio = np.maximum(grey + (ratio - grey) * chroma, 1e-3) ** contrast
    return ratio / ratio.mean((0, 1))


def make_layer(maps: Layer, *, neutral: bool = True, chroma: float = 0.6, contrast: float = 1, flatten: float = 0.5,
               bump: float = 1, rough: float = 0.9, rough_contrast: float = 1, ao: float = 1, relief: float = 0,
               polish: float = 0, grit: float = 0, cross: bool = False) -> Layer:
    """
    `neutral`: tintable (mean albedo 1), otherwise the colours of the picture stay.
    `flatten` removes blotches larger than a seventh of the tile; they are what betrays the repetition.
    `relief` levels the height and adds normals from it, for scans whose joints are too shallow to see.
    `polish`: feet and tyres have made the highest points this much smoother. `grit` adds sand grains to scans that are too soft from close by.
    `cross` lays the scan over itself turned by 90 degrees: takes the brush direction out of it, so it fits floors as well as walls.
    """
    m = {k: fit(v) for k, v in maps.items()}
    if cross:
        m = {k: v if k == 'normal' else (v + v.swapaxes(0, 1)) / 2 for k, v in m.items()}
    height = stretch(m['height']) if 'height' in m else np.full((SIZE, SIZE), 0.5, np.float32)
    normal = (m['normal'][..., :2] * 2 - 1) if 'normal' in m else normal_from_height(height, 6 * K)
    if relief:
        height = stretch(height - blur(height, SIZE / 24))
        normal = normal + normal_from_height(height, relief * K)
    color = m['color']
    if grit:
        speck = np.random.default_rng(1453).standard_normal((SIZE, SIZE)).astype(np.float32)
        speck = blur(speck, 0.8) - blur(speck, 2.2)
        speck = np.clip(speck / speck.std(), -2.5, 2.5) * grit
        color = color * (1 + speck[..., None])
        normal = normal + normal_from_height(speck, 1.6)
    normal = normal - normal.mean((0, 1))
    r = m.get('rough', np.ones((SIZE, SIZE), np.float32))
    top = np.clip((height - 0.45) / 0.4, 0, 1)
    shade = m['ao'] if 'ao' in m else occlusion(height, 0.8)
    return {
        'albedo': tintable(color, chroma, contrast, flatten) if neutral else color,
        'rough': np.clip(rough * (np.maximum(r, 0.02) / max(r.mean(), 0.02)) ** rough_contrast * (1 - polish * top), 0, 1),
        'normal': np.clip(normal * bump, -1, 1),
        'ao': np.clip(shade / max(np.percentile(shade, 90), 0.05), 0, 1) ** ao,
        'height': height,
    }
