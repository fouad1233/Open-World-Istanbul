"""Step 0: downloads the source data once and cuts the map to the world bounds."""
from __future__ import annotations

import os
import shutil
import ssl
import subprocess
import urllib.request

from owi_geo.config import CACHE, EAST, NORTH, SOUTH, WEST

SOURCES = {
    "marmara.osm.pbf": "https://download.openstreetmap.fr/extracts/europe/turkey/marmara-latest.osm.pbf",
    **{
        f"dem_{lat}_{lon}.tif": f"https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N{lat}_00_E{lon:03d}_00_DEM/Copernicus_DSM_COG_10_N{lat}_00_E{lon:03d}_00_DEM.tif"
        for lat in (40, 41) for lon in (28, 29)
    },
}
MARGIN = 0.01


def download() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    context = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE"))
    for name, url in SOURCES.items():
        target = CACHE / name
        if target.exists():
            continue
        print("indiriliyor:", url, flush=True)
        part = target.with_suffix(".part")
        with urllib.request.urlopen(url, context=context, timeout=60) as r, open(part, "wb") as f:
            while chunk := r.read(1 << 20):
                f.write(chunk)
        part.rename(target)


def clip() -> None:
    target = CACHE / "world.osm.pbf"
    if target.exists():
        return
    if not shutil.which("osmium"):
        raise SystemExit("osmium-tool gerekli: apt install osmium-tool  (macOS: brew install osmium-tool)")
    box = f"{WEST - MARGIN},{SOUTH - MARGIN},{EAST + MARGIN},{NORTH + MARGIN}"
    # "smart" keeps multipolygons, borders and routes whole even where they leave the box.
    subprocess.run(
        ["osmium", "extract", "-b", box, "-s", "smart", "-S", "types=multipolygon,boundary,route",
         "-o", str(target), "--overwrite", str(CACHE / "marmara.osm.pbf")],
        check=True,
    )


if __name__ == "__main__":
    download()
    clip()
