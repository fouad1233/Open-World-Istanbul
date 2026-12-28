# kit/near — fine things that exist only around the camera

A landmark has 120,000 triangles for everything. Streets full of goods, graves, books or tools need more, but only where somebody stands in front of
them: the landmark carries a coarse shape of everything, and this puts the fine shape in front of it, or round it, while the camera is near.

```mermaid
flowchart LR
  L["landmark: live(ctx, site)<br/>draw: one drawing per kind<br/>pieces: lines with their spots"] --> N[near-copies.ts<br/>looks at the camera four times a second]
  N -->|"within 60 m: one kind per look"| B[buildModel] --> M[(models service)]
  N -->|"within 17 m"| C[instanced copies<br/>one set per kind and piece]
  M --> C --> S[scene]
  N -->|"beyond 21 m, or behind a wall"| X[copies given back]
  P[places.ts<br/>distances, matrices] --> N
```

```ts
live(ctx, site) {
  return nearCopies(ctx, site, 'spice-bazaar', { sack: (b) => sack(b), jar: (b) => jar(b) }, [
    { x0: 0, z0: 0, x1: 12, z1: 0, y: 1.5, spots: () => [{ kind: 'sack', x: 2, y: 1.5, z: 0.4, ry: 0 }], seen: (x, z) => z < 0 },
  ]);
}
```

| File | |
| --- | --- |
| `near-copies.ts` | `nearCopies`: builds the kinds, shows the copies of a piece and gives them back; everything goes through `jobs.main` |
| `places.ts` | `NearSpot`, `NearPiece`; how far away a piece is and the matrices of its copies; no scene, no services |

- All positions are in the frame of the landmark. A drawing has its front to −Z and its foot at y = 0; `ry` turns it, `up` leans it with a floor that climbs.
- **What it costs.** Every kind of a piece is one draw call per class of material, without a shadow. Pieces of about 12 m, three to five kinds in each, at most 6,000 triangles a kind.
- The kinds are built on the main thread, one per look and long before they are seen: keep a drawing small, a big one makes the picture stutter.
- `seen` is false where a wall hides a piece: goods inside a building do not exist for somebody who walks round it.
- **Debugging.** Something hovers or sinks: the coarse shape and the spot use different heights. Nothing comes: `live` runs at LOD 0 only, and an error in a drawing is in the log under `name`.

Used by the Grand Bazaar (`grand-bazaar/landmarks/parts`) and the Spice Bazaar (`eminonu/landmarks`).
