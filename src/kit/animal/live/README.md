# live — an animal that feels a hand

Hundreds of animals are clips in a texture. The one that is being stroked is computed on the main thread, so a hand can know where its fur is.

```mermaid
flowchart LR
  F[feel.ts<br/>Feel: push, arch, tilt, wag ... → BeastPose] --> P[BeastPoser] --> L[live-beast.ts<br/>bones of this frame]
  M[(motion texture<br/>clip of the creature)] --> L
  L -->|surface, distance, joint| H[whoever touches it]
  L -->|write: one row| G[gpu/herd.ts LiveHerd<br/>one draw call]
```

| File | Purpose |
| --- | --- |
| `feel.ts` | five postures (`stand`, `sit`, `lie`, `side`, `back`) as functions of what the animal feels |
| `live-beast.ts` | blends clip and answer, places the trunk in the world, finds points on the fur |

- `surface(s, angle)`: `s` runs along the trunk (2 hip, 7 shoulder, 11 nape, 12 skull, 17 nose), `angle` around it (0 on top, + to its right).
- `place` repeats the steps of `gpu/material.ts`. Change both or the hand floats.
- One frame costs about 0.15 ms standing and 0.4 ms sitting or lying (the trunk is lowered until it rests).
