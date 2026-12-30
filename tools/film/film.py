#!/usr/bin/env python3
"""
Looking at a film of a real place.

    film.py sheet walk.mp4 [-n 30 | --every 2] [--from 40] [--to 80] -o shots/film/sheet.jpg
    film.py frame walk.mp4 57.5 61 -o shots/film
    film.py pair pairs.txt -o shots/film/pair.jpg        a line per pair: <picture of the game> <film> <second>

Films show people and number plates: nothing made from them may enter the repository.
"""
from __future__ import annotations

import argparse
import shlex
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

from video import Film

# Width of one picture on a sheet, pixels.
CELL = 360


def sharpness(picture: np.ndarray) -> float:
    """Variance of the Laplacian: motion blur lowers it."""
    g = picture.astype(np.float32).mean(-1)
    return float((4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:]).var())


def seconds_of(start: float, end: float, count: int, every: float | None) -> list[float]:
    if every:
        return [start + i * every for i in range(int((end - start) / every + 1e-6) + 1)]
    return [start + (i + 0.5) * (end - start) / count for i in range(count)]


def label(picture: Image.Image, text: str) -> None:
    draw, font = ImageDraw.Draw(picture), ImageFont.load_default(size=max(14, picture.width // 14))
    draw.rectangle(draw.textbbox((6, 4), text, font=font), fill=(0, 0, 0))
    draw.text((6, 4), text, font=font, fill=(255, 255, 0))


def save(picture: Image.Image, out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    picture.save(out, quality=88)
    print(f"{out}  {picture.width} x {picture.height}")


def sheet(a: argparse.Namespace) -> None:
    film = Film(a.film)
    end = min(a.to if a.to is not None else film.duration - 0.2, film.duration - 0.2)
    wanted = seconds_of(a.start, end, a.n, a.every)
    cell = min(CELL, film.width)
    # The sharpest picture within this many seconds after the wanted one.
    reach = min(0.5, (wanted[1] - wanted[0]) / 2 if len(wanted) > 1 else 0.5)
    cells = []
    for second in wanted:
        at, picture = max(film.frames(second, reach, width=cell), key=lambda f: sharpness(f[1]))
        cells.append(Image.fromarray(picture))
        label(cells[-1], f"{at:.1f}")
    cols = min(len(cells), 6 if film.height > film.width else 4)
    w, h = cells[0].size
    out = Image.new("RGB", (w * cols, h * ((len(cells) + cols - 1) // cols)))
    for i, picture in enumerate(cells):
        out.paste(picture, (w * (i % cols), h * (i // cols)))
    save(out, a.out)


def frame(a: argparse.Namespace) -> None:
    film = Film(a.film)
    a.out.mkdir(parents=True, exist_ok=True)
    for second in a.seconds:
        path = a.out / f"{film.path.stem}-{second:g}.png"
        Image.fromarray(film.frame(second)).save(path)
        print(f"{path}  {film.width} x {film.height}")


def pair(a: argparse.Namespace) -> None:
    lines = [shlex.split(line, comments=True) for line in a.pairs.read_text().splitlines()]
    columns = []
    for parts in filter(None, lines):
        if len(parts) != 3:
            raise SystemExit(f"A line of {a.pairs} is <picture of the game> <film> <second>, not: {' '.join(parts)}")
        game, path, second = parts
        film = Film(path)
        below = Image.fromarray(film.frame(float(second)))
        below = below.resize((CELL * 3 // 2, round(below.height * CELL * 1.5 / below.width)), Image.LANCZOS)
        label(below, f"{film.path.stem} {float(second):g}")
        columns.append((ImageOps.pad(Image.open(game).convert("RGB"), below.size, Image.LANCZOS), below))
    if not columns:
        raise SystemExit(f"No pairs in {a.pairs}")
    out = Image.new("RGB", (sum(b.width for _, b in columns), 2 * max(b.height for _, b in columns)))
    x = 0
    for above, below in columns:
        out.paste(above, (x, 0))
        out.paste(below, (x, out.height // 2))
        x += below.width
    save(out, a.out)


def main() -> None:
    top = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = top.add_subparsers(required=True)
    p = commands.add_parser("sheet", help="contact sheet with the second on every picture")
    p.add_argument("film")
    p.add_argument("-n", type=int, default=30, help="number of pictures")
    p.add_argument("--from", dest="start", type=float, default=0)
    p.add_argument("--to", type=float)
    p.add_argument("--every", type=float, help="seconds between pictures, instead of -n")
    p.add_argument("-o", dest="out", type=Path, required=True)
    p.set_defaults(run=sheet)
    p = commands.add_parser("frame", help="full-size pictures in true colours")
    p.add_argument("film")
    p.add_argument("seconds", type=float, nargs="+")
    p.add_argument("-o", dest="out", type=Path, required=True, help="folder")
    p.set_defaults(run=frame)
    p = commands.add_parser("pair", help="game above, film below")
    p.add_argument("pairs", type=Path)
    p.add_argument("-o", dest="out", type=Path, required=True)
    p.set_defaults(run=pair)
    a = top.parse_args()
    a.run(a)


if __name__ == "__main__":
    main()
