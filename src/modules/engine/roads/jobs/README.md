# roads/jobs — work in the background

```mermaid
flowchart LR
  B[roads.owc] --> O[open.ts] --> A[(RoadArrays)] --> L[landmarks.ts] --> T[(times to the corners of the city)]
```

`open.ts` runs while the game loads, `landmarks.ts` after the start with low priority. The logic is in `../graph` and `../routing`, where the tests call it directly.
