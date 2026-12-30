"""Reading a film with ffmpeg: any size, rotation and frame rate, HDR or not, always as upright sRGB pictures."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
from collections.abc import Iterator
from pathlib import Path

import numpy as np

from colour import to_srgb

INSTALL = "ffmpeg is missing. Install it: sudo apt install ffmpeg   (macOS: brew install ffmpeg, Windows: winget install ffmpeg)"
HDR = ("arib-std-b67", "smpte2084")
MATRICES = {"bt2020nc": "bt2020", "bt2020c": "bt2020", "bt709": "bt709", "smpte170m": "bt601", "bt470bg": "bt601"}


def display_size(stream: dict) -> tuple[int, int]:
    """Width and height after the rotation flag, which ffmpeg applies while decoding."""
    turn = stream.get("tags", {}).get("rotate", 0)
    for side in stream.get("side_data_list", []):
        turn = side.get("rotation", turn)
    w, h = stream["width"], stream["height"]
    return (h, w) if round(float(turn)) % 180 else (w, h)


class Film:
    def __init__(self, path: str | Path) -> None:
        if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
            raise SystemExit(INSTALL)
        self.path = Path(path).resolve()
        if not self.path.is_file():
            raise SystemExit(f"No such film: {path}")
        out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_streams", "-show_format", "-of", "json", str(self.path)],
                             capture_output=True, text=True, check=True).stdout
        data = json.loads(out)
        if not data.get("streams"):
            raise SystemExit(f"No picture in {path}")
        stream = data["streams"][0]
        self.width, self.height = display_size(stream)
        self.duration = float(data["format"]["duration"])
        self.transfer = stream.get("color_transfer", "")
        self.matrix = MATRICES.get(stream.get("color_space", ""), "bt709" if min(self.width, self.height) >= 720 else "bt601")

    def frames(self, start: float, length: float | None = None, every: float = 0, width: int = 0) -> Iterator[tuple[float, np.ndarray]]:
        """(second, picture) from `start`: one picture only without `length`, else one each `every` seconds (0: all of them)."""
        w = width or self.width
        h = round(self.height * w / self.width / 2) * 2
        hdr = self.transfer in HDR
        pick = f"select='isnan(prev_selected_t)+gte(t-prev_selected_t,{every - 0.01:.3f})'," if every else ""
        filters = f"{pick}scale={w}:{h}:flags=lanczos:in_color_matrix={self.matrix},format={'rgb48le' if hdr else 'rgb24'},showinfo"
        span = ["-t", f"{length:.3f}"] if length is not None else []
        count = [] if length is not None else ["-frames:v", "1"]
        command = ["ffmpeg", "-hide_banner", "-nostats", "-loglevel", "info", "-ss", f"{start:.3f}", *span, "-i", str(self.path),
                   "-map", "0:v:0", "-vf", filters, "-fps_mode", "passthrough", *count, "-f", "rawvideo", "-"]
        size = w * h * 3 * (2 if hdr else 1)
        with tempfile.TemporaryFile("w+") as log, subprocess.Popen(command, stdout=subprocess.PIPE, stderr=log) as run:
            pictures = []
            while len(raw := run.stdout.read(size)) == size:
                a = np.frombuffer(raw, np.uint16 if hdr else np.uint8).reshape(h, w, 3)
                pictures.append(to_srgb(a, self.transfer) if hdr else a)
            run.wait()
            log.seek(0)
            times = [start + float(t) for t in re.findall(r"pts_time:\s*(-?[\d.]+)", log.read())]
        if not pictures:
            raise SystemExit(f"No picture at second {start:g}; the film is {self.duration:.1f} s long.")
        yield from zip(times, pictures)

    def frame(self, second: float) -> np.ndarray:
        return next(self.frames(second))[1]
