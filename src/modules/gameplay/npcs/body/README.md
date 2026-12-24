# npcs/body — the person and the steps

```mermaid
flowchart LR
  P[person.ts<br/>place, pose, hands] --> M[movement.ts<br/>advance, steer, fly]
  PA[party.ts<br/>who walks beside whom] --> M
  H[crowd-hash.ts<br/>who is near] --> M --> C[handle of characters]
  P --> S[shells.ts<br/>cylinders for shots]
```

`steer` decides speed and direction (every frame up to 22 m, 5 times a second far away), `advance` moves every frame. Groups have no path of their own: they keep a slot beside the leader and walk in file where the pavement is narrow.
