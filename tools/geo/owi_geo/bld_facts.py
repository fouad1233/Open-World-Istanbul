"""
What the map says about one building: kind, roof, colours, storeys, heights. Pure functions on the records of
`extract.py`; the numbers are cross-checked here, so later steps may trust every value that is not 0.
"""
from __future__ import annotations

import math
import re

import numpy as np
import shapely
from PIL import ImageColor

# Order = BUILDING_KINDS and ROOF_SHAPES in src/kit/world/tables.ts.
KINDS = ["yes", "apartments", "house", "residential", "office", "commercial", "retail", "industrial", "warehouse", "school", "university", "hospital", "hotel", "public", "mosque", "church", "synagogue", "train_station", "transportation", "stadium", "garage", "roof", "greenhouse", "shed", "historic", "ruins", "tower", "military", "terminal", "hangar", "construction"]
KIND = {k: i for i, k in enumerate(KINDS)}
ROOFS = ["unknown", "flat", "gabled", "hipped", "pyramidal", "skillion", "dome", "round", "mansard", "onion", "cone"]
ROOF = {k: i for i, k in enumerate(ROOFS)}

FLOOR_M = 3.1


def _table(text: str) -> dict[str, str]:
    """'target: a b c' lines -> {a: target, ...}."""
    return {word: line.split(":")[0].strip() for line in text.strip().splitlines() for word in line.split(":")[1].split()}


_BUILDING = {k: k for k in KINDS} | _table("""
    apartments: residence soyak_sitesi block
    residential: residental dormitory gecekondu
    house: detached semidetached_house terrace cabin bungalow villa
    office: central_office data_center teknoloji_firması bank
    retail: supermarket kiosk mall restaurant cafe kafe arcade shop
    industrial: manufacture storage_tank transformer trafo factory
    school: kindergarten okul
    university: college
    hospital: hastane clinic policlinic
    public: government civic fire_station library museum müze cultural community_center sports_centre sports_hall
    mosque: muslim
    church: chapel cathedral monastery christian
    synagogue: jewish
    transportation: bridge
    terminal: airport
    stadium: grandstand
    garage: garages parking
    roof: tent carport pavilion canopy
    shed: hut outbuilding barn stable dovecote guardhouse security_booth toilets container service
    historic: palace castle historical tarihi_bina tomb shrine gate
    tower: column lighthouse
    military: bunker
""")
_AMENITY = _table("""
    school: school prep_school kindergarten childcare driving_school language_school music_school
    university: university college research_institute
    hospital: hospital clinic
    office: bank
    public: police townhall library courthouse community_centre public_building fire_station post_office theatre arts_centre conference_centre exhibition_centre social_centre social_facility events_venue prison cinema public_bath
    retail: restaurant cafe fast_food bar pub marketplace food_court ice_cream fuel car_wash pharmacy nightclub
    transportation: ferry_terminal bus_station
    roof: shelter
    garage: parking
    shed: toilets security_booth checkpoint
    historic: fountain
""")
_TOURISM = _table("""
    hotel: hotel motel hostel guest_house apartment
    public: museum gallery aquarium
    historic: attraction
""")
_HISTORIC = _table("""
    ruins: ruins
    historic: yes building tomb city_gate castle fountain manor monument heritage aqueduct citywalls
    church: church
    mosque: mosque
    tower: tower
""")
_FAITH = {"muslim": "mosque", "alevi": "mosque", "christian": "church", "jewish": "synagogue"}
# Turkish names say what a building is more often than the tags do.
_NAMES = [(re.compile(p, re.I), k) for p, k in (
    (r"\b(camii?|camisi|mescidi?)\b", "mosque"), (r"\b(kilisesi|şapeli|church)\b", "church"), (r"\bsinagogu?\b", "synagogue"),
    (r"\b(türbesi|medresesi|hamamı|çeşmesi|sebili|sarnıcı|kasrı|köşkü|sarayı)\b", "historic"), (r"\b(okulu|ilkokulu|ortaokulu|lisesi|koleji|anaokulu|kreş)\b", "school"),
    (r"\b(fakültesi|üniversitesi|enstitüsü|yüksekokulu)\b", "university"), (r"\b(hastanesi|tıp merkezi|sağlık ocağı|aile sağlığı)\b", "hospital"),
    (r"\b(otel|oteli|hotel|pansiyon)\b", "hotel"), (r"\b(plaza|iş merkezi|iş hanı|business)\b", "office"), (r"\b(avm|alışveriş|çarşısı|hanı|pasajı)\b", "commercial"),
    (r"\b(iskelesi|vapur iskelesi|terminali|otogarı|deniz otobüsü)\b", "transportation"), (r"\b(fabrikası|sanayi|atölyesi)\b", "industrial"), (r"\b(belediyesi|müdürlüğü|karakolu|kaymakamlığı|kütüphanesi|müzesi|kültür merkezi|muhtarlığı)\b", "public"),
    (r"\b(apartmanı|apartman|apt\.?|sitesi|konutları|evleri|rezidans|residence)\b", "apartments"),
)]
WORSHIP = frozenset(KIND[k] for k in ("mosque", "church", "synagogue"))


def kind_of(b: dict) -> int:
    """Index into KINDS. Worship always wins, other tags only where the building tag says nothing."""
    base = _BUILDING.get((b["kind"] or "yes").lower(), "yes")
    faith = _FAITH.get(b["religion"])
    if (b["kind"] or "") == "religious":
        base = faith or "public"
    if base in ("roof", "tower", "construction", "ruins"):
        return KIND[base]
    if b["amenity"] == "place_of_worship":
        return KIND[faith or (base if base in ("church", "synagogue") else "mosque")]
    if base != "yes":
        return KIND[base]
    named = next((k for p, k in _NAMES if b["name"] and p.search(b["name"])), None)
    found = (
        _TOURISM.get(b["tourism"]) or _AMENITY.get(b["amenity"])
        or ("retail" if b["shop"] and b["shop"] != "vacant" else None)
        or _HISTORIC.get(b["historic"]) or named
        or (("public" if b["office"] in ("government", "diplomatic") else "office") if b["office"] else None)
    )
    return KIND[found or "yes"]


