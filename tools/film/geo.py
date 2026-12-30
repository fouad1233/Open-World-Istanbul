"""Metres on the map <-> latitude and longitude, with the numbers of the game's world."""
from __future__ import annotations

import json
from pathlib import Path

WORLD = Path(__file__).resolve().parents[2] / "worlds" / "istanbul" / "world.json"


def _numbers() -> tuple[float, float, float, float]:
    w = json.loads(WORLD.read_text())
    return (*w["origin"], w["metresPerDegree"]["lat"], w["metresPerDegree"]["lon"])


def metres(lat: float, lon: float) -> tuple[float, float]:
    """East and north of the world's origin."""
    lat0, lon0, per_lat, per_lon = _numbers()
    return (lon - lon0) * per_lon, (lat - lat0) * per_lat


def degrees(east: float, north: float) -> tuple[float, float]:
    """Latitude, longitude."""
    lat0, lon0, per_lat, per_lon = _numbers()
    return lat0 + north / per_lat, lon0 + east / per_lon
