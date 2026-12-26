"""Cuts the recordings into the game's sound files: `public/sounds/*.mp3` and `src/modules/engine/audio/samples/takes.ts`.

    python tools/sounds/cut.py <folder with the downloads, named <freesound id>.mp3> [family ...]

Every file holds several takes one after the other. A loop is written with a bit of itself before and behind: MP3 decoders shift
the sound by up to 50 ms, and in a periodic sound any window of the right length is a perfect loop.
"""
import json
import os
import pathlib
import subprocess
import sys

os.environ.setdefault("OMP_NUM_THREADS", "1")

import numpy as np
from scipy.signal import butter, sosfiltfilt

from loops import level_out, loop, straighten
from meter import lufs, load

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT, TABLE = ROOT / "public/sounds", ROOT / "src/modules/engine/audio/samples/takes.ts"
RATE, MARGIN, GAP = 32000, 0.12, 0.05
LEVEL = -20

# Recording, from, to (s), line of the spectrum to follow (Hz, 0 = steady enough) and rpm per Hz of that line (or the rpm itself);
# last, where another car hums in the background, the frequency below which everything goes.
# Rpm are those of the game's engine: a V10 fires at 200 Hz at 2400 rpm, a six at 4000.
ENGINES = {
    "i3": [(566550, 291, 299, 0, 850), (566550, 75, 82, 36.2, 40), (522221, 31.2, 34.5, 128, 20), (522221, 9.5, 10.4, 100, 40), (522221, 2.15, 2.85, 135, 40)],
    "i4": [(522225, 3, 13, 200, 4), (566550, 57, 66, 46.8, 30), (522221, 31.2, 34.5, 128, 15), (522221, 9.5, 10.4, 100, 30), (522221, 2.15, 2.85, 135, 30)],
    "i6": [(585215, 0.5, 7.5, 56.2, 13.7), (496171, 1.6, 3.0, 103, 20), (496171, 12, 17.4, 169, 20), (496171, 21.4, 22.6, 240, 20), (496171, 23.7, 24.9, 345, 20)],
    "v6": [(391671, 24, 32, 0, 750), (391671, 57, 59.4, 66, 22), (496171, 1.6, 3.0, 103, 20), (585215, 10.7, 12.2, 200, 17, 135), (496171, 21.4, 22.6, 240, 20), (496171, 23.7, 24.9, 345, 20)],
    "v8": [(391671, 43, 52, 0, 680), (391671, 57, 59.4, 66, 20), (391671, 61.3, 64, 96, 20), (585215, 10.7, 12.2, 200, 15, 135), (496171, 21.4, 22.6, 240, 17), (496171, 23.7, 24.9, 345, 16)],
    "v10": [(585215, 0.5, 7.5, 56.2, 16), (585215, 10.7, 12.2, 200, 12, 135), (496171, 21.4, 22.6, 240, 13), (496171, 23.7, 24.9, 345, 13)],
    "diesel": [(448217, 69, 74, 60, 14), (448217, 30.6, 35, 60, 30), (448217, 43.8, 46.8, 79, 30), (448217, 35.7, 36.9, 102, 30)],
    "truck": [(610771, 30, 38, 75.2, 7.8), (546740, 19.0, 20.5, 72, 19)],
    "bus": [(66792, 28, 36, 116.8, 5.4), (66792, 46.5, 48.6, 70, 18)],
    "moto": [(641223, 56, 64, 67.2, 18.7), (641223, 202.8, 206, 45, 60), (641223, 189.6, 195.4, 76.8, 60), (641223, 42.9, 44.1, 92, 60)],
    "scooter": [(158891, 250, 258, 89.5, 19.5), (158891, 197.5, 200.8, 44.5, 60), (158891, 178, 180.6, 62, 60), (158891, 56.8, 57.9, 90, 60)],
    "outboard": [(454201, 6, 16, 0, 1100), (637744, 60, 68, 148.2, 30)],
    "marine": [(570907, 28, 38, 0, 330), (264864, 5, 13, 61, 9.5)],
    "propeller": [(322321, 215, 219, 66.5, 20), (322321, 34, 42, 72.2, 30)],
    "rotor": [(862786, 12, 24, 0, 350)],
}
# Everything below this many Hz goes; 38 for the others.
FLOOR = {"marine": 32, "rotor": 30, "propeller": 32, "truck": 32, "bus": 32}

