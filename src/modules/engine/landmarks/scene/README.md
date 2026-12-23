# landmarks/scene — landmarks as three.js objects

```mermaid
flowchart LR
  SYS[landmark-system.ts] --> ST[stand.ts<br/>one landmark at LOD 0 or 1]
  SYS --> SK[skyline.ts<br/>all silhouettes in one buffer]
  ST --> SP[spots.ts<br/>anchor sit.3 → seat]
  FL[floodlight.ts<br/>wall material + light at night] --> ST & SK
  ST --> M[(models)] & P[(physics)] & I[(spots)]
```

- `Skyline.show(shapes)` takes the exact list of what is visible. A shape is written to the vertex buffer once; after that only the index buffer changes. When the buffer is full, what is
  visible moves to a new one and the rest is forgotten.
- `Stand` gives everything back in `dispose`: model, collision, spots, behaviour. An error in `live` stops only that behaviour.
- `floodlight.ts` clones the shared `solid` material and adds light from below; both versions follow `globals.night`.
