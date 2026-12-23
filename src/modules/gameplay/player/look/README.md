# player/look — the picture of the player

```mermaid
flowchart LR
  walker[Walker] -- two fixed steps --> presence[Presence] -- position, clip, rate --> handle[(CharacterHandle)]
  presence -- footsteps --> events((player:footstep))
  figure[Figure] -. while characters is missing .-> handle
  canopy[buildCanopy] --> models[(models)]
```

| File | Job |
| --- | --- |
| `presence.ts` | Interpolates in the frame of the deck, softens stairs, asks for clips only when they change, counts steps |
| `figure.ts` | Jointed doll as a stand-in, `Ghost` without any picture, clothes of the first day |
| `canopy.ts` | Parachute of nine cells with lines and harness; the shoulders are the origin |

Trap: `play` goes to the character only when the wanted clip changes. A shot or a greeting played by another module stays until then.

Debugging: `npm run -s shot -- model src/modules/gameplay/player/look/canopy.ts --export buildCanopy`.
