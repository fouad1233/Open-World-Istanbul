"""What passes over what: vertical separation rules between bridges, roads, rails and underpasses."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import shapely

from . import roads as R
from .profile_net import BRIDGE, INSIDE, TUNNEL, Net

LID = 0.8  # slab over an underpass


@dataclass
class Crossings:
    """Upper surface at least `gap` above the lower one. Points are named by segment and position along it."""

    upper: np.ndarray  # first point of the upper segment
    lower: np.ndarray
    u: np.ndarray  # 0..1 along the upper segment
    v: np.ndarray
    gap: np.ndarray
    firm: np.ndarray  # weight factor: 1 = mapped crossing, less = one runs along above the other


def _facts(net: Net) -> dict[str, np.ndarray]:
    kind = np.array([w.get("kind", "") for w in net.ways])[net.of("way")]
    f = dict(layer=net.of("layer"), flags=net.of("flags"), drive=net.of("drive"), rail=net.of("rail"), half=net.of("half"), under=net.of("underpass"))
    f["thick"] = np.where(f["rail"], 1.4, np.where(f["drive"], 1.2, 0.5))
    f["room"] = np.where(f["rail"], np.where(kind == "tram", 5.2, 5.6), np.where(f["drive"], 5.2, 2.8))
    return f


def deck_thickness(net: Net) -> np.ndarray:
    return _facts(net)["thick"]


def find(net: Net) -> Crossings:
    f = _facts(net)
    a, b = net.pts[net.seg], net.pts[net.seg + 1]
    lines = shapely.linestrings(np.stack([a, b], 1))
    owner = net.seg_edge
    odd = np.flatnonzero(((f["layer"] != 0) | ((f["flags"] & (BRIDGE | TUNNEL)) > 0))[owner] & ((f["flags"] & INSIDE) == 0)[owner])
    tree = shapely.STRtree(lines)
    s, t = tree.query(lines[odd], predicate="crosses")
    s = odd[s]
    ok = f["layer"][owner[s]] != f["layer"][owner[t]]
    ok &= (f["flags"][owner[t]] & INSIDE) == 0
    s, t = s[ok], t[ok]
    swap = f["layer"][owner[s]] < f["layer"][owner[t]]
    up, lo = np.where(swap, t, s), np.where(swap, s, t)
    up, lo = np.unique(np.stack([up, lo], 1), axis=0).T
    # Parameters of the crossing point.
    p, r, q, w = a[up], b[up] - a[up], a[lo], b[lo] - a[lo]
    den = r[:, 0] * w[:, 1] - r[:, 1] * w[:, 0]
    good = np.abs(den) > 1e-9
    up, lo, p, r, q, w, den = up[good], lo[good], p[good], r[good], q[good], w[good], den[good]
    d = q - p
    u = np.clip((d[:, 0] * w[:, 1] - d[:, 1] * w[:, 0]) / den, 0, 1)
    v = np.clip((d[:, 0] * r[:, 1] - d[:, 1] * r[:, 0]) / den, 0, 1)
    firm = np.ones(len(up))

    # Viaducts that run along above another road never cross its line: test their points as well.
    over = np.flatnonzero(((f["flags"] & BRIDGE) > 0)[owner])
    pi, si = tree.query(shapely.points(a[over]), predicate="dwithin", distance=5.0)
    eu, el = owner[over[pi]], owner[si]
    ok = (f["layer"][el] < f["layer"][eu]) & ((f["flags"][el] & (INSIDE | TUNNEL)) == 0) & (f["half"][el] > 2.4)
    ends = np.array([(e.a, e.b) for e in net.edges])
    ok &= (ends[eu][:, :1] != ends[el]).all(axis=1) & (ends[eu][:, 1:] != ends[el]).all(axis=1)
    pi, si = over[pi[ok]], si[ok]
    r = b[si] - a[si]
    v2 = np.clip(((a[pi] - a[si]) * r).sum(axis=1) / np.maximum((r**2).sum(axis=1), 1e-9), 0, 1)
    up, lo = np.concatenate([up, pi]), np.concatenate([lo, si])
    u, v, firm = np.concatenate([u, np.zeros(len(pi))]), np.concatenate([v, v2]), np.concatenate([firm, np.full(len(pi), 0.05)])

    eu, el = owner[up], owner[lo]
    tunnel = (f["flags"][el] & TUNNEL) > 0
    bridge = (f["flags"][eu] & BRIDGE) > 0
    gap = f["room"][el] + np.where(bridge, f["thick"][eu], LID) + 0.15
    # Long tunnels keep their own depth below the ground; they must never push the street above them around.
    keep = ~tunnel | f["under"][el]
    return Crossings(net.seg[up][keep], net.seg[lo][keep], u[keep], v[keep], gap[keep], firm[keep])


@dataclass
class Ties:
    """Points that share their level with the way beside them: the carriageways of one bridge or one avenue, a road and its tram."""

    point: np.ndarray
    beside: np.ndarray  # first point of the segment next to it
    v: np.ndarray
    weight: np.ndarray


def ties(net: Net) -> Ties:
    f = _facts(net)
    owner = net.seg_edge
    kind = np.array([w.get("kind", "") for w in net.ways])[net.of("way")]
    bridge = ((f["flags"] & BRIDGE) > 0) & f["drive"]
    # Halves of a divided avenue: one-way, same name, same class.
    twin = np.array([hash((w["name"], w["cls"])) if w.get("name") and "cls" in w and R.one_way(w) and not w["junction"] else 0 for w in net.ways])[net.of("way")]
    twin = np.where(f["drive"] & ((f["flags"] & TUNNEL) == 0), twin, 0)
    on = np.flatnonzero((bridge | (twin != 0))[owner])
    a, b = net.pts[net.seg[on]], net.pts[net.seg[on] + 1]
    length = np.maximum(np.hypot(*(b - a).T), 1e-6)
    along = (b - a) / length[:, None]
    middle = (a + b) / 2
    tree = shapely.STRtree(shapely.linestrings(np.stack([a, b], 1)))
    p, q = tree.query(shapely.points(middle), predicate="dwithin", distance=26.0)
    ep, eq = owner[on[p]], owner[on[q]]
    d = b[q] - a[q]
    v = ((middle[p] - a[q]) * d).sum(axis=1) / length[q] ** 2
    off = np.hypot(*(middle[p] - a[q] - d * v[:, None]).T)
    heavy = np.isin(kind, ("rail", "subway", "light_rail"))
    ok = (ep != eq) & (f["layer"][ep] == f["layer"][eq]) & (v >= 0) & (v <= 1) & (heavy[ep] == heavy[eq])
    pair = bridge[ep] & bridge[eq]
    ok &= pair | (twin[ep] != 0) & (twin[ep] == twin[eq])
    ok &= np.abs((along[p] * along[q]).sum(axis=1)) > 0.985
    ok &= off < f["half"][ep] + f["half"][eq] + 4.0
    p, q, v, pair, length = on[p[ok]], on[q[ok]], v[ok], pair[ok], length[p[ok]]
    # The middle of a segment is half of each end; one row per end is close enough and keeps the matrix small.
    return Ties(np.concatenate([net.seg[p], net.seg[p] + 1]), np.tile(net.seg[q], 2), np.tile(v, 2), np.tile(np.where(pair, 1.0, 0.4) * np.maximum(length, 1), 2))
