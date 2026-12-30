#!/usr/bin/env python3
"""
Where the camera of a film was.

    path.py solve walk.mp4 [--from 45] [--to 137] -o shots/film/road
    path.py fix shots/film/road corners.txt
    path.py view shots/film/road 57.5
    path.py ground shots/film/road 57.5 540 1300
    path.py point shots/film/road 57.5:540,800 59:610,790

corners.txt, one corner of a building of the map per line (pixels of the full picture):
    <lat> <lon> <height above the ground, or -> <second>:<x>,<y> <second>:<x>,<y> ...
"""
from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np

from camera import EYE, on_ground
from fit import Corner, fit, sway
from geo import degrees, metres
from road import Road

# Degrees between the directions to a point below which its distance is not to be trusted.
MIN_ANGLE = 4


def sighting(text: str) -> tuple[float, float, float]:
    try:
        second, pixel = text.split(":")
        x, y = pixel.split(",")
        return float(second), float(x), float(y)
    except ValueError:
        raise SystemExit(f"Not <second>:<x>,<y>: {text}") from None


def read_corners(path: Path) -> list[Corner]:
    corners = []
    for line in path.read_text().splitlines():
        parts = line.split("#")[0].split()
        if not parts:
            continue
        if len(parts) < 4:
            raise SystemExit(f"A corner is <lat> <lon> <height or -> <second>:<x>,<y> ...: {line}")
        east, north = metres(float(parts[0]), float(parts[1]))
        height = None if parts[2] == "-" else float(parts[2])
        corners.append(Corner(east, north, height, [sighting(s) for s in parts[3:]]))
    if len({(c.east, c.north) for c in corners}) < 3:
        raise SystemExit("At least three different corners are needed, better five.")
    return corners


def placed(folder: Path) -> Road:
    road = Road(folder)
    if not road.fixed:
        raise SystemExit(f"The path is not on the map yet: run `path.py fix {folder} corners.txt`.")
    return road


def where(p: np.ndarray) -> str:
    lat, lon = degrees(p[0], p[1])
    return f"{lat:.6f},{lon:.6f}"


def run_solve(a: argparse.Namespace) -> None:
    from solve import solve
    from video import Film

    film = Film(a.film)
    end = min(a.to if a.to is not None else film.duration, film.duration)
    solve(film, a.start, end, a.out)


def run_fix(a: argparse.Namespace) -> None:
    corners = read_corners(a.corners)
    (a.road / "fix.json").unlink(missing_ok=True)
    road = Road(a.road)
    scale, rotation, shift = fit(road, corners)
    road.save_fix(scale, rotation, shift)
    spread = sway(road, corners, scale * road.centres @ rotation.T + shift)
    road.place(scale, rotation, shift)
    misses = []
    for number, c in enumerate(corners, 1):
        flat = np.array([c.east, c.north])
        off, above = [], []
        for second, x, y in c.sightings:
            # How far the ray of this pixel passes beside the corner, seen from above, and how high it is there.
            centre, d = road.ray(second, x, y)
            along = float((flat - centre[:2]) @ d[:2] / (d[:2] @ d[:2]))
            off.append(float(np.linalg.norm(centre[:2] + along * d[:2] - flat)))
            above.append(float(centre[2] + along * d[2] - (road.camera(c.sightings[0][0])[0][2] - EYE)))
        misses.append(max(off))
        print(f"corner {number} at {where(flat)}: off by {max(off):.2f} m, {np.mean(above):.1f} m above the ground")
    print(f"mean {np.mean(misses):.2f} m, worst {max(misses):.2f} m; the walking-speed scale was corrected by {scale:.2f}")
    if spread:
        print(f"leaving out one corner moves the path by up to {spread:.1f} m: corners all around the walk make this smaller")
    if max(misses) > 3:
        print("Over 3 m: check which corner of the map each pixel is, and take corners in different directions and at different seconds.")


def run_view(a: argparse.Namespace) -> None:
    road = placed(a.road)
    centre, turn = road.camera(a.second)
    forward = turn[2]
    heading = math.degrees(math.atan2(forward[0], forward[1])) % 360
    pitch = math.degrees(math.asin(np.clip(forward[2], -1, 1)))
    w, h = road.size
    fov = 2 * math.degrees(math.atan(h / 2 / road.lens[0]))
    print(f"s{a.second:g} at={where(centre)} heading={heading:.1f} pitch={pitch:.1f} height={EYE} fov={fov:.1f}")


def run_ground(a: argparse.Namespace) -> None:
    road = placed(a.road)
    p = on_ground(*road.ray(a.second, a.x, a.y))
    print(f"{where(p)}  {np.linalg.norm(p[:2] - road.camera(a.second)[0][:2]):.1f} m from the camera")


def run_point(a: argparse.Namespace) -> None:
    road = placed(a.road)
    sightings = [sighting(s) for s in a.sightings]
    if len(sightings) < 2:
        raise SystemExit("A point needs two or more pictures.")
    p, error = road.point(sightings)
    print(f"{where(p)}  height {p[2] - road.camera(sightings[0][0])[0][2] + EYE:.2f} m  error {error:.1f} px")
    to = [p - road.camera(second)[0] for second, _, _ in sightings]
    angle = math.degrees(max(math.acos(np.clip(a @ b / np.linalg.norm(a) / np.linalg.norm(b), -1, 1)) for a in to for b in to))
    # Seen from nearly the same direction, a pixel of error moves the point by metres along the rays.
    if angle < MIN_ANGLE:
        print(f"seen from directions only {angle:.1f} degrees apart: the distance is a guess, take a picture farther to the side")


def main() -> None:
    top = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = top.add_subparsers(required=True)
    p = commands.add_parser("solve", help="path of the camera, up to scale")
    p.add_argument("film")
    p.add_argument("--from", dest="start", type=float, default=0)
    p.add_argument("--to", type=float)
    p.add_argument("-o", dest="out", type=Path, required=True, help="folder of the path")
    p.set_defaults(run=run_solve)
    p = commands.add_parser("fix", help="set the path on the map")
    p.add_argument("road", type=Path)
    p.add_argument("corners", type=Path)
    p.set_defaults(run=run_fix)
    p = commands.add_parser("view", help="a line for the game's screenshot tour")
    p.add_argument("road", type=Path)
    p.add_argument("second", type=float)
    p.set_defaults(run=run_view)
    p = commands.add_parser("ground", help="where a pixel meets the ground")
    p.add_argument("road", type=Path)
    p.add_argument("second", type=float)
    p.add_argument("x", type=float)
    p.add_argument("y", type=float)
    p.set_defaults(run=run_ground)
    p = commands.add_parser("point", help="a point seen in several pictures")
    p.add_argument("road", type=Path)
    p.add_argument("sightings", nargs="+", metavar="second:x,y")
    p.set_defaults(run=run_point)
    a = top.parse_args()
    try:
        a.run(a)
    except ValueError as e:
        raise SystemExit(str(e)) from None


if __name__ == "__main__":
    main()
