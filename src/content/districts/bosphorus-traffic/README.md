# Bosphorus and Marmara Shipping

What lies outside the quays. Passing ships belong to the ferries module; this piece adds those that stay: ships at anchor, a floating dock, the entrance buoys.

```mermaid
flowchart LR
  J[district.json<br/>streets, life, places] --> G[game]
  tanker["tanker"] & konteyner-gemisi["konteyner-gemisi"] & yuzer-havuz["yuzer-havuz"] & bogaz-fenerleri["bogaz-fenerleri"] --> G
```

| File | What it is |
| --- | --- |
| `district.json` | style, life, places, props, people, vehicles, beads |
| `landmarks/tanker.ts` | tanker at anchor, placed three times |
| `landmarks/konteyner-gemisi.ts` | container ship at anchor, placed twice |
| `landmarks/yuzer-havuz.ts` | floating dock with a ship on the blocks |
| `landmarks/bogaz-fenerleri.ts` | radar tower and buoy lines |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions, footprints and headings from the compiled map (`landmark fit`, `near`); heights and history from general knowledge, no photographs searched.

Known gaps: no coast guard base (only a boat), no wreck model, no dolphins (a place marks the route).