_ROOF_ALIAS = {"side_hipped": "hipped", "half-hipped": "hipped", "quadruple_saltbox": "gabled", "saltbox": "gabled", "pyramid": "pyramidal", "gambrel": "mansard"}


def roof_of(b: dict) -> int:
    v = b["roof"] or ""
    return ROOF.get(_ROOF_ALIAS.get(v, v), 0)


_COLOURS = {"turuncu": "#c46a3a", "kırmızı": "#a5443a", "beyaz": "#f2f0ea", "gri": "#8c8c8c", "sarı": "#e0c060", "mavi": "#4a6fa5", "yeşil": "#5f7f55", "krem": "#efe4c8", "kahverengi": "#7a5236", "pembe": "#d9a0a0"}


def colour_of(text: str | None) -> int:
    """Hex or a colour name in English or Turkish -> 0x1RRGGBB, 0 = none."""
    if not text:
        return 0
    v = text.split(";")[0].strip().lower().replace(" ", "").replace("_", "").replace("-", "")
    v = _COLOURS.get(v, v)
    if re.fullmatch(r"[0-9a-f]{6}", v):
        v = "#" + v
    try:
        r, g, b = ImageColor.getrgb(v)[:3]
    except ValueError:
        return 0
    return 0x1000000 | r << 16 | g << 8 | b


def is_stamp(b: dict) -> bool:
    """
    One mapper gave 10,000 houses in Zeytinburnu the same 13 m, 4 floors and the same hipped roof, from 34 m2
    sheds to 480 m2 blocks. That is a template, not a survey: these values count as unknown.
    """
    return b["height"] == 13 and b["levels"] == 4 and b["roof"] == "hipped" and b["roof_colour"] == "#a1634f"


def heights_of(b: dict, kind: int) -> tuple[float, int, float, float]:
    """(wall top, floors, bottom, roof height), 0 = the map does not say, or says something impossible."""
    if is_stamp(b):
        return 0.0, 0, 0.0, 0.0
    height = b["height"] if b["height"] and b["height"] >= 2 else 0.0
    levels = min(int(math.ceil(b["levels"])), 120) if b["levels"] and b["levels"] > 0 else 0
    if height and levels and kind not in WORSHIP and kind not in (KIND["tower"], KIND["roof"], KIND["stadium"], KIND["industrial"]) and "Kulesi" not in (b["name"] or ""):
        per_floor = height / levels
        # Two imports are wrong here: heights measured from sea level (35 floors "275 m") and noise on huts.
        if per_floor < 2.2 or (per_floor > 6 and (levels >= 10 or levels <= 2)):
            height = 0.0
    bottom = b["min_height"] or (b["min_level"] or 0) * FLOOR_M
    roof = b["roof_height"] or (b["roof_levels"] or 0) * 2.6
    flat = roof_of(b) in (0, ROOF["flat"])
    if flat:
        roof = 0.0 if roof_of(b) else roof
    if height and roof and height - roof >= 2.4:
        height -= roof
    if bottom < 0 or (height and bottom >= height):
        bottom = 0.0
    return float(height), levels, float(bottom), float(max(roof, 0.0))


def same_import(records: list[dict], mapped: np.ndarray, reach: float = 250.0) -> int:
    """
    Heights measured from sea level give themselves away by the storeys beside them. Parts of the same import that have no
    storeys pass that test, so they go when a rejected height nearly as large stands within `reach` metres. Changes `mapped`.
    """
    given = np.array([b["height"] or 0.0 for b in records])
    tall = given > 60
    wrong = np.flatnonzero(tall & (mapped[:, 0] == 0) & (mapped[:, 1] > 0))
    alone = np.flatnonzero(tall & (mapped[:, 0] > 0) & (mapped[:, 1] == 0))
    if not len(wrong) or not len(alone):
        return 0
    middle = lambda k: shapely.get_coordinates(shapely.centroid(np.array([records[i]["poly"] for i in k])))
    a, b = middle(alone), middle(wrong)
    near = np.hypot(*(a[:, None] - b[None]).transpose(2, 0, 1)) < reach
    gone = alone[(near & (np.abs(given[alone][:, None] - given[wrong][None]) < 8)).any(1)]
    mapped[gone, 0] = mapped[gone, 3] = 0
    return len(gone)


def lower_podiums(mapped, parts_of: dict[int, list[int]], kinds) -> int:
    """
    An outline that stays next to its parts is what they leave uncovered: the podium of a tower. The map gives it
    the height of the tower, so it takes the lowest part that stands on the ground, or two floors. Changes
    `mapped` (height, floors, bottom, roof) in place.
    """
    changed = 0
    for o, parts in parts_of.items():
        tops = [(max(mapped[p][0], mapped[p][1] * FLOOR_M), mapped[p][2]) for p in parts if kinds[p] != KIND["roof"]]
        highest = max((t for t, _ in tops), default=0)
        own = max(mapped[o][0], mapped[o][1] * FLOOR_M)
        if not highest or (own and own < 0.85 * highest):
            continue
        low = [t for t, bottom in tops if 0 < t < 0.6 * highest and bottom == 0]
        top = min(low) if low else min(2 * FLOOR_M, highest * 0.6)
        mapped[o] = (0.0, max(1, round(top / FLOOR_M)), 0.0, 0.0)
        changed += 1
    return changed
