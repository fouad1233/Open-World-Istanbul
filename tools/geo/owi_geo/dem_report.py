"""Numbers and pictures that show whether the terrain step did its job."""
from __future__ import annotations

import pickle
from pathlib import Path

import numpy as np
import shapely
from PIL import Image, ImageDraw

from . import roads as R
from .dem import STEP, Grid, world_grid
from .profile_cross import Crossings
from .profile_net import BRIDGE, INSIDE, TUNNEL, Net

_BINS = [0, 0.02, 0.04, 0.06, 0.08, 0.10, 0.12, 0.15, 0.20, 0.25, 0.40, 9]


def report(net: Net, solver, crossings: Crossings, h: np.ndarray, grid: Grid, decks: list) -> None:
    y = net.y[net.var]
    e, flags = net.seg_edge, net.of("flags")
    drive, rail = net.of("drive"), net.of("rail")
    length = np.hypot(*(net.pts[net.seg + 1] - net.pts[net.seg]).T)
    slope = np.abs(y[net.seg + 1] - y[net.seg]) / np.maximum(length, 0.3)
    cars = drive[e] & ~rail[e]
    total = length[cars].sum()
    print("slope of drivable roads, share of the length:")
    for a, b in zip(_BINS[:-1], _BINS[1:]):
        share = length[cars & (slope >= a) & (slope < b)].sum() / total
        print(f"  {a * 100:4.0f} - {min(b, 1) * 100:3.0f} %  {share * 100:5.1f} %  {'#' * int(share * 60)}")
    cls = net.of("cls")
    names = [c for c in R.CLASSES if (cls[e] == R.CLASS_INDEX[c]).any()]
    print("99th percentile by class: " + "  ".join(f"{c} {np.percentile(slope[cls[e] == R.CLASS_INDEX[c]], 99) * 100:.0f} %" for c in names))

    ground = (flags[e] & (BRIDGE | TUNNEL)) == 0
    k = net.seg[ground & cars]
    carrying = [d for d in decks if d.role in ("lid", "terrace", "span")]
    if carrying:  # where a slab carries the road, the slab counts
        tree = shapely.STRtree([d.poly for d in carrying])
        on = np.zeros(len(k), bool)
        p, o = tree.query(shapely.points(net.pts[k]), predicate="dwithin", distance=0.5)
        high = np.array([y[k[a]] - carrying[b].top(net.pts[k[a]][None])[0] for a, b in zip(p, o)])
        fits = np.abs(high) < 1.5
        on[p[fits]] = True
        if fits.any():
            print(f"road points on slabs {on.sum()}: against the slab 95 % {np.percentile(np.abs(high[fits]), 95):.2f}  worst {np.abs(high[fits]).max():.2f} m")
        k = k[~on]
    off = np.abs(grid.sample(h, *net.pts[k].T) - y[k])
    print(f"terrain against road level under the centre line: 50 % {np.percentile(off, 50):.3f}  99 % {np.percentile(off, 99):.2f}  99.9 % {np.percentile(off, 99.9):.2f}  worst {off.max():.2f} m, over 0.5 m at {(off > 0.5).sum()} of {len(off)}")
    # Steps between neighbouring nodes below a road, beyond what the slope of the road explains.
    j, i = ((net.pts[k, 1] - grid.z0) / STEP).astype(int), ((net.pts[k, 0] - grid.x0) / STEP).astype(int)
    cell = np.stack([h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]])
    step = np.max([np.abs(cell[1] - cell[0]), np.abs(cell[3] - cell[2]), np.abs(cell[2] - cell[0]), np.abs(cell[3] - cell[1])], axis=0)
    print(f"step between neighbouring nodes under a road: 99 % {np.percentile(step, 99):.2f}  99.9 % {np.percentile(step, 99.9):.2f}  largest {step.max():.2f} m")
    for q in np.argsort(-off)[:6]:
        print(f"    worst road fit {off[q]:.2f} m at x {net.pts[k[q], 0]:.0f} z {net.pts[k[q], 1]:.0f}")

    x = crossings
    eu, el = np.searchsorted(net.start, x.upper, "right") - 1, np.searchsorted(net.start, x.lower, "right") - 1
    room = (y[x.upper] * (1 - x.u) + y[x.upper + 1] * x.u) - (y[x.lower] * (1 - x.v) + y[x.lower + 1] * x.v)
    real = (x.firm == 1) & ((flags[eu] & INSIDE) == 0)
    miss = (x.gap - room)[real]
    print(f"clearance at {real.sum()} crossings: wanted distance missed by more than 0.1 m at {(miss > 0.1).sum()}, 0.5 m at {(miss > 0.5).sum()}, worst {miss.max(initial=0):.2f} m")
    for q in np.argsort(-np.where(real, x.gap - room, 0))[:8]:
        if real[q] and x.gap[q] - room[q] > 0.5:
            at = net.pts[x.lower[q]]
            print(f"    {x.gap[q] - room[q]:.2f} m short: way {net.ways[net.edges[eu[q]].way]['id']} over {net.ways[net.edges[el[q]].way]['id']} at x {at[0]:.0f} z {at[1]:.0f}")
    under_road = real & drive[el] & drive[eu] & ~rail[el]
    if under_road.any():
        thick = np.where(rail[eu], 1.4, 1.2)
        free = (room - np.where((flags[eu] & BRIDGE) > 0, thick, 0.8))[under_road]
        print(f"  free height over roads: lowest {free.min():.2f}, 1 % {np.percentile(free, 1):.2f}, median {np.median(free):.2f} m; below 5.2 m: {(free < 5.15).sum()} of {len(free)}")

    gaps, stairs, through = [], [], []
    slabs = shapely.STRtree([d.poly for d in decks])
    for d in decks:
        if d.role != "span":
            continue
        poke = grid.sample(h, *d.mesh.xz.T) - d.y
        through.append(float(poke.max()))
        if through[-1] > 0.8:
            at = d.mesh.xz[int(poke.argmax())]
            print(f"    ground {through[-1]:.2f} m above deck {d.osm} at x {at[0]:.0f} z {at[1]:.0f}")
        for r in d.ribbons:
            size = np.hypot(*np.diff(r.line[:, :2], axis=0).T).sum()
            for end, inner in ((0, r.core[0] > 0.01), (-1, r.core[1] < size - 0.01)):
                if inner:
                    p = r.line[end]
                    ground = float(grid.sample(h, p[0], p[1]))
                    for q in slabs.query(shapely.Point(p[:2]), predicate="dwithin", distance=0.5):  # the road goes on as a terrace or on another bridge
                        slab = decks[q].top(p[None, :2])[0]
                        if decks[q] is not d and abs(slab - p[2]) < abs(ground - p[2]):
                            ground = slab
                    if ground > 0:  # some footbridges end on another deck above the water
                        kind = gaps if d.kind == "bridge" else stairs
                        kind.append(abs(ground - p[2]))
                        if kind[-1] > (0.6 if kind is gaps else 1.0):
                            print(f"    end of {d.kind} {net.ways[net.edges[r.edge].way]['id']} {p[2] - ground:+.2f} m off the ground at x {p[0]:.0f} z {p[1]:.0f}")
    for what, g in (("road and rail bridge", np.array(gaps)), ("footbridge (landings of stairs included)", np.array(stairs))):
        if not len(g):
            continue
        print(f"ends of {what} decks against the terrain or the next slab: {len(g)} ends, median {np.median(g):.3f}, 95 % {np.percentile(g, 95):.2f}, worst {g.max():.2f} m, over 0.3 m: {(g > 0.3).sum()}")
    if through:
        t = np.array(through)
        print(f"terrain above a deck: {(t > 0.05).sum()} of {len(t)} decks, worst {t.max():.2f} m")


