"""
Height profiles of the whole network at once.

Unknown: one height per point, shared at nodes. Sparse least squares with
  stay near the ground + little curvature + slope below the class limit + clearance where something passes over something.
The last two are one-sided; they are switched on where they are violated and the system is solved again.
"""
from __future__ import annotations

import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sl

from . import roads as R
from .profile_cross import Crossings, Ties
from .profile_net import BRIDGE, TUNNEL, Net

# class -> (greatest slope, wavelength in metres below which bumps are ironed out)
_RULES = {
    "motorway": (0.055, 300), "trunk": (0.065, 230), "primary": (0.09, 150), "secondary": (0.11, 120), "tertiary": (0.14, 95),
    "residential": (0.20, 70), "living": (0.20, 60), "service": (0.19, 55), "pedestrian": (0.18, 50), "footway": (0.24, 35),
    "steps": (0.62, 18), "cycleway": (0.12, 60), "track": (0.24, 60), "busway": (0.07, 200),
}
_RAIL_RULES = {"rail": (0.025, 500), "subway": (0.045, 400), "light_rail": (0.05, 300), "tram": (0.08, 160), "funicular": (0.5, 600), "narrow_gauge": (0.06, 200)}
_SLOPE_WEIGHT, _GAP_WEIGHT, _COVER_WEIGHT = 1.2e5, 3e4, 30.0
_SETTLE = 4  # rounds after which no clearance is given up again and the other limits let go only slowly
LOWEST_ROAD = 1.35  # just above the lowest quay
LOWEST_CUT = 0.5  # floor of an underpass
TUNNEL_DEPTH = 6.3  # road surface below the ground at a tunnel mouth

# Real deck levels: (names, ends of the axis, [(position along the axis 0..1, level)]). Every bridge point along the axis follows them.
_LEVELS = [
    (("15 Temmuz",), (5482, -2224, 4518, -3445), [(0.155, 64.6), (0.33, 66.3), (0.5, 67.0), (0.67, 66.3), (0.845, 64.6)]),
    (("Fatih Sultan Mehmet Köprüsü",), (6668, -7884, 7828, -7953), [(0.03, 64.4), (0.27, 66.3), (0.5, 67.0), (0.73, 66.3), (0.97, 64.4)]),
    (("Haliç Köprüsü", "Metrobüs"), (-3043, -2210, -2519, -3052), [(0.25, 21.6), (0.5, 22.6), (0.75, 21.6)]),
    (("Galata Köprüsü",), (-263, 197, -42, -206), [(0.25, 5.0), (0.5, 6.0), (0.75, 5.0)]),
    (("Atatürk Köprüsü",), (-1046, -333, -612, -599), [(0.25, 5.2), (0.5, 6.2), (0.75, 5.2)]),
    (("Yenikapı - Hacıosman",), (-970, 75, -429, -667), [(0.25, 14.3), (0.5, 14.7), (0.75, 14.3)]),
]


def _rule(net: Net) -> tuple[np.ndarray, np.ndarray]:
    limit, wave = np.empty(len(net.edges)), np.empty(len(net.edges))
    for i, e in enumerate(net.edges):
        if e.rail:
            limit[i], wave[i] = _RAIL_RULES[net.ways[e.way]["kind"]]
        else:
            limit[i], wave[i] = _RULES[R.CLASSES[e.cls]]
            if R.is_link(net.ways[e.way]):
                limit[i], wave[i] = max(limit[i], 0.09), min(wave[i], 110)
    return limit, wave