# One-shots and other loops: file, name -> [(recording, from, to, kind)]; kind `once`, `tone` = loop of a steady tone,
# `chain` = all pieces melt into one loop.
OTHERS = {
    "cabin": {
        "vehicle.door-close": [(522220, 4.17, 4.7, "once"), (522220, 5.3, 5.85, "once"), (522220, 6.4, 6.95, "once")],
        "vehicle.gear": [(675264, 5.27, 5.8, "once"), (675264, 7.45, 8.2, "once"), (675264, 21.2, 21.8, "once"), (675264, 29.72, 30.2, "once")],
        "vehicle.handbrake": [(439251, 1.32, 1.98, "once")],
        "vehicle.starter": [(566550, 47.27, 48.45, "once")],
    },
    "street": {
        "horn.car": [(436589, 0.06, 0.66, "tone")],
        "tyre.skid": [(71737, 4.08, 4.78, "chain"), (71736, 5.95, 6.5, "chain"), (71737, 5.8, 6.35, "chain")],
        "vehicle.air-brake": [(504865, 0.0, 1.5, "once")],
    },
}


def high(x: np.ndarray, hz: float) -> np.ndarray:
    return sosfiltfilt(butter(2, hz, "high", fs=RATE, output="sos"), x)


def tame(x: np.ndarray, most: float = 4.0) -> np.ndarray:
    """Pulls down whatever sticks out of the smooth spectrum between 1.2 and 7 kHz by more than `most` dB."""
    n = len(x)
    z, f = np.fft.rfft(x), np.fft.rfftfreq(n, 1 / RATE)
    grid = np.geomspace(300, 14000, 260)
    power = np.concatenate([[0], np.cumsum(np.abs(z) ** 2)])
    edge = np.searchsorted(f, np.concatenate([grid / 1.0075, [grid[-1] * 1.0075]]))
    db = 10 * np.log10((power[np.maximum(edge[1:], edge[:-1] + 1)] - power[edge[:-1]]) / np.maximum(1, edge[1:] - edge[:-1]) + 1e-14)
    smooth = np.array([db[max(0, i - 17): i + 18].mean() for i in range(len(db))])
    cut = np.where((grid > 1200) & (grid < 7000), np.maximum(0, db - smooth - most), 0)
    return np.fft.irfft(z * 10 ** (-np.interp(f, grid, cut) / 20), n)


def melt(pieces: list[np.ndarray], seconds: float = 0.12) -> np.ndarray:
    """One loop out of different pieces: each fades into the next, the last one into the first."""
    n = int(seconds * RATE)
    total = sum(len(p) - n for p in pieces)
    out, at = np.zeros(total), 0
    for p in pieces:
        p = p.copy()
        p[:n] *= np.sin(np.linspace(0, np.pi / 2, n))
        p[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))
        out[(at + np.arange(len(p))) % total] += p
        at += len(p) - n
    return out


