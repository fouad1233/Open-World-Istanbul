"""
Finds berths and courses for all ships and writes routes.json next to this file.

    python src/modules/gameplay/ferries/data/make_routes.py        (numpy, scipy; about two minutes)

A berth is a rectangle of water beside a quay, found in the 1 m raster of the map tiles. A course is the cheapest way through the 16 m raster
of the sea, away from the shores, smoothed. Run it again when the map changes or a line is added below.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
sys.path.insert(0, str(ROOT / "tools/geo"))
from owi_geo.columns import read  # noqa: E402
from owi_geo.pack_check import GROUND, Tile  # noqa: E402

WORLD = ROOT / "public/worlds/istanbul"
WATER = [g["id"] for g in GROUND].index("sea")
CELL = 16

# Ship types: length and beam of the berth, how it lies (side or bow to the quay), z of the gate, metres kept from the shore on the way.
SHIPS = {
    "vapur": dict(l=67, b=12.6, lie="side", gate=-14.3, clear=60),
    "tour": dict(l=29.5, b=7.8, lie="side", gate=11, clear=40),
    "motor": dict(l=17.4, b=5.0, lie="side", gate=5.6, clear=32),
    "sea-bus": dict(l=36, b=9.6, lie="side", gate=4, clear=60),
    "car-ferry": dict(l=82, b=16.4, lie="bow", gate=0, clear=60),
}

# Piers: id -> name, x, z of the map (metres from the origin of the world).
PIERS = {
    "eminonu-kadikoy": ("Eminönü", 15, 269), "eminonu-uskudar": ("Eminönü", -73, 222), "eminonu-bogaz": ("Eminönü Boğaz", 107, 318),
    "sirkeci": ("Sirkeci", 250, 380), "harem": ("Harem", 2937, 1019), "karakoy": ("Karaköy", 153, -122), "karakoy-halic": ("Karaköy Haliç", -210, -230),
    "eminonu-halic": ("Eminönü Haliç", -384, 130), "kasimpasa": ("Kasımpaşa", -750, -1145), "eyup": ("Eyüpsultan", -3125, -3031), "balat": ("Balat", -2150, -1890),
    "kadikoy": ("Kadıköy", 4019, 3020), "kadikoy-besiktas": ("Kadıköy", 3915, 3129), "uskudar": ("Üsküdar", 3347, -844), "uskudar-besiktas": ("Üsküdar", 3430, -893),
    "besiktas": ("Beşiktaş", 2583, -2220), "besiktas-uskudar": ("Beşiktaş", 2757, -2367), "besiktas-bogaz": ("Beşiktaş", 2727, -2313), "kabatas": ("Kabataş", 1611, -1447), "kabatas-adalar": ("Kabataş", 1510, -1370),
    "bostanci": ("Bostancı", 10030, 7600), "kinaliada": ("Kınalıada", 6799, 12191), "burgazada": ("Burgazada", 8057, 15427), "heybeliada": ("Heybeliada", 10569, 15767), "buyukada": ("Büyükada", 12663, 16133),
    "ortakoy": ("Ortaköy", 4261, -3021), "kuzguncuk": ("Kuzguncuk", 4594, -1893), "beylerbeyi": ("Beylerbeyi", 5851, -2783), "cengelkoy": ("Çengelköy", 6427, -3441), "arnavutkoy": ("Arnavutköy", 5751, -5195),
    "bebek": ("Bebek", 5850, -6254), "kandilli": ("Kandilli", 6995, -6067), "anadolu-hisari": ("Anadolu Hisarı", 7699, -7027), "kanlica": ("Kanlıca", 7589, -8916), "emirgan": ("Emirgan", 6834, -9220), "istinye": ("İstinye", 7248, -10356),
    "yenikapi": ("Yenikapı", -1584, 2059), "bakirkoy": ("Bakırköy", -8126, 5185), "kiz-kulesi": ("Kız Kulesi", 2478, -131), "salacak": ("Salacak", 2932, 401),
}

# id, Turkish and English name, ship, seconds between two departures, m/s, stops of one round (back to the first one at the end).
LINES = [
    ("karakoy-kadikoy", "Karaköy – Kadıköy", "Karaköy – Kadıköy", "vapur", 900, 6.4, ["karakoy", "kadikoy"]),
    ("eminonu-kadikoy", "Eminönü – Kadıköy", "Eminönü – Kadıköy", "vapur", 900, 6.4, ["eminonu-kadikoy", "kadikoy"]),
    ("eminonu-uskudar", "Eminönü – Üsküdar", "Eminönü – Üsküdar", "vapur", 780, 6.2, ["eminonu-uskudar", "uskudar"]),
    ("besiktas-kadikoy", "Beşiktaş – Kadıköy", "Beşiktaş – Kadıköy", "vapur", 1200, 6.4, ["besiktas", "kadikoy-besiktas"]),
    ("uskudar-besiktas", "Üsküdar – Beşiktaş Motoru", "Üsküdar – Beşiktaş boat", "motor", 300, 4.8, ["uskudar-besiktas", "besiktas-uskudar"]),
    ("kabatas-uskudar", "Kabataş – Üsküdar Motoru", "Kabataş – Üsküdar boat", "motor", 420, 4.8, ["kabatas", "uskudar-besiktas"]),
    ("bogaz-turu", "Uzun Boğaz Turu", "Long Bosphorus tour", "vapur", 3600, 6.6, ["eminonu-bogaz", "besiktas-bogaz", "kanlica", "besiktas-bogaz"]),
    ("kisa-tur", "Kısa Boğaz Turu", "Short Bosphorus tour", "tour", 1200, 5.2, ["eminonu-bogaz", "ortakoy"]),
    ("adalar", "Kabataş – Adalar", "Kabataş – Princes’ Islands", "vapur", 2700, 7.2, ["kabatas-adalar", "kadikoy", "kinaliada", "burgazada", "heybeliada", "buyukada", "heybeliada", "burgazada", "kinaliada", "kadikoy"]),
    ("bostanci-adalar", "Bostancı – Adalar", "Bostancı – Princes’ Islands", "tour", 1800, 5.6, ["bostanci", "buyukada", "heybeliada"]),
    ("halic", "Haliç Hattı", "Golden Horn line", "tour", 1500, 4.6, ["eminonu-halic", "kasimpasa", "balat", "eyup", "balat", "kasimpasa"]),
    ("sirkeci-harem", "Sirkeci – Harem Arabalı Vapur", "Sirkeci – Harem car ferry", "car-ferry", 720, 5.4, ["sirkeci", "harem"]),
    ("kabatas-bostanci", "Kabataş – Bostancı Deniz Otobüsü", "Kabataş – Bostancı sea bus", "sea-bus", 2400, 14, ["kabatas-adalar", "bostanci"]),
    ("yenikapi-bakirkoy", "Yenikapı – Bakırköy Deniz Otobüsü", "Yenikapı – Bakırköy sea bus", "sea-bus", 1800, 14, ["yenikapi", "bakirkoy"]),
    ("bogaz-hatti", "Anadolu Yakası Boğaz Hattı", "Asian shore line", "tour", 1500, 5.4, ["uskudar", "beylerbeyi", "cengelkoy", "kandilli", "anadolu-hisari", "cengelkoy", "beylerbeyi"]),
    ("bebek-kandilli", "Bebek – Kandilli Motoru", "Bebek – Kandilli boat", "motor", 700, 4.6, ["bebek", "kandilli"]),
    ("emirgan-kanlica", "Emirgan – Kanlıca Motoru", "Emirgan – Kanlıca boat", "motor", 700, 4.6, ["emirgan", "kanlica"]),
]
# Big ships through the strait: way points, from the Black Sea to the Marmara.
STRAIT = [(9100, -12200), (7000, -6300), (5000, -3000), (2700, -900), (1500, 3500), (-3500, 9500), (-10000, 20300)]


def far():
    meta, c = read(WORLD / "far.owc")
    g = meta["ground"]
    a = np.asarray(c["g"]).reshape(g["height"], g["width"])
    return meta["x"], meta["z"], g["cell"], a == WATER


_tiles: dict = {}


def tile(tx, tz):
    if (tx, tz) not in _tiles:
        p = WORLD / "tiles" / f"{tx}_{tz}.owt"
        _tiles[tx, tz] = Tile(p).ground == WATER if p.exists() else np.ones((512, 512), bool)
    return _tiles[tx, tz]


def patch(x, z, r):
    """Water within r metres, 1 m cells; [row = z, column = x]."""
    x0, z0 = math.floor(x - r), math.floor(z - r)
    out = np.zeros((2 * r, 2 * r), bool)
    for tz in range(z0 // 512, (z0 + 2 * r) // 512 + 1):
        for tx in range(x0 // 512, (x0 + 2 * r) // 512 + 1):
            ax, az = max(x0, tx * 512), max(z0, tz * 512)
            bx, bz = min(x0 + 2 * r, tx * 512 + 512), min(z0 + 2 * r, tz * 512 + 512)
            if ax < bx and az < bz:
                out[az - z0:bz - z0, ax - x0:bx - x0] = tile(tx, tz)[az - tz * 512:bz - tz * 512, ax - tx * 512:bx - tx * 512]
    return x0, z0, out


taken: list = []  # corners of berths that are in use
rooms: list = []  # water in front of them where the ships come and go


def room(x, z, yaw, side, l, b):
    """Rectangle a ship needs to come in and to leave."""
    sin, cos = math.sin(yaw), math.cos(yaw)
    if side == 0:
        return corners(x + sin * (l / 2 + 65), z + cos * (l / 2 + 65), yaw, 126, b + 8)
    wide = b * 0.9 + 26
    off = -side * (b / 2 + wide / 2)
    return corners(x + cos * off, z - sin * off, yaw, 2.3 * l, wide)



def corners(x, z, yaw, l, b):
    s, c = math.sin(yaw), math.cos(yaw)
    return [(x + c * u + s * v, z - s * u + c * v) for u, v in ((-b / 2, -l / 2), (b / 2, -l / 2), (b / 2, l / 2), (-b / 2, l / 2))]


def apart(p, q):
    for poly in (p, q):
        for i in range(4):
            (ax, az), (bx, bz) = poly[i], poly[(i + 1) % 4]
            nx, nz = bz - az, ax - bx
            if max(nx * x + nz * z for x, z in p) < min(nx * x + nz * z for x, z in q) or max(nx * x + nz * z for x, z in q) < min(nx * x + nz * z for x, z in p):
                return True
    return False


def berth(pier, ship):
    """Place nearest to the pier: x, z, yaw of the ship and the side of the quay (1 = right, -1 = left, 0 = bow)."""
    name, px, pz = PIERS[pier]
    s = SHIPS[ship]
    r = 170 if s["l"] < 40 else 270
    _, _, water = patch(px, pz, r)
    n = 2 * r
    best, least = None, 1e9
    grid = np.arange(n) - r + 0.5
    half_l, half_b = s["l"] / 2, s["b"] / 2
    # Every 6 degrees first, then every 1.5 degrees around the best ones.
    found = {}

    def steps():
        yield from range(0, 240, 4)
        yield from sorted({(k + e) % 240 for k in sorted(found, key=found.get)[:5] for e in (-3, -2, -1, 1, 2, 3)})

    for step in steps():
        yaw = step * math.pi / 120
        sin, cos = math.sin(yaw), math.cos(yaw)
        # Raster in the frame of the ship: column = u to the right, row = v to the rear.
        u, v = np.meshgrid(grid, grid)
        ix = np.floor(cos * u + sin * v + r).astype(int)
        iz = np.floor(-sin * u + cos * v + r).astype(int)
        ok = (ix >= 0) & (iz >= 0) & (ix < n) & (iz < n)
        w = np.zeros((n, n))
        w[ok] = water[iz[ok], ix[ok]]
        total = np.pad(w.cumsum(0).cumsum(1), ((1, 0), (1, 0)))

        def share(u0, u1, v0, v1):
            """Share of water in a window that moves with the ship, for every place of the ship."""
            a, b, c, d = (int(round(k)) for k in (u0, u1, v0, v1))
            i, j = np.arange(n), np.arange(n)
            lo_v, hi_v = np.clip(i + c, 0, n), np.clip(i + d, 0, n)
            lo_u, hi_u = np.clip(j + a, 0, n), np.clip(j + b, 0, n)
            t = total[hi_v][:, hi_u] - total[lo_v][:, hi_u] - total[hi_v][:, lo_u] + total[lo_v][:, lo_u]
            return t / ((b - a) * (d - c))

        if s["lie"] == "side":
            hull = share(-half_b - 0.5, half_b + 0.5, -half_l - 2, half_l + 2)
            sides = [(1, share(half_b + 0.5, half_b + 6.5, s["gate"] - 3, s["gate"] + 3), share(-half_b - 45, -half_b, -half_l - 4, half_l + 4)),
                     (-1, share(-half_b - 6.5, -half_b - 0.5, s["gate"] - 3, s["gate"] + 3), share(half_b, half_b + 45, -half_l - 4, half_l + 4))]
            turn = 0
        else:
            hull = share(-half_b - 1, half_b + 1, -half_l - 0.5, half_l + 60)
            sides = [(0, share(-3, 3, -half_l - 4, -half_l - 1), share(-half_b - 6, half_b + 6, half_l, half_l + 80))]
            turn = 0
        for side, quay, sea in sides:
            good = (hull > 0.9999) & (quay < 0.45) & (sea > 0.995)
            if not good.any():
                continue
            d = np.hypot(u, v) + turn + quay * 60
            d[~good] = 1e9
            found[step] = min(found.get(step, 1e9), float(d.min()))
            # Not where another line lies already.
            for k in np.argsort(d, axis=None)[:6000:40]:
                i, j = divmod(int(k), n)
                if d[i, j] >= least:
                    break
                x, z = px + cos * grid[j] + sin * grid[i], pz - sin * grid[j] + cos * grid[i]
                box = corners(x, z, yaw, s["l"] + 8, s["b"] + 5)
                if all(apart(box, other) for other in taken + rooms) and all(apart(room(x, z, yaw, side, s["l"], s["b"]), other) for other in taken):
                    best, least = (x, z, yaw, side, box), d[i, j]
                    break
    if not best:
        raise SystemExit(f"no berth for {ship} at {pier}")
    taken.append(best[4])
    rooms.append(room(*best[:4], s["l"], s["b"]))
    print(f"{pier:18} {ship:10} {least:6.0f} m from the pier, side {best[3]:+d}, heading {(-math.degrees(best[2])) % 360:.0f}")
    return dict(pier=pier, x=round(best[0], 2), z=round(best[1], 2), yaw=round(best[2], 4), side=best[3])


X0, Z0, STEP, SEA = far()
K = CELL // STEP
h, w = SEA.shape[0] // K, SEA.shape[1] // K
COARSE = SEA[:h * K, :w * K].reshape(h, K, w, K).all((1, 3))
SHORE = ndimage.distance_transform_edt(np.pad(COARSE, 1, constant_values=True))[1:-1, 1:-1] * CELL


blocked = np.zeros_like(COARSE)
shy = np.zeros(COARSE.shape)  # extra price where the big ships go


def avoid(*lanes):
    free = np.ones_like(COARSE)
    for p in lanes:
        for x, z in resample(p, 8):
            i, j = int((z - Z0) // CELL), int((x - X0) // CELL)
            if 0 <= i < h and 0 <= j < w:
                free[i, j] = False
    shy[:] = 4 * np.exp(-((ndimage.distance_transform_edt(free) * CELL / 100) ** 2))
    # A wide berth for ships at their piers.
    shy[:] += 14 * np.exp(-((ndimage.distance_transform_edt(~blocked) * CELL / 34) ** 2))


def block():
    """Ships at their piers are islands for all others."""
    for box in taken:
        cx, cz = np.mean(box, axis=0)
        for i in range(int((cz - Z0) // CELL) - 5, int((cz - Z0) // CELL) + 6):
            for j in range(int((cx - X0) // CELL) - 5, int((cx - X0) // CELL) + 6):
                x, z = X0 + (j + 0.5) * CELL, Z0 + (i + 0.5) * CELL
                if not apart([(x - 14, z - 14), (x + 14, z - 14), (x + 14, z + 14), (x - 14, z + 14)], box):
                    blocked[i, j] = True


def course(a, b, clear):
    """Cheapest way from a to b; the price of a cell rises near the shore."""
    def cell(p):
        i, j = int((p[1] - Z0) // CELL), int((p[0] - X0) // CELL)
        if COARSE[i, j] and not blocked[i, j]:
            return i, j
        for r in range(1, 12):
            near = [(abs(k) + abs(m), i + k, j + m) for k in range(-r, r + 1) for m in range(-r, r + 1) if COARSE[i + k, j + m] and not blocked[i + k, j + m]]
            if near:
                return min(near)[1:]
        raise SystemExit(f"no water at {p}")
    s, t = cell(a), cell(b)
    # Only the sea around the two ends.
    for margin in (90, 260, 900):
        i0, j0 = max(0, min(s[0], t[0]) - margin), max(0, min(s[1], t[1]) - margin)
        i1, j1 = min(h, max(s[0], t[0]) + margin), min(w, max(s[1], t[1]) + margin)
        wet, shore = COARSE[i0:i1, j0:j1] & ~blocked[i0:i1, j0:j1], SHORE[i0:i1, j0:j1]
        price = 1 + 5 * np.maximum(0, 1 - shore / clear) ** 2 + shy[i0:i1, j0:j1]
        n, m = wet.shape
        number = np.arange(n * m).reshape(n, m)
        rows, cols, costs = [], [], []
        for di, dj in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (2, -1), (1, -2)):
            u = (slice(0, n - di), slice(max(0, -dj), m - max(0, dj)))
            v = (slice(di, n), slice(max(0, dj), m - max(0, -dj)))
            ok = wet[u] & wet[v]
            rows.append(number[u][ok])
            cols.append(number[v][ok])
            costs.append((math.hypot(di, dj) * (price[u] + price[v]) / 2)[ok])
        graph = coo_matrix((np.concatenate(costs), (np.concatenate(rows), np.concatenate(cols))), shape=(n * m, n * m)).tocsr()
        goal = number[t[0] - i0, t[1] - j0]
        cost, before = dijkstra(graph, directed=False, indices=number[s[0] - i0, s[1] - j0], return_predecessors=True)
        if np.isfinite(cost[goal]):
            break
    else:
        raise SystemExit(f"no way from {a} to {b}")
    path = [goal]
    while before[path[-1]] >= 0:
        path.append(before[path[-1]])
    return np.array([(X0 + (j0 + k % m + 0.5) * CELL, Z0 + (i0 + k // m + 0.5) * CELL) for k in path[::-1]])


def resample(p, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    n = max(2, int(round(d[-1] / step)) + 1)
    s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]


def smooth(p, sigma):
    """Rounds the way, ends fixed."""
    q = p.copy()
    for k in range(2):
        q[:, k] = ndimage.gaussian_filter1d(p[:, k], sigma, mode="nearest")
    f = np.clip(np.minimum(np.arange(len(p)), np.arange(len(p))[::-1]) / (2.0 * sigma), 0, 1)[:, None]
    return p * (1 - f) + q * f


def lane(p, off):
    """Keeps to the right of the direct way where there is room."""
    t = np.gradient(p, axis=0)
    t /= np.hypot(*t.T)[:, None] + 1e-9
    right = np.c_[-t[:, 1], t[:, 0]]
    f = np.clip(np.minimum(np.arange(len(p)), np.arange(len(p))[::-1]) / 24.0, 0, 1)
    room = np.array([SHORE[min(h - 1, max(0, int((z - Z0) // CELL))), min(w - 1, max(0, int((x - X0) // CELL)))] for x, z in p])
    k = ndimage.gaussian_filter1d(off * f * np.clip((room - 40) / 80, 0, 1), 6)
    return p + right * k[:, None]


def way(a, b, ship):
    """Off the quay sideways, round, across, along the quay and in."""
    s = SHIPS[ship]
    l, wide = s["l"], s["b"]

    def out(o):
        yaw = o["yaw"]
        ahead = np.array([-math.sin(yaw), -math.cos(yaw)])
        right = np.array([math.cos(yaw), -math.sin(yaw)])
        return ahead, -ahead if o["side"] == 0 else right * -o["side"]
    pa, pb = np.array([a["x"], a["z"]]), np.array([b["x"], b["z"]])
    fa, oa = out(a)
    fb, ob = out(b)
    if a["side"] == 0:
        start, end = [pa, pa + oa * 70, pa + oa * 130], [pb + ob * 130, pb + ob * 70, pb]
    else:
        g = wide * 0.9 + 6
        start, end = [pa, pa + oa * g, pa + oa * (g + 16) + fa * l * 0.7], [pb + ob * (g + 16) - fb * l * 0.7, pb + ob * g, pb]
    mid = course(start[-1], end[0], s["clear"])
    mid = lane(smooth(resample(mid, 8), 8), {"vapur": 45, "car-ferry": 45, "sea-bus": 80}.get(ship, 22))
    trim = max(1, min(len(mid) // 3, 5))
    line = np.vstack([start, mid[trim:-trim], end])
    return smooth(resample(line, 4), 3.0)


def flat(p, step):
    return [round(float(v), 1) for v in resample(p, step).ravel()]


def main():
    lines = []
    strait = np.vstack([course(a, b, 330)[:-1] for a, b in zip(STRAIT, STRAIT[1:])])
    strait = smooth(resample(strait, 20), 14)
    south, north = lane(strait, 130), lane(strait[::-1], 130)
    # A line that calls twice at a pier has two berths there, one for each direction.
    berths = {line[0]: [berth(p, line[3]) for p in line[6]] for line in LINES}
    block()
    avoid(south, north)
    for id_, tr, en, ship, headway, speed, stops in LINES:
        round_ = berths[id_]
        legs = [flat(way(a, b, ship), 10) for a, b in zip(round_, round_[1:] + round_[:1])]
        print(f"  {id_}: {sum(len(g) for g in legs) * 5 / 1000:.1f} km per round")
        lines.append(dict(id=id_, name=dict(tr=tr, en=en), ship=ship, headway=headway, speed=speed, berths=round_, legs=legs))
    out = dict(piers={k: v[0] for k, v in PIERS.items() if any(b["pier"] == k for g in lines for b in g["berths"])}, ships=SHIPS, lines=lines, strait=dict(south=flat(south, 40), north=flat(north, 40)))
    (HERE / "routes.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("routes.json", (HERE / "routes.json").stat().st_size // 1024, "KB")


main()