def _through(net: Net, active: np.ndarray) -> np.ndarray:
    """Pairs of edges that continue each other at a node: rows (point before, node point, point after, edge, edge)."""
    first, last = net.start[:-1], net.start[1:] - 1
    e = np.flatnonzero(active)
    node = np.concatenate([net.var[first[e]], net.var[last[e]]])
    at = np.concatenate([first[e], last[e]])
    nb = np.concatenate([first[e] + 1, last[e] - 1])
    who = np.concatenate([e, e])
    order = np.argsort(node, kind="stable")
    node, at, nb, who = node[order], at[order], nb[order], who[order]
    d = net.pts[nb] - net.pts[at]
    d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]
    cut = np.flatnonzero(np.diff(node)) + 1
    begin, stop = np.concatenate([[0], cut]), np.concatenate([cut, [len(node)]])
    rows = []
    for s, t in zip(begin[stop - begin > 1], stop[stop - begin > 1]):
        if t - s == 2:
            pairs = [(-(d[s] @ d[s + 1]), s, s + 1)]
        else:
            m = -(d[s:t] @ d[s:t].T)
            i, j = np.triu_indices(t - s, 1)
            pairs = sorted(zip(m[i, j], s + i, s + j), reverse=True)
        taken = set()
        for straight, i, j in pairs:
            if straight < 0.8 or i in taken or j in taken:
                continue
            taken.update((i, j))
            rows.append((nb[i], at[i], nb[j], who[i], who[j]))
    return np.array(rows, np.int64).reshape(-1, 5)


