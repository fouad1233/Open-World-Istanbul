# devices

Behaviour of the fixtures. One function `attach<Kind>(site) -> Device`; `index.ts` maps kinds to functions.

```mermaid
flowchart LR
  R[Room] -->|Site: place, parts, offer, play| D[device] -->|interactables| P[player]
  D --> K[Kitchen<br/>what is carried, dishes, panel]
  K --> C[cooking rules]
  D -->|update dt| M[motion: Swing]
```

Cooker, fridge, table, sink and bin share one `Kitchen` per room. A device that throws is reported and left out, the room stays usable. `dispose` runs when the player leaves.
