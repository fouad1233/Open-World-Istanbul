"""
Checks the geometry of the buildings step on a street of four invented houses: `python -m owi_geo.bld_test`.

       shed
    [A][B][C]    [D]     z = -15 .. -5
    ==================   road along z = 0, 6 m wide
"""
from __future__ import annotations

from collections import Counter

import numpy as np
import shapely
from shapely.geometry import box

from . import bld_clean, bld_edges, bld_facts, bld_places
from .bld_boost import Boost

_BLANK = dict(n=0, part=False, kind="yes", height=None, min_height=None, levels=None, min_level=None, roof=None, roof_height=None, roof_levels=None, colour=None, roof_colour=None, material=None, name=None, amenity=None, religion=None, shop=None, tourism=None, historic=None, office=None, layer=0, location=None)
_ROAD = dict(cls="residential", indoor=False, name="Çınar Sokak", lanes=None, lanes_fwd=None, lanes_back=None, oneway="", width=6.0, service="", tunnel=False, bridge=False, layer=0)


def building(oid: str, poly, **tags) -> dict:
    return {**_BLANK, "id": oid, "poly": poly, **tags}


def test_clean() -> None:
    noisy = shapely.Polygon([(0, 0), (5, 0.02), (10, 0), (10, 10), (10, 10), (5, 10), (0, 10)])
    out = bld_clean.tidy(np.array([noisy, shapely.Polygon([(0, 0), (10, 10), (10, 0), (0, 10)])]))
    assert shapely.get_num_coordinates(out[0]) == 5 and shapely.is_valid(out).all()
    records = [building("w1", box(0, 0, 20, 20)), building("w2", box(5, 5, 9, 9)), building("w3", box(0, 30, 2, 32)), building("w4", box(40, 0, 60, 20), height=60), building("w5", box(40, 0, 50, 20), part=True, height=60), building("w6", box(50, 0, 60, 20), part=True, height=9)]
    kinds = np.zeros(6, int)
    keep, outline = bld_clean.select(records, bld_clean.tidy(np.array([r["poly"] for r in records])), kinds, np.zeros(6), Counter())
    assert keep.tolist() == [True, False, False, False, True, True], keep
    assert outline == {4: 3, 5: 3}


def test_facts() -> None:
    kind = lambda **t: bld_facts.KINDS[bld_facts.kind_of(building("w1", None, **t))]
    assert kind(amenity="place_of_worship", religion="muslim") == "mosque" and kind(kind="public", amenity="place_of_worship", religion="christian") == "church"
    assert kind(shop="bakery") == "retail" and kind(kind="apartments", shop="bakery") == "apartments" and kind(name="Atatürk İlkokulu") == "school"
    assert bld_facts.colour_of("#A1634F") == 0x1A1634F and bld_facts.colour_of("Light grey") == 0x1D3D3D3 and bld_facts.colour_of("Turuncu") and not bld_facts.colour_of("many")
    assert bld_facts.heights_of(building("w1", None, height=275, levels=35), 0)[:2] == (0.0, 35)
    towers = [building("w1", shapely.box(0, 0, 30, 30), height=275, levels=35), building("w2", shapely.box(60, 0, 72, 12), height=272), building("w3", shapely.box(900, 0, 912, 12), height=272)]
    facts_of = np.array([bld_facts.heights_of(b, 0) for b in towers])
    assert bld_facts.same_import(towers, facts_of) == 1 and facts_of[:, 0].tolist() == [0, 0, 272]
    mapped = [[60.0, 0, 0.0, 0.0], [60.0, 0, 0.0, 0.0], [9.0, 0, 0.0, 0.0]]
    assert bld_facts.lower_podiums(mapped, {0: [1, 2]}, [0, 0, 0]) == 1 and mapped[0][:2] == (0.0, 3)


def test_walls() -> None:
    houses = [box(0, -15, 8, -5), box(8, -15, 16, -5), box(16.2, -15, 24, -5), box(40, -15, 48, -5), box(8, -24, 12, -20)]
    polys = bld_clean.tidy(np.array(houses))
    e = bld_edges.edges_of(polys)
    tree = shapely.STRtree(polys)
    inward = shapely.points(e.middle(np.arange(len(e.xy))) - e.normal * 0.1)
    assert shapely.contains(polys[e.building], inward).all(), "normals must point outwards"
    roads = bld_edges.Roads([{**_ROAD, "pts": np.array([(-50.0, 0.0), (90.0, 0.0)])}], [])
    touch = bld_edges.touching(e, polys, slice(0, len(e.xy)), tree)
    party = bld_edges.party_edges(e, touch, np.full(5, 12.0), np.zeros(5))
    assert np.bincount(e.building[party], minlength=5).tolist() == [1, 2, 1, 0, 0]
    assert np.bincount(e.building[bld_edges.party_edges(e, touch, np.array([12.0, 4, 12, 12, 3]), np.zeros(5))], minlength=5).tolist() == [0, 2, 0, 0, 0], "a low neighbour hides nothing"
    look = np.flatnonzero(e.outer & ~party)
    street = np.array(["", "", "", "", ""])
    contacts = bld_edges.street_contacts(e, polys, tree, np.zeros(5, bool), roads, street, look)
    assert sorted(e.building[contacts["edge"]].tolist()) == [0, 1, 2, 3], "every house faces the road once, the shed does not"
    assert np.allclose(e.normal[contacts["edge"]], (0, 1)) and np.allclose(contacts["distance"], 2)
    doors = bld_edges.door_edges(e, party, contacts, np.zeros(len(e.xy)), 5)
    assert set(doors[:4]) == set(contacts["edge"])

    tags = {}
    pois = [dict(id=f"n{i}", key=k, value=v, x=x, z=z, name="Ada", tags=tags) for i, (k, v, x, z) in enumerate([("shop", "bakery", 3, -10), ("shop", "books", 3.2, -10), ("shop", "tea", 4, 2), ("amenity", "bench", 30, -4), ("highway", "bus_stop", 60, 4)])]
    log: Counter = Counter()
    found = bld_places.places(pois, {}, bld_places.Fronts(e, party, contacts, doors), polys, tree, np.zeros(5, bool), roads, log)
    shops = [p for p in found if p["trade"]]
    assert all(p["home"] == 0 and abs(p["z"] + 5 - 0.15) < 1e-9 and abs(abs(p["yaw"]) - np.pi) < 1e-9 and p["name"] is None for p in shops)
    xs = sorted(p["x"] for p in shops)
    assert min(np.diff(xs)) > 2.5 and 0 < xs[0] and xs[-1] < 8
    bench, stop = (next(p for p in found if p["type"] == t) for t in ("amenity.bench", "highway.bus_stop"))
    assert bench["home"] == -1 and abs(abs(bench["yaw"]) - np.pi) < 1e-9 and abs(stop["yaw"]) < 1e-9 and stop["name"] == "Ada"


def test_boost() -> None:
    rng = np.random.default_rng(0)
    x = rng.normal(size=(4000, 6))
    y = np.sin(2 * x[:, 0]) + x[:, 1] * (x[:, 2] > 0)
    p = Boost(rounds=150).fit(x[:3000], y[:3000], np.ones(3000)).predict(x[3000:])
    assert np.sqrt(np.mean((p - y[3000:]) ** 2)) < 0.4 * y.std()


if __name__ == "__main__":
    for name, test in [(k, v) for k, v in globals().items() if k.startswith("test_")]:
        test()
        print("ok", name)
