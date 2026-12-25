# activities — small things to do

Finds the packs of [`content/activities`](../../../content/activities/README.md), puts them into the city and plays one at a time. Whatever a script does, the player is free afterwards.

```mermaid
flowchart LR
  C[content/activities/*/index.ts] --> R[runner.ts<br/>start, stop, memory]
  T[sites.ts<br/>table, host, prompt, blip] -->|start| R
  G[settle.ts<br/>free ground] --> T
  R --> S[session.ts<br/>= ActivitySession]
  S --> F[left.ts<br/>frames, Left] & K[keys.ts<br/>keys, mouse, finger] & A[stage.ts<br/>body, camera, models, people] & V[screen.ts + pen.ts<br/>title, picture, button] & Y[rhythm.ts<br/>lanes] & U[sounds.ts<br/>short sounds, songs]
  P[player:mode, death, load] -->|stop| R
```

| File | Job |
| --- | --- |
| `runner.ts` | the service; one session at a time, saved memory per activity |
| `session.ts` | what a script can ask for |
| `left.ts` | waits per frame; all throw `Left` when the player goes |
| `keys.ts` | arrows, WASD, space, E, Enter, gamepad, drag and tap as one |
| `stage.ts` | local metres of a place (player at the origin, looks to -Z), camera, things, people |
| `screen.ts`, `pen.ts` | DOM and the 2D picture over the game |
| `rhythm.ts` | judge and picture of falling notes |
| `sounds.ts` | clacks, dice, plucked string, zurna, davul: everything made in code |
| `sites.ts`, `settle.ts` | where it stands; setups appear at 110 m; places move out of walls and water |

- Modes: `board` opens a menu context (pointer, arrows), `stage` keeps the world and the activity context, `free` leaves the body to the player.
- Leaving: Escape or Backspace, F, gamepad B, the button on the screen; in free mode the skip key.
- Every other mode of the player (death, a mission that takes the body) ends the session.

Debugging: `?activity=<id>`; F3, group `activities`. `activities.test.ts` plays every pack with random keys and leaves it at five moments in three ways.
