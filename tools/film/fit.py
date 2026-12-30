"""Levelling a fresh reconstruction, and setting a path on the map from corners of buildings."""
from __future__ import annotations

from typing import NamedTuple

import numpy as np

from camera import EYE, distort, similarity, triangulate, undistort

# Metres per second: gives a fresh path a believable scale until `fix` measures it.
WALK = 1.4
# How far `fix` may lean the levelled path, radians.
LEAN = np.radians(1.5)


class Corner(NamedTuple):
    east: float
    north: float
    height: float | None  # above the ground; None: free
    sightings: list[tuple[float, float, float]]  # second, x, y


def upright(turns: np.ndarray) -> np.ndarray:
    """Rotation level<-model. The right edge of an upright phone stays horizontal; the pictures' own up only breaks ties on a straight walk."""
    right, up = turns[:, 0, :], -turns[:, 1, :].mean(0)
    up /= np.linalg.norm(up)
    _, v = np.linalg.eigh(right.T @ right + 0.02 * len(turns) * (np.eye(3) - np.outer(up, up)))
    z = v[:, 0] * np.sign(v[:, 0] @ up)
    x = np.cross([0, 1, 0], z)
    x /= np.linalg.norm(x)
    return np.array([x, np.cross(z, x), z])


def walking_scale(times: np.ndarray, centres: np.ndarray) -> float:
    speed = np.linalg.norm(np.diff(centres, axis=0), axis=1) / np.diff(times)
    return float(WALK / max(np.median(speed), 1e-9))


def turn_about(v: np.ndarray) -> np.ndarray:
    """Rotation matrix of a rotation vector (Rodrigues)."""
    angle = np.linalg.norm(v)
    if angle < 1e-12:
        return np.eye(3)
    x, y, z = v / angle
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(angle) * k + (1 - np.cos(angle)) * k @ k


def least_squares(residuals, start: np.ndarray, steps: int = 60) -> tuple[np.ndarray, float]:
    """Levenberg-Marquardt with a numeric Jacobian."""
    x, r, damp = start.astype(float), residuals(start), 1e-2
    for _ in range(steps):
        jac = np.array([(residuals(x + e) - r) / 1e-6 for e in np.eye(len(x)) * 1e-6]).T
        a, g = jac.T @ jac, jac.T @ r
        step = np.linalg.solve(a + damp * (np.diag(np.diag(a)) + 1e-9 * np.eye(len(x))), -g)
        new = residuals(x + step)
        if new @ new < r @ r:
            x, r, damp = x + step, new, damp / 3
        else:
            damp *= 5
        if damp > 1e8:
            break
    return x, float(r @ r)


def starts(road, corners: list[Corner], flat: np.ndarray) -> list[tuple[float, float, np.ndarray]]:
    """First guesses (yaw, log scale, shift): from the triangulated corners, and eight directions in case those are poor."""
    points, targets, centres, forwards = [], [], [], []
    for c, target in zip(corners, flat):
        rays = []
        for second, x, y in c.sightings:
            centre, turn = road.camera(second)
            d = turn.T @ np.append(undistort(road.lens, (x, y)), 1.0)
            rays.append((centre, d / np.linalg.norm(d)))
            centres.append(centre)
            forwards.append(turn[2])
        try:
            points.append(triangulate([r[0] for r in rays], [r[1] for r in rays])[:2])
            targets.append(target)
        except ValueError:
            pass
    out = []
    if len(points) >= 2:
        s, r, t = similarity(np.array(points), np.array(targets))
        out.append((np.arctan2(r[1, 0], r[0, 0]), np.log(s), t))
    centre, forward = np.mean(centres, axis=0), np.mean(forwards, axis=0)
    for yaw in np.arange(8) * np.pi / 4:
        turn = turn_about(np.array([0, 0, yaw]))
        out.append((yaw, 0.0, -(turn @ (centre + 25 * forward))[:2]))
    return out


def fit(road, corners: list[Corner]) -> tuple[float, np.ndarray, np.ndarray]:
    """Scale, rotation, shift that put the road's cameras on the map, from the pixel errors of the corners."""
    seen = []
    for number, c in enumerate(corners):
        first = road.camera(c.sightings[0][0])[0]
        for second, x, y in c.sightings:
            centre, turn = road.camera(second)
            seen.append((number, centre, turn, np.array([x, y]), first))
    free = [i for i, c in enumerate(corners) if c.height is None]
    flat = np.array([[c.east, c.north] for c in corners])
    middle = flat.mean(0)

    def unpack(q):
        # q: yaw, lean east, lean north, log scale, shift east and north, free heights
        rotation = turn_about(np.array([q[1], q[2], 0])) @ turn_about(np.array([0, 0, q[0]]))
        heights = [c.height for c in corners]
        for i, h in zip(free, q[6:]):
            heights[i] = h
        return rotation, np.exp(np.clip(q[3], -9, 9)), np.array([*(q[4:6] + middle), 0.0]), heights

    def residuals(q):
        rotation, scale, shift, heights = unpack(q)
        out = [q[1] / LEAN, q[2] / LEAN]
        for number, centre, turn, pixel, first in seen:
            at = scale * rotation @ centre + shift
            # The ground of a corner is EYE below the camera where it was first marked.
            ground = scale * (rotation @ first)[2] - EYE
            p = np.array([*flat[number], ground + heights[number]])
            d = turn @ rotation.T @ (p - at)
            if d[2] < 0.1:
                out += [100 - 20 * d[2]] * 2
                continue
            miss = (distort(road.lens, d[:2] / d[2]) - pixel) / 5
            # Soft L1: one wrong click must not drag the whole path.
            size = np.linalg.norm(miss)
            out += list(miss * np.sqrt(2 * (np.sqrt(1 + size * size) - 1)) / max(size, 1e-9))
        return np.array(out)

    best = None
    for yaw, log_scale, offset in starts(road, corners, flat - middle):
        q, cost = least_squares(residuals, np.array([yaw, 0, 0, log_scale, *offset, *[3.0] * len(free)]))
        if best is None or cost < best[1]:
            best = q, cost
    rotation, scale, shift, _ = unpack(best[0])
    shift[2] = EYE - scale * np.median((road.centres @ rotation.T)[:, 2])
    return float(scale), rotation, shift


def sway(road, corners: list[Corner], centres: np.ndarray) -> float:
    """Metres the path moves, at most, when one corner is left out: how far to trust it, which small errors at the corners do not tell."""
    worst = 0.0
    for i in range(len(corners)):
        rest = corners[:i] + corners[i + 1:]
        if len({(c.east, c.north) for c in rest}) < 3:
            continue
        scale, rotation, shift = fit(road, rest)
        moved = scale * road.centres @ rotation.T + shift - centres
        worst = max(worst, float(np.median(np.linalg.norm(moved[:, :2], axis=1))))
    return worst
