"""
OWC writer and reader: named, typed columns plus JSON metadata in one gzip file (docs/world-format.md).
The game reads the same format with src/core/columns/columns.ts.
"""
from __future__ import annotations

import gzip
import json
import struct
import zlib
from pathlib import Path

import numpy as np

TYPES = {"u8": np.uint8, "i8": np.int8, "u16": np.uint16, "i16": np.int16, "u32": np.uint32, "i32": np.int32, "f32": np.float32}


_Z_BLOCK = 5  # zlib's Z_BLOCK, which Python does not name: ends the block without padding
_BLOCK = 300  # bytes that are worth a code table of their own


class ColumnWriter:
    """w = ColumnWriter(tx=3, tz=1); w.add("h", heights, "i16", scale=0.02, grid=131); w.write(path)"""

    def __init__(self, **meta):
        self.meta = meta
        self.columns: list[dict] = []
        self.parts: list[bytes] = []
        self.size = 0

    def add(self, name: str, values, dtype: str, *, scale: float | None = None, offset: float | None = None, delta: int = 0, grid: int = 0) -> None:
        """`values` are in real units; with a scale they are rounded to steps. `delta`/`grid` = stride of the predictor."""
        t = np.dtype(TYPES[dtype]).newbyteorder("<")
        a = np.asarray(values)
        if dtype != "f32":
            f = (np.asarray(a, np.float64) - (offset or 0)) / (scale or 1)
            r = np.rint(f)
            lo, hi = np.iinfo(t).min, np.iinfo(t).max
            if r.size and (not np.isfinite(r).all() or r.min() < lo or r.max() > hi):
                raise ValueError(f"{name}: values {r.min()}..{r.max()} do not fit {dtype}")
            a = r.astype(np.int64)
        a = a.ravel()
        info: dict = {"name": name, "type": dtype, "count": int(a.size), "at": self.size}
        if delta and a.size > delta:
            d = a.copy()
            d[delta:] = a[delta:] - a[:-delta]
            a = d
            info.update(codec="delta", stride=delta)
        elif grid:
            g = a.reshape(-1, grid)
            d = g.copy()
            d[0, 1:] = g[0, 1:] - g[0, :-1]
            d[1:, 0] = g[1:, 0] - g[:-1, 0]
            d[1:, 1:] = g[1:, 1:] - g[1:, :-1] - g[:-1, 1:] + g[:-1, :-1]
            a = d.ravel()
            info.update(codec="grid", stride=grid)
        # Differences wrap around in the integer type; the reader wraps back.
        data = a.astype(t) if dtype == "f32" else (a & ((1 << (8 * t.itemsize)) - 1)).astype(np.dtype(f"<u{t.itemsize}"))
        raw = data.tobytes()
        if t.itemsize > 1 and dtype != "f32":
            raw = np.frombuffer(raw, np.uint8).reshape(-1, t.itemsize).T.tobytes()
            info["planes"] = 1
        if scale is not None:
            info["scale"] = scale
        if offset is not None:
            info["offset"] = offset
        self.columns.append(info)
        raw += b"\0" * (-len(raw) % 4)
        self.parts.append(raw)
        self.size += len(raw)

    def tobytes(self) -> bytes:
        header = json.dumps({"meta": self.meta, "columns": self.columns}, ensure_ascii=False, separators=(",", ":")).encode()
        head = b"OWC1" + struct.pack("<I", len(header)) + header
        return _gzip([head + b"\0" * (-len(head) % 4), *(piece for info, raw in zip(self.columns, self.parts) for piece in _planes(info, raw))])

    def write(self, path: Path) -> int:
        data = self.tobytes()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return len(data)


def _planes(info: dict, raw: bytes) -> list[bytes]:
    n = info["count"] if info.get("planes") else 0
    return [raw[:n], raw[n:]] if n else [raw]


def _gzip(pieces: list[bytes]) -> bytes:
    """Ordinary gzip, but with a new code table where the kind of data changes; that makes the files 7 % smaller."""
    z = zlib.compressobj(9, zlib.DEFLATED, 31, 9, zlib.Z_FILTERED)
    out, open_block = [], 0
    for p in pieces:
        if len(p) >= _BLOCK <= open_block:
            out.append(z.flush(_Z_BLOCK))
            open_block = 0
        out.append(z.compress(p))
        open_block += len(p)
    return b"".join(out) + z.flush()


def read(path: Path) -> tuple[dict, dict[str, np.ndarray]]:
    """Metadata and all columns, scaled ones as float64."""
    raw = gzip.decompress(Path(path).read_bytes())
    assert raw[:4] == b"OWC1", f"{path} is not an OWC file"
    n = struct.unpack("<I", raw[4:8])[0]
    header = json.loads(raw[8:8 + n])
    base = (8 + n + 3) & ~3
    out = {}
    for c in header["columns"]:
        t = np.dtype(TYPES[c["type"]]).newbyteorder("<")
        b = np.frombuffer(raw, np.uint8, c["count"] * t.itemsize, base + c["at"])
        if c.get("planes"):
            b = b.reshape(t.itemsize, -1).T
        a = np.frombuffer(b.tobytes(), t)
        if c.get("codec") == "delta":
            s = c["stride"]
            pad = np.zeros(-len(a) % s, np.int64)
            a = np.cumsum(np.concatenate([a.astype(np.int64), pad]).reshape(-1, s), 0).ravel()[: len(a)].astype(t)
        elif c.get("codec") == "grid":
            a = np.cumsum(np.cumsum(a.astype(np.int64).reshape(-1, c["stride"]), 0), 1).ravel().astype(t)
        out[c["name"]] = a * c.get("scale", 1) + c.get("offset", 0) if "scale" in c or "offset" in c else a
    return header["meta"], out
