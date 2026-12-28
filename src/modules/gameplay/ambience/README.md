# ambience: the sound of the place

Listens to where you stand and mixes loops and single calls through `audio`. Three beds and two calls at most, cross-faded, a breath between two calls;
where nothing is, nothing sounds. Rain on the ground, wind, thunder and the small waves at a quay are
already played by `audio` itself and are not repeated here.

```mermaid
flowchart LR
  W[world, roads, rails<br/>environment, npcs, interiors] --> S[sense.ts<br/>2 times a second] --> P[place.ts<br/>Place] --> R[rules.ts<br/>what, how loud, how often] --> M[mixer.ts<br/>fades, calls, budget] --> A[audio service]
  F[public/sounds/real-ambience.mp3<br/>pack-ambience.mp3] --> D[sounds<br/>loops and calls] -- register --> A
  J[jobs/bake.ts] -.->|file missing| D
```

| File | Job |
| --- | --- |
| `index.ts` | wiring, voice directions, debug values |
| `sense.ts` | reads the surroundings and where each sound comes from |
| `rules.ts` | the soundscape as data |
| `mixer.ts` | pure: cross-fades, random calls, the three beds that belong here most |
| `adhan.ts` | the call to prayer: a recording is ready, one line switches it on |
| [`sounds`](sounds/README.md), [`jobs`](jobs/README.md) | the sounds of this module, also used by `city-events` |

Call to prayer: deliberately not synthesised, and switched off until the owner of the game has decided. See the comment in `adhan.ts`.
The market has no single cries any more: the recorded market lane has its own.

The bed that belongs here most stands in front, the others step back by 7 dB within a few seconds. All gains of `rules.ts` are multiplied by `BEDS` or `CALLS` in `index.ts`: with them a busy square comes to -31 LUFS, see the [`audio`](../../engine/audio/README.md) module.

Debugging: F3, group *ambience*, shows the voices and the six loudest.
