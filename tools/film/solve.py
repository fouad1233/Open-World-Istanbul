"""Structure from motion with pycolmap on pictures of a film."""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

from fit import upright, walking_scale
from video import Film

INSTALL = "pycolmap is missing. Install it: python3 -m pip install pycolmap numpy Pillow"
# Seconds between two pictures.
EVERY = 1 / 3
# Longer side of a picture for feature search, pixels.
LONG = 1280
FEATURES = 4000


def solve(film: Film, start: float, end: float, out: Path) -> None:
    try:
        import pycolmap
    except ImportError:
        raise SystemExit(INSTALL) from None
    pycolmap.logging.minloglevel = 2
    threads = max(1, (os.cpu_count() or 2) - 1)
    width = min(film.width, round(LONG * film.width / max(film.width, film.height) / 2) * 2)
    # The pictures show people and number plates: they live only as long as this block.
    with tempfile.TemporaryDirectory() as tmp:
        pictures, database = Path(tmp) / "pictures", Path(tmp) / "features.db"
        pictures.mkdir()
        times = []
        for second, picture in film.frames(start, end - start, EVERY, width):
            Image.fromarray(picture).save(pictures / f"{len(times):05d}.jpg", quality=93)
            times.append(second)
        h, w = picture.shape[:2]
        print(f"{len(times)} pictures, searching features", flush=True)
        reader = pycolmap.ImageReaderOptions()
        # f of a phone's main camera is about 0.75 of the longer side; COLMAP refines it.
        reader.camera_model, reader.camera_params = "RADIAL", f"{0.75 * max(w, h)},{w / 2},{h / 2},0,0"
        extraction = pycolmap.FeatureExtractionOptions()
        extraction.num_threads, extraction.use_gpu = threads, False
        extraction.sift.max_num_features, extraction.sift.first_octave, extraction.sift.upright = FEATURES, 0, True
        pycolmap.extract_features(database, pictures, camera_mode=pycolmap.CameraMode.SINGLE, reader_options=reader,
                                  extraction_options=extraction, device=pycolmap.Device.cpu)
        print("matching neighbours", flush=True)
        matching = pycolmap.FeatureMatchingOptions()
        matching.num_threads, matching.use_gpu = threads, False
        pairing = pycolmap.SequentialPairingOptions()
        pairing.overlap, pairing.quadratic_overlap = 8, True
        pycolmap.match_sequential(database, matching_options=matching, pairing_options=pairing, device=pycolmap.Device.cpu)
        print("building the path", flush=True)
        mapping = pycolmap.IncrementalPipelineOptions()
        mapping.num_threads, mapping.ba_refine_principal_point = threads, False
        # Walking straight on gives narrow angles: the default of 16 degrees starts on a bad pair and stops.
        mapping.mapper.init_min_tri_angle, mapping.min_model_size = 6, min(30, len(times) // 2)
        (Path(tmp) / "sparse").mkdir()
        models = pycolmap.incremental_mapping(database, pictures, Path(tmp) / "sparse", options=mapping)
        if not models:
            raise SystemExit("No path: the pictures do not fit together. Film slower, turn gently, avoid blank walls.")
        walks = sorted(models.values(), key=lambda m: m.num_reg_images(), reverse=True)
        posed = sorted((i for i in walks[0].images.values() if i.has_pose), key=lambda i: i.name)
        poses = [i.cam_from_world() if callable(i.cam_from_world) else i.cam_from_world for i in posed]
        turns = np.array([p.rotation.matrix() for p in poses])
        centres = np.array([-r.T @ p.translation for r, p in zip(turns, poses)])
        used = np.array([times[int(i.name[:5])] for i in posed])
        f, cx, cy, k1, k2 = next(iter(walks[0].cameras.values())).params
        error = walks[0].compute_mean_reprojection_error()
    level = upright(turns)
    centres = centres @ level.T
    centres *= walking_scale(used, centres)
    grow = film.width / w
    out.mkdir(parents=True, exist_ok=True)
    (out / "fix.json").unlink(missing_ok=True)
    np.savez(out / "road.npz", times=used, turns=turns @ level.T, centres=centres,
             lens=np.array([f * grow, cx * grow, cy * grow, k1, k2]), size=np.array([film.width, film.height]))
    print(f"{len(used)} of {len(times)} pictures, seconds {used[0]:.1f} to {used[-1]:.1f}, mean error {error:.2f} px -> {out}")
    if len(walks) > 1:
        print(f"{len(walks)} separate walks do not join; the longest one is kept. Solve the others on their own with --from/--to.")
    if len(used) < 0.8 * len(times):
        print(f"{len(times) - len(used)} pictures are not on the path.")
