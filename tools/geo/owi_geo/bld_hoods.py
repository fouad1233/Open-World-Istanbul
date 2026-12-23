"""Neighbourhoods (mahalle, admin level 8) with their municipality (ilçe, level 6)."""
from __future__ import annotations

import numpy as np
import shapely

OPEN_WATER = {"municipality": "", "name": ""}


def neighbourhoods(admin: list[dict]) -> tuple[list[dict], list[tuple[int, object]]]:
    """
    -> (list for the game, [(index, polygon)]). Entry 0 is open water. Names stay as mapped ("Cihangir Mahallesi"):
    `worlds/<id>/pieces.json` refers to them. Islands have several polygons per
    neighbourhood, and four neighbourhoods are relations of the same name in different municipalities.
    """
    towns = [a for a in admin if a["level"] == 6 and a["name"]]
    tree = shapely.STRtree([a["poly"] for a in towns])
    rows, areas, index = [dict(OPEN_WATER)], [], {}
    named = sorted((a for a in admin if a["level"] == 8 and a["name"]), key=lambda a: (a["id"], a["poly"].bounds))
    for a in named:
        # Nearest instead of inside: the islet of the Maiden's Tower lies outside every municipality.
        town = towns[tree.nearest(a["poly"].representative_point())]["name"]
        key = (town, a["name"])
        if key not in index:
            index[key] = len(rows)
            rows.append({"municipality": town, "name": a["name"]})
        areas.append((index[key], a["poly"]))
    return rows, areas


def assign(points: np.ndarray, areas: list[tuple[int, object]], reach: float = 400.0) -> np.ndarray:
    """Index of the neighbourhood of every point; buildings on piers take the nearest one."""
    ids = np.array([i for i, _ in areas], np.uint16)
    tree = shapely.STRtree([p for _, p in areas])
    geoms = shapely.points(points)
    out = np.zeros(len(points), np.uint16)
    q, t = tree.query(geoms, predicate="intersects")
    out[q[::-1]] = ids[t[::-1]]
    rest = np.flatnonzero(out == 0)
    if len(rest):
        (q, t), d = tree.query_nearest(geoms[rest], max_distance=reach, return_distance=True, all_matches=False)
        out[rest[q]] = ids[t]
    return out
