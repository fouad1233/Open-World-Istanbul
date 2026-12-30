"""The solved path of a camera: one folder with road.npz (from `solve`) and fix.json (from `fix`)."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from camera import project, ray, triangulate


class Road:
    """Cameras in levelled metres (z up): from the walking speed at first, on the map once `place` has run."""

    def __init__(self, folder: Path) -> None:
        self.folder = Path(folder)
        if not (self.folder / "road.npz").is_file():
            raise SystemExit(f"No path in {folder}: run `path.py solve <film> -o {folder}` first.")
        d = np.load(self.folder / "road.npz")
        self.times, self.turns, self.centres = d["times"], d["turns"], d["centres"]
        self.lens, self.size = d["lens"], (int(d["size"][0]), int(d["size"][1]))
        fix = self.folder / "fix.json"
        self.fixed = fix.is_file()
        if self.fixed:
            f = json.loads(fix.read_text())
            self.place(f["scale"], np.array(f["rotation"]), np.array(f["shift"]))

    def place(self, scale: float, rotation: np.ndarray, shift: np.ndarray) -> None:
        self.centres = scale * self.centres @ rotation.T + shift
        self.turns = self.turns @ rotation.T

    def save_fix(self, scale: float, rotation: np.ndarray, shift: np.ndarray) -> None:
        (self.folder / "fix.json").write_text(json.dumps({"scale": scale, "rotation": rotation.tolist(), "shift": shift.tolist()}))

    def index(self, second: float) -> int:
        i = int(np.argmin(abs(self.times - second)))
        if abs(self.times[i] - second) > 1:
            raise SystemExit(f"The path has no picture near second {second:g}; it covers {self.times[0]:.1f} to {self.times[-1]:.1f}.")
        return i

    def camera(self, second: float) -> tuple[np.ndarray, np.ndarray]:
        """Centre and rotation camera<-world, between the two solved pictures around the second."""
        i = self.index(second)
        j = int(np.clip(i + (1 if second > self.times[i] else -1), 0, len(self.times) - 1))
        gap = abs(self.times[j] - self.times[i])
        k = abs(second - self.times[i]) / gap if 0 < gap < 1 else 0.0
        u, _, vt = np.linalg.svd((1 - k) * self.turns[i] + k * self.turns[j])
        return (1 - k) * self.centres[i] + k * self.centres[j], u @ vt

    def ray(self, second: float, x: float, y: float) -> tuple[np.ndarray, np.ndarray]:
        centre, turn = self.camera(second)
        return centre, ray(self.lens, turn, (x, y))

    def point(self, sightings: list[tuple[float, float, float]]) -> tuple[np.ndarray, float]:
        """A point seen at (second, x, y) in several pictures: position and largest error in pixels."""
        rays = [self.ray(*s) for s in sightings]
        p = triangulate([c for c, _ in rays], [d for _, d in rays])
        errors = []
        for second, x, y in sightings:
            centre, turn = self.camera(second)
            seen = project(self.lens, turn, centre, p)
            if seen is None:
                raise ValueError("The rays meet behind the camera: check the pixels and take pictures farther apart.")
            errors.append(float(np.linalg.norm(seen - [x, y])))
        return p, max(errors)