class Solver:
    def __init__(self, net: Net, ground: np.ndarray, crossings: Crossings, ties: Ties):
        self.net, self.cross, self.ties = net, crossings, ties
        self.ground = ground  # bare earth at every point
        self.limit, self.wave = _rule(net)
        self.flags = net.of("flags")
        self.rail = net.of("rail")
        self.drive = net.of("drive")
        self.tight = np.zeros(len(net.pts), bool)  # bridge points that must follow `ground` after all

    def solve(self, active: np.ndarray, fixed: np.ndarray, rounds: int = 12) -> list[float]:
        """Heights of all points of the active edges; `fixed` unknowns keep net.y. Returns the largest visible change of each round."""
        net = self.net
        seg = active[net.seg_edge]
        p0, edge = net.seg[seg], net.seg_edge[seg]
        p1 = p0 + 1
        length = np.maximum(np.hypot(*(net.pts[p1] - net.pts[p0]).T), 0.05)
        i0, i1 = net.var[p0], net.var[p1]
        used = np.zeros(net.count, bool)
        used[i0] = used[i1] = True
        free = used & ~fixed
        column = np.full(net.count, -1)
        column[free] = np.arange(free.sum())
        blocks: list[tuple[np.ndarray, sp.csr_matrix, np.ndarray]] = []

        def matrix(cols: list[np.ndarray], vals: list[np.ndarray]) -> tuple[sp.csr_matrix, np.ndarray]:
            """Rows over the free unknowns, and what the fixed ones add."""
            k = len(cols[0])
            row = np.tile(np.arange(k), len(cols))
            c, v = np.concatenate(cols), np.concatenate(vals)
            known = ~free[c]
            shift = np.bincount(row[known], v[known] * net.y[c[known]], k)
            return sp.csr_matrix((v[~known], (row[~known], column[c[~known]])), shape=(k, int(free.sum()))), shift

        bridge = (self.flags & BRIDGE) > 0
        tunnel = (self.flags & TUNNEL) > 0
        steps = net.of("cls") == R.CLASS_INDEX["steps"]

        # 1 Ground. Every point pulls with the length of road it stands for.
        loose = (bridge | tunnel)[edge]
        grip = np.where(steps, 0.15, np.where(self.rail, 0.6, 1.0))[edge]
        pull0, pull1 = (np.where(loose, np.where(self.tight[p], 3.0, 1e-4), grip) * length / 2 for p in (p0, p1))
        goal0, goal1 = np.maximum(self.ground[p0], LOWEST_ROAD), np.maximum(self.ground[p1], LOWEST_ROAD)
        weight = np.bincount(np.concatenate([i0, i1]), np.concatenate([pull0, pull1]), net.count)
        goal = np.bincount(np.concatenate([i0, i1]), np.concatenate([pull0 * goal0, pull1 * goal1]), net.count) / np.maximum(weight, 1e-12)
        base_a, base_b = sp.diags(weight[free]).tocsr(), (weight * goal)[free]

        # 2 Curvature along edges and straight through nodes.
        k = np.flatnonzero(p0[1:] == p0[:-1] + 1)
        stiff = (self.wave / (2 * np.pi)) ** 4
        tri = [(p0[k], p1[k], p1[k + 1], stiff[edge[k]])]
        t = _through(net, active)
        tri.append((t[:, 0], t[:, 1], t[:, 2], np.minimum(stiff[t[:, 3]], stiff[t[:, 4]])))
        a, b, c, s = (np.concatenate([q[m] for q in tri]) for m in range(4))
        h0 = np.maximum(np.hypot(*(net.pts[b] - net.pts[a]).T), 0.5)
        h1 = np.maximum(np.hypot(*(net.pts[c] - net.pts[b]).T), 0.5)
        scale = np.sqrt(s * 2 / (h0 + h1))
        m, shift = matrix([net.var[a], net.var[b], net.var[c]], [scale / h0, -scale * (1 / h0 + 1 / h1), scale / h1])
        base_a = base_a + m.T @ m
        base_b = base_b - m.T @ shift

        # 3 Slope (switched on later).
        slope_m, slope_s = matrix([i0, i1], [-1 / length, 1 / length])
        limit = self.limit[edge]

        # 4 Clearance.
        x = self.cross
        eu, el = np.searchsorted(net.start, x.upper, "right") - 1, np.searchsorted(net.start, x.lower, "right") - 1
        solved = used | fixed
        on = (active[eu] | active[el]) & solved[net.var[x.upper]] & solved[net.var[x.lower]] & solved[net.var[x.upper + 1]] & solved[net.var[x.lower + 1]]
        gap_m, gap_s = matrix([net.var[x.upper[on]], net.var[x.upper[on] + 1], net.var[x.lower[on]], net.var[x.lower[on] + 1]], [1 - x.u[on], x.u[on], x.v[on] - 1, -x.v[on]])
        gap, firm = x.gap[on], x.firm[on]
        if not active[self.drive].any():  # a footbridge gets steep stairs rather than hang in the traffic
            firm = firm * 40

        # Bridges side by side keep one level.
        tie = self.ties
        solved_all = solved[net.var[tie.point]] & solved[net.var[tie.beside]] & solved[net.var[tie.beside + 1]]
        if solved_all.any():
            p, q, v = tie.point[solved_all], tie.beside[solved_all], tie.v[solved_all]
            root = np.sqrt(tie.weight[solved_all])
            m, shift = matrix([net.var[p], net.var[q], net.var[q + 1]], [root, root * (v - 1), -root * v])
            base_a = base_a + m.T @ m
            base_b = base_b - m.T @ shift

        # 5 Cover: tunnels stay below the ground, bridges above it, surface roads out of the sea.
        inside = np.zeros(net.count, bool)
        inside[i0] = inside[i1] = True
        depth = np.where(self.rail, 7.5, np.where(net.of("drive"), TUNNEL_DEPTH, 3.6 * np.maximum(-net.of("layer"), 1)))
        # An underpass by the sea cannot go below the water: there the street above has to climb.
        least = np.where(net.of("underpass"), LOWEST_CUT, -np.inf)[edge]
        roof = np.full(net.count, np.inf)
        np.minimum.at(roof, np.concatenate([i0, i1])[np.tile(tunnel[edge], 2)], np.concatenate([np.maximum(self.ground[p0] - depth[edge], least), np.maximum(self.ground[p1] - depth[edge], least)])[np.tile(tunnel[edge], 2)])
        # Where a bridge runs straight into a hillside the portal keeps the level of the bridge.
        ends = np.stack([net.var[net.start[:-1]], net.var[net.start[1:] - 1]])
        roof[np.intersect1d(ends[:, bridge], ends[:, tunnel])] = np.inf
        floor = np.full(net.count, LOWEST_ROAD)
        floor[np.concatenate([i0, i1])[np.tile(tunnel[edge], 2)]] = -np.inf
        np.maximum.at(floor, np.concatenate([i0, i1]), np.tile(least, 2))
        over = np.tile(bridge[edge], 2)
        np.maximum.at(floor, np.concatenate([i0, i1])[over], np.concatenate([self.ground[p0], self.ground[p1]])[over] + 0.3)
        sunken = floor == LOWEST_CUT
        share = np.bincount(np.concatenate([i0, i1]), np.concatenate([length, length]) / 2, net.count)

        # 6 Known deck levels.
        fix_i, fix_y = self._levels(active)
        pin = np.zeros(net.count)
        pin_goal = np.zeros(net.count)
        pin[fix_i], pin_goal[fix_i] = 40.0, fix_y
        foot_i, foot_y = self._stair_feet(active)
        pin[foot_i], pin_goal[foot_i] = 40.0, foot_y

        base_a = (base_a + sp.diags(pin[free])).tocsc()
        base_b = base_b + (pin * pin_goal)[free]
        moved = []
        seen = np.zeros(net.count, bool)  # what happens deep in a tunnel does not hold up the end
        shown = ~tunnel[edge]
        seen[i0[shown]] = seen[i1[shown]] = True
        seen = seen[free]
        y = self._factor(base_a, base_b)
        held = np.zeros(len(gap), bool)
        w = deep = high = 0.0
        for turn in range(rounds):
            net.y[free] = y
            slope = slope_m @ y + slope_s
            # Limits that switch on and off in turns would never come to rest: they let go ever more slowly, then not at all.
            keep = 0.0 if turn < _SETTLE else 0.5 if turn < 2 * _SETTLE else 1.0
            w = np.maximum(np.where(np.abs(slope) > limit * 0.995, _SLOPE_WEIGHT * length, 0), keep * w)
            use = w > 0
            ms = slope_m[use]
            a = base_a + ms.T @ sp.diags(w[use]) @ ms
            b = base_b + ms.T @ (w[use] * (np.sign(slope[use]) * limit[use] - slope_s[use]))
            room = gap_m @ y + gap_s
            use = (room < gap * 1.001) | held
            if turn >= _SETTLE:  # a crossing that switches on and off for ever stays on
                held = use
            mg, wg = gap_m[use], _GAP_WEIGHT * firm[use]
            a = a + mg.T @ sp.diags(wg) @ mg
            b = b + mg.T @ (wg * (gap[use] - gap_s[use]))
            full = net.y
            deep = np.maximum(np.where(full > roof - 1e-3, _COVER_WEIGHT * share, 0), keep * deep)
            high = np.maximum(np.where(full < floor + 1e-3, _COVER_WEIGHT * np.where(sunken, 6.0, 0.2) * share, 0), keep * high)
            a = a + sp.diags((deep + high)[free])
            b = b + (deep * np.where(np.isfinite(roof), roof, 0) + high * np.where(np.isfinite(floor), floor, 0))[free]
            new = self._factor(a.tocsc(), b)
            moved.append(float(np.abs(new - y)[seen].max(initial=0)))
            y = new
            if moved[-1] < 0.05:
                break
        net.y[free] = y
        return moved

    @staticmethod
    def _factor(a: sp.csc_matrix, b: np.ndarray) -> np.ndarray:
        a = a + sp.identity(a.shape[0], format="csc") * 1e-7
        return sl.splu(a, permc_spec="MMD_AT_PLUS_A", diag_pivot_thresh=0.0, options=dict(SymmetricMode=True)).solve(b)

    def _stair_feet(self, active: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Stairs of a footbridge that nobody joined to the pavement in the map still end on the ground."""
        net = self.net
        ends = np.stack([net.start[:-1], net.start[1:] - 1], 1)
        degree = np.bincount(net.var[ends].ravel(), minlength=net.count)
        p = ends[active & ((self.flags & BRIDGE) > 0) & (net.of("cls") == R.CLASS_INDEX["steps"])].ravel()
        p = p[degree[net.var[p]] == 1]
        return net.var[p], self.ground[p]

    def _levels(self, active: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        net = self.net
        idx, level = [], []
        for e in np.flatnonzero(active & ((self.flags & BRIDGE) > 0)):
            text = net.ways[net.edges[e].way]["name"]
            p = slice(net.start[e], net.start[e + 1])
            for names, (ax, az, bx, bz), stations in _LEVELS:
                if not any(n in text for n in names):
                    continue
                a, d = np.array([ax, az]), np.array([bx - ax, bz - az])
                s = (net.pts[p] - a) @ d / (d @ d)
                side = np.abs((net.pts[p] - a) @ np.array([-d[1], d[0]])) / np.hypot(*d)
                at, h = np.array(stations).T
                k = np.flatnonzero((s >= at[0]) & (s <= at[-1]) & (side < 60))
                idx.extend(net.var[p][k]), level.extend(np.interp(s[k], at, h))
        return np.array(idx, np.int64), np.array(level)
