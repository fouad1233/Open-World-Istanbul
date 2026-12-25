# tools/music — real sound for the radio

```mermaid
flowchart LR
  L[pieces.json<br/>station, title, page] --> B[build.py] -->|licence on the page is CC0 or PDM| D[download, cut, clean, -16 LUFS] --> M[public/music/*.mp3]
  B --> R[public/music/README.md<br/>src/content/radio/id/records.ts]
  I[Iowa instrument samples] --> K[bank.py<br/>cut at the attacks, measure the pitch] --> N[public/music/bank.bin]
```

- New piece: a line in `pieces.json`, then `python -I tools/music/build.py <cache folder>`. The tool stops when the page does not name CC0 or the Public Domain Mark. That is only the first check: a page may be wrong, so read it, and leave a doubtful piece out.
- `old: true` = shellac: clicks and steady hiss are reduced, mono, 64 kbit/s. The others are 96 kbit/s stereo.
- Both need `ffmpeg` and `curl`; `bank.py` also `numpy`.
