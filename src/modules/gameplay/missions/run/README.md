# run — one try at a mission

```mermaid
flowchart LR
  S[script] -->|"await m.goTo(...)"| A[attempt.ts] --> W[waits.ts] -->|condition is true| S
  A --> P[places.ts<br/>map to metres, lanes]
  A --> F[feats.ts<br/>wrestle, react, leap, landing]
  A --> R[ride-watch.ts<br/>comfort]
  X[skip, death, guard, timer] -->|end| A -->|every wait throws Ended| S
  A --> B[belongings.ts] --> L[leftovers.ts]
```

- A script never polls. It awaits; the condition is asked once per frame on game time, so a pause stops everything.
- After the end every call throws `Ended`. Catching it in a script is pointless, the next call throws again.
- `words.ts`: `{move}`, `{look}`, `{steer}`, `{gas}`, `{brakes}` become the words of the current device; all other `{action}`s are key caps of the `ui` module.
