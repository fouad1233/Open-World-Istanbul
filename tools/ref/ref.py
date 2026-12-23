#!/usr/bin/env python3
"""
Reference photos for modelling: searches Wikimedia Commons and puts the results on one contact sheet.

    ref.py "Süleymaniye Mosque exterior" [-n 9] [--cols 3] [--near 41.0162,28.9640 --radius 150]

Prints the sheet's path and one line per photo. Pictures stay in the system's temporary folder: they are for
looking only and must never enter the repository (docs/LICENSES.md).
"""
from __future__ import annotations

import argparse
import fcntl
import hashlib
import io
import json
import re
import ssl
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

API = "https://commons.wikimedia.org/w/api.php"
ROOT = Path(tempfile.gettempdir()) / "owi-ref"
HEADERS = {"User-Agent": "architecture-reference-lookup/1.0"}
# Seconds between two requests of all processes on this machine: we are guests on a free service.
PAUSE = 1.5
COOL_DOWN = 300
CONTEXT = ssl.create_default_context()


class Busy(Exception):
    """The server asked for patience and we have waited long enough."""


def fetch(url: str) -> bytes:
    """One request at a time on this machine. Obeys Retry-After and gives up after three polite tries."""
    ROOT.mkdir(parents=True, exist_ok=True)
    rest = ROOT / "resting"
    with open(ROOT / "lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        # After a refusal nobody on this machine asks again for a few minutes.
        if rest.exists() and time.time() - rest.stat().st_mtime < COOL_DOWN:
            raise Busy
        for attempt in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=20, context=CONTEXT) as r:
                    data = r.read()
                time.sleep(PAUSE)
                return data
            except urllib.error.HTTPError as e:
                if e.code not in (429, 503):
                    raise
                asked = e.headers.get("Retry-After", "")
                time.sleep(max(int(asked) if asked.isdigit() else 0, 4 * (attempt + 1)))
        rest.touch()
    raise Busy


def ask(query: dict) -> dict:
    """API call; the search backend often answers 'too busy' for a few seconds."""
    for wait in (3, 6, 12, 0):
        answer = json.loads(fetch(f"{API}?{urllib.parse.urlencode(query)}"))
        error = answer.get("error")
        if not error:
            return answer
        if "busy" not in error.get("code", "") or not wait:
            raise Busy
        time.sleep(wait)
    raise RuntimeError("unreachable")


def search(args) -> list[dict]:
    common = dict(action="query", format="json", prop="imageinfo", iiprop="url|size|mime|extmetadata", iiurlwidth="640", iiextmetadatafilter="LicenseShortName|ImageDescription|DateTimeOriginal")
    limit = str(min(50, args.n * 2 + 4))
    if args.near:
        lat, lon = args.near.split(",")
        q = dict(common, generator="geosearch", ggsnamespace="6", ggscoord=f"{lat}|{lon}", ggsradius=str(args.radius), ggslimit=limit)
    else:
        q = dict(common, generator="search", gsrsearch=args.query, gsrnamespace="6", gsrlimit=limit)
    # The server spreads image details over several answers and says how to go on.
    pages: dict[str, dict] = {}
    more: dict = {}
    for _ in range(6):
        answer = ask({**q, **more})
        for key, page in answer.get("query", {}).get("pages", {}).items():
            pages.setdefault(key, {}).update(page)
        more = answer.get("continue", {})
        if "batchcomplete" in answer or not more:
            break
    out = []
    for p in sorted(pages.values(), key=lambda p: p.get("index", 0)):
        i = (p.get("imageinfo") or [{}])[0]
        if i.get("mime") in ("image/jpeg", "image/png", "image/webp") and i.get("thumburl") and i.get("width", 0) >= 500:
            meta = i.get("extmetadata", {})
            text = re.sub(r"<[^>]+>|\s+", " ", meta.get("ImageDescription", {}).get("value", "")).strip()
            out.append(dict(title=p["title"][5:], url=i["thumburl"], about=text[:110]))
    return out[: args.n]


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("query", nargs="?", default="")
    p.add_argument("-n", type=int, default=9)
    p.add_argument("--cols", type=int, default=3)
    p.add_argument("--cell", type=int, default=460, help="cell width in pixels")
    p.add_argument("--near", help="lat,lon instead of words")
    p.add_argument("--radius", type=int, default=150)
    args = p.parse_args()
    if not args.query and not args.near:
        p.error("words or --near")
    key = hashlib.sha1(repr(sorted(vars(args).items())).encode()).hexdigest()[:10]
    folder = ROOT / key
    sheet, notes = folder / "sheet.jpg", folder / "notes.txt"
    if not sheet.exists():
        try:
            found = search(args)
        except Busy:
            sys.exit("Wikimedia Commons is limiting requests right now. Do not push: try again in a few minutes or go on with written sources (dimensions, plans, descriptions).")
        if not found:
            sys.exit("Nothing found; try more general or English words.")
        folder.mkdir(parents=True, exist_ok=True)
        cw, ch = args.cell, int(args.cell * 0.8)
        rows = -(-len(found) // args.cols)
        canvas = Image.new("RGB", (cw * min(args.cols, len(found)), ch * rows), "#202020")
        draw = ImageDraw.Draw(canvas)
        lines = []
        for i, f in enumerate(found):
            try:
                image = ImageOps.exif_transpose(Image.open(io.BytesIO(fetch(f["url"])))).convert("RGB")
            except Busy:
                break
            except Exception as e:  # a single broken picture must not spoil the sheet
                lines.append(f"{i + 1}. NOT AVAILABLE {f['title']}: {e}")
                continue
            image = ImageOps.contain(image, (cw - 6, ch - 6))
            x, y = (i % args.cols) * cw + (cw - image.width) // 2, (i // args.cols) * ch + (ch - image.height) // 2
            canvas.paste(image, (x, y))
            draw.rectangle((x, y, x + 30, y + 22), fill="black")
            draw.text((x + 6, y + 5), str(i + 1), fill="white")
            lines.append(f"{i + 1}. {f['title']} — {f['about']}")
        if not lines:
            sys.exit("The pictures cannot be downloaded right now (rate limit). Try later or use written sources.")
        canvas.save(sheet, quality=82)
        notes.write_text("\n".join(lines), "utf-8")
    print(sheet)
    print(notes.read_text("utf-8"))


if __name__ == "__main__":
    main()