def write(name: str, takes: list[np.ndarray], loops: list[bool]) -> list[tuple[float, float]]:
    """Joins the takes into one MP3; returns start and length of each in seconds."""
    parts, places, at = [], [], 0.0
    for x, endless in zip(takes, loops):
        m = int(MARGIN * RATE)
        y = np.concatenate([np.tile(x, 1 + m // len(x))[-m:], x, np.tile(x, 1 + m // len(x))[:m]]) if endless else np.concatenate([np.zeros(m // 4), x, np.zeros(m // 2)])
        lead = MARGIN if endless else MARGIN / 4
        places.append((round(at + lead, 5), round(len(x) / RATE, 6)))
        parts += [y, np.zeros(int(GAP * RATE))]
        at += (len(y) + int(GAP * RATE)) / RATE
    pcm = np.clip(np.concatenate(parts), -1, 1).astype(np.float32)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "80k", str(OUT / f"{name}.mp3")], input=pcm.tobytes(), check=True)
    return places


def even(x: np.ndarray, level: float = LEVEL) -> np.ndarray:
    # Short takes are repeated, otherwise the meter has nothing to measure.
    x = x * 10 ** ((level - lufs(np.tile(x, 1 + int(3 * RATE / len(x))), RATE)) / 20)
    return np.where(np.abs(x) < 0.7, x, np.sign(x) * (0.7 + 0.25 * np.tanh((np.abs(x) - 0.7) / 0.25)))


def engine(family: str, folder: pathlib.Path) -> list[dict]:
    takes, rows = [], []
    for source, start, end, hint, factor, *floor in ENGINES[family]:
        x = high(load(str(folder / f"{source}.mp3"), RATE, start, end), floor[0] if floor else FLOOR.get(family, 38))
        hz = lo = hi = 0.0
        if hint:
            x, hz, lo, hi = straighten(x, RATE, hint)
        x = tame(level_out(x, RATE, 0.1 if end - start < 1.6 else 0.3 if hint else 0.6))
        y, r = loop(x, RATE, 5 if family == "rotor" else 3 if end - start > 5 else 2.2, hz)
        rpm = factor * hz if hint else factor
        takes.append(even(y))
        rows.append({"rpm": round(rpm)})
        print(f"{family:10} {source} {start:6.1f}-{end:<6.1f} line {lo:6.1f}..{hi:<6.1f} -> {hz:6.1f} Hz = {rpm:5.0f} rpm, loop {len(y) / RATE:.2f} s, seam {r:.2f}")
    for row, (at, length) in zip(rows, write(family, takes, [True] * len(takes))):
        row |= {"at": at, "length": length}
    return rows


def other(name: str, folder: pathlib.Path) -> dict[str, list[dict]]:
    takes, loops, ids = [], [], []
    for sound, pieces in OTHERS[name].items():
        chain: list[np.ndarray] = []
        for source, start, end, kind in pieces:
            x = high(load(str(folder / f"{source}.mp3"), RATE, start, end), 45)
            if kind == "chain":
                chain.append(level_out(tame(x, 5), RATE, 0.08))
                continue
            if kind == "once":
                n = int(0.004 * RATE), int(0.08 * RATE)
                x[: n[0]] *= np.linspace(0, 1, n[0])
                x[-n[1]:] *= np.linspace(1, 0, n[1]) ** 2
                x = even(tame(x, 5))
            else:
                x, r = loop(tame(level_out(x, RATE, 0.08), 3), RATE, end - start, 0, 0.06)
                x = even(x)
                print(f"{sound:20} {source} loop {len(x) / RATE:.2f} s, seam {r:.2f}")
            takes.append(x)
            loops.append(kind != "once")
            ids.append(sound)
        if chain:
            takes.append(even(melt(chain)))
            loops.append(True)
            ids.append(sound)
    out: dict[str, list[dict]] = {}
    for sound, (at, length) in zip(ids, write(name, takes, loops)):
        out.setdefault(sound, []).append({"at": at, "length": length})
    return out


def main() -> None:
    folder, only = pathlib.Path(sys.argv[1]), set(sys.argv[2:])
    cache = folder / "takes.json"
    done = json.loads(cache.read_text()) if cache.exists() else {"engines": {}, "others": {}}
    OUT.mkdir(parents=True, exist_ok=True)
    for f in ENGINES:
        if not only or f in only:
            done["engines"][f] = engine(f, folder)
    for f in OTHERS:
        if not only or f in only:
            done["others"][f] = other(f, folder)
    cache.write_text(json.dumps(done))
    row = lambda r: "{ " + ", ".join(f"{k}: {v:g}" if k == "rpm" else f"{k}: {v}" for k, v in r.items()) + " }"
    lines = ["// Written by tools/sounds/cut.py: do not edit by hand.", "import type { Take } from './takes-types.ts';", "",
             "/** File in `public/sounds` -> its engine loops, slowest first. */", "export const ENGINE_TAKES: Record<string, readonly Take[]> = {"]
    lines += [f"  {f}: [{', '.join(row(r) for r in rows)}]," for f, rows in done["engines"].items()]
    lines += ["};", "", "/** Sound id -> file and its takes. */", "export const OTHER_TAKES: Record<string, { file: string; takes: readonly Take[] }> = {"]
    lines += [f"  '{sound}': {{ file: '{f}', takes: [{', '.join(row(r) for r in rows)}] }}," for f, sounds in done["others"].items() for sound, rows in sounds.items()]
    TABLE.parent.mkdir(parents=True, exist_ok=True)
    TABLE.write_text("\n".join([*lines, "};", ""]))


if __name__ == "__main__":
    main()
