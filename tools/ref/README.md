# tools/ref — finds photographs to look at

Searches Wikimedia Commons for pictures of a place and puts them on one sheet. A modeller first looks at the real thing, then writes.

```mermaid
flowchart LR
  Q["'Ortaköy Mosque' or --near lat,lon"] --> R[ref.py] --> C[Wikimedia Commons] --> S[(sheet.jpg in the temporary folder)] --> G[the modeller's eyes]
  S -. never enters the repository .-x D[(git)]
```

```bash
python tools/ref/ref.py "Ortaköy Mosque exterior" -n 6
python tools/ref/ref.py --near 41.0473,29.0269 --radius 120
```

Needs `pillow`. Requests of all processes on the machine queue up, results stay cached; asking the same thing again is free.
