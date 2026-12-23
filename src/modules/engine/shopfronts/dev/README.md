# dev — a look without the city

```mermaid
flowchart LR
  H[windows.html] --> W[windows.ts] --> P[paint/themes.ts]
  V[dev/viewer.html] --> S[street.ts] --> B[build/cells.ts]
```

- `windows.html`: sheet of all window pictures. `npm run -s shot -- page src/modules/engine/shopfronts/dev/windows.html --size 1920x960 -o sheet.png`
- `street.ts`: boards, awnings, texts and goods of a real square as a model, ready in seconds; `tile=-1_0`, `n=0..` picks another place.
