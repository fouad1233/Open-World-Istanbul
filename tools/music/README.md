# tools/music: recordings for the radio

```mermaid
flowchart LR
  L[pieces.json<br/>title, artist, licence, page, source] --> B[build.py] -->|the page names the licence| D[download, cut, press, -16 LUFS] --> M[public/music/*.mp3]
  B --> R[content/radio/id/records.ts<br/>kit/music/place-records.ts]
  B --> T[public/music/README.md<br/>docs/LICENSES.md]
```

- New piece: a line in `pieces.json`, then `python -I tools/music/build.py <cache folder>`. The tool stops when the page does not name the licence that the line claims. That is only the first check: a page may be wrong, so read it, and leave a doubtful piece out.
- Allowed: CC0, public domain (the work **and** the recording), CC BY 3.0 and 4.0. For folk songs the arrangement must be the uploader's. No SA, NC, ND. Leave out artists whose page asks for a paid licence for games or speaks of Content ID claims.
- `on`: where it plays: `<station>`, `<station>:sign` (the twelve seconds between two songs), `<station>:night` (special hours), `place:<name>` (rooms and street).
- `from`, `to` = seconds of the source, `fade` = seconds of the end; a piece is at most 4.5 minutes long. `quiet` = begins very softly, `ride` = a slow hand on the fader for orchestras, `old` = shellac: clicks and steady hiss are reduced, mono, 64 kbit/s.
- A piece with a range over 10 LU is pressed gently: its quiet bars would drown in the noise of a car.
- To cut a piece anew delete its MP3 file and run the tool again. Needs `ffmpeg` and `curl`.
- Read `robots.txt` and the terms of a site first; the tool says who it is (`game-music-lookup/1.0`) and looks at one page every five seconds.
