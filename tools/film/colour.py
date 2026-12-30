"""HDR picture of a phone (HLG or PQ, BT.2020) to sRGB in true colours."""
from __future__ import annotations

import numpy as np

# Linear BT.2020 to linear BT.709 primaries (ITU-R BT.2087).
TO_709 = np.array([[1.6605, -0.5876, -0.0728], [-0.1246, 1.1329, -0.0083], [-0.0182, -0.1006, 1.1187]], np.float32)
# Nits of the white of a normal screen inside an HDR signal (ITU-R BT.2408).
WHITE = 203.0
# Above this share of white the highlights are bent softly instead of clipped.
KNEE = 0.8


def hlg_nits(signal: np.ndarray) -> np.ndarray:
    """ITU-R BT.2100 HLG: signal 0..1 to nits on a 1000 nit screen (inverse OETF, then OOTF with gamma 1.2)."""
    a, b, c = 0.17883277, 0.28466892, 0.55991073
    scene = np.where(signal <= 0.5, signal * signal / 3, (np.exp((signal - c) / a) + b) / 12)
    luma = (scene * np.array([0.2627, 0.678, 0.0593], np.float32)).sum(-1, keepdims=True)
    return 1000 * scene * np.maximum(luma, 1e-6) ** 0.2


def pq_nits(signal: np.ndarray) -> np.ndarray:
    """SMPTE ST 2084: signal 0..1 to nits."""
    m1, m2, c1, c2, c3 = 0.1593017578125, 78.84375, 0.8359375, 18.8515625, 18.6875
    p = np.clip(signal, 0, 1) ** (1 / m2)
    return 10000 * (np.maximum(p - c1, 0) / (c2 - c3 * p)) ** (1 / m1)


def srgb(linear: np.ndarray) -> np.ndarray:
    return np.where(linear <= 0.0031308, 12.92 * linear, 1.055 * np.maximum(linear, 0.0031308) ** (1 / 2.4) - 0.055)


def to_srgb(picture: np.ndarray, transfer: str) -> np.ndarray:
    """`picture`: uint16 height x width x 3 as decoded, `transfer`: 'arib-std-b67' (HLG) or 'smpte2084' (PQ). Gives uint8."""
    signal = picture.astype(np.float32) / 65535
    nits = pq_nits(signal) if transfer == "smpte2084" else hlg_nits(signal)
    x = np.clip((nits / WHITE).astype(np.float32) @ TO_709.T, 0, None)
    top = x.max(-1, keepdims=True)
    bent = KNEE + (1 - KNEE) * (1 - np.exp(-(top - KNEE) / (1 - KNEE)))
    x = np.clip(x * np.where(top > KNEE, bent / np.maximum(top, 1e-6), 1), 0, 1)
    return (srgb(x) * 255 + 0.5).astype(np.uint8)