def hillshade(h: np.ndarray, step: float) -> np.ndarray:
    gz, gx = np.gradient(h * 1.5, step)
    light = np.clip((gx * 0.55 + gz * 0.55 + 0.75) / np.sqrt(1 + gx**2 + gz**2), 0, 1)
    t = np.clip(h / max(np.percentile(h, 98), 20), 0, 1)[..., None]
    low, mid, high = np.array([128, 160, 118]), np.array([214, 200, 156]), np.array([236, 231, 226])
    c = np.where(t < 0.5, low + (mid - low) * t * 2, mid + (high - mid) * (t * 2 - 1)) * (0.25 + 0.9 * light[..., None])
    sea = np.array([66, 116, 156]) * (1 + np.clip(h / 100, -0.7, 0))[..., None]
    return np.clip(np.where((h < 0)[..., None], sea, c), 0, 255).astype(np.uint8)


def view(folder: Path, window: tuple[float, float, float], size: int = 1200) -> None:
    """Hillshade with roads (white), bridges (red), tunnels (dashed blue), decks and piers -> view.png in the folder."""
    h = np.load(folder / "heights.npy", mmap_mode="r")
    grid = world_grid()
    if h.shape != grid.shape:
        grid = world_grid(window)
    x, z, r = window
    i0, j0 = max(int((x - r - grid.x0) / STEP), 0), max(int((z - r - grid.z0) / STEP), 0)
    n = int(2 * r / STEP)
    part = np.array(h[j0:j0 + n, i0:i0 + n])
    img = Image.fromarray(hillshade(part, STEP)).resize((size, int(size * part.shape[0] / part.shape[1])), Image.Resampling.BILINEAR)
    k = size / (part.shape[1] * STEP)
    ox, oz = grid.x0 + i0 * STEP, grid.z0 + j0 * STEP
    draw = ImageDraw.Draw(img, "RGBA")
    with open(folder / "decks.pkl", "rb") as f:
        decks = pickle.load(f)
    fill = [(214, 92, 70, 130), (240, 170, 60, 150), (120, 90, 200, 130), (150, 110, 60, 160)]
    for d in decks:
        p = (d["positions"][:, [0, 2]] - (ox, oz)) * k
        if p.max() < 0 or p.min() > size:
            continue
        for t in d["indices"]:
            draw.polygon([tuple(q) for q in p[t]], fill=fill[d["kind"]])
        for a, b in d["parapets"]:
            draw.line([tuple(p[a]), tuple(p[b])], fill=(40, 20, 20, 255), width=2)
        for q in d["piers"]:
            c = np.array([np.cos(q[3]), -np.sin(q[3])]) * q[4] / 2
            draw.line([tuple((q[:2] - (ox, oz) - c) * k), tuple((q[:2] - (ox, oz) + c) * k)], fill=(0, 0, 0, 255), width=3)
    with open(folder / "graph.pkl", "rb") as f:
        graph = pickle.load(f)
    for p, flag, cls in zip(graph["pts"], graph["edges"]["flags"], graph["edges"]["cls"]):
        q = (p[:, [0, 2]] - (ox, oz)) * k
        if q.max() < 0 or q[:, 0].min() > size or q[:, 1].min() > size:
            continue
        colour = (30, 60, 200, 200) if flag & TUNNEL else (200, 20, 20, 255) if flag & BRIDGE else (255, 255, 255, 210) if cls < 8 else (90, 90, 90, 130)
        draw.line([tuple(v) for v in q], fill=colour, width=2 if cls < 5 else 1)
    img.save(folder / "view.png")
    print(folder / "view.png")
