"""Mapped entrances and street addresses, read straight from the map file: `extract.py` does not keep them."""
from __future__ import annotations

import numpy as np
import osmium

from .config import CACHE, to_local

# How sure a node of this kind is the main door; kinds that are not listed are side exits.
_WEIGHT = {"main": 2.0, "yes": 1.0, "home": 1.0, "staircase": 1.0, "entrance": 1.0, "shop": 0.7, "office": 0.7, "secondary": 0.4}


def fold(name: str) -> str:
    """Street names for comparing: 'İstiklal Caddesi' = 'istiklâl cad.'"""
    v = name.replace("I", "ı").replace("İ", "i").lower().replace("â", "a").replace("î", "i").replace("û", "u").replace(".", " ")
    words = [{"cad": "caddesi", "cd": "caddesi", "sok": "sokak", "sk": "sokak", "sokağı": "sokak", "blv": "bulvarı"}.get(w, w) for w in v.split()]
    return " ".join(words)


def entrances_and_addresses() -> tuple[np.ndarray, np.ndarray, dict[str, str]]:
    """-> entrance points (n, 2), their weights, building id -> folded street name."""
    points, weights, streets = [], [], {}
    for o in osmium.FileProcessor(str(CACHE / "world.osm.pbf")).with_filter(osmium.filter.KeyFilter("entrance", "addr:street")):
        if o.is_node():
            w = _WEIGHT.get(o.tags.get("entrance", ""), 0.0)
            if w:
                points.append((o.location.lon, o.location.lat))
                weights.append(w)
        elif o.tags.get("building", "no") != "no" and "addr:street" in o.tags:
            streets[f"{'w' if o.is_way() else 'r'}{o.id}"] = fold(o.tags["addr:street"])
    a = np.array(points).reshape(-1, 2)
    x, z = to_local(a[:, 0], a[:, 1])
    return np.column_stack([x, z]), np.array(weights), streets
