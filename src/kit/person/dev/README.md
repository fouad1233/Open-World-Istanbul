# kit/person/dev — preview page

Every person stands alone at the origin and gets one tile of the picture, so light and camera are the same for all.

```mermaid
flowchart LR
  Q[query string] --> P[people.ts<br/>pose, light, tiles]
  L[looks.ts<br/>sets of people] --> P
  P --> K[../index.ts] --> S[picture + report<br/>build times, triangles]
```

| Query | Values |
| --- | --- |
| `set` | `street`, `layers` (outer over inner clothes), `tops`, `women`, `bottoms`, `hair`, `hats`, `faces`, `ages`; several with a comma |
| `pick` | numbers inside the set |
| `turn` | degrees; several = one row each |
| `lod` | 0, 1, 2 |
| `pose` | `stand`, `canonical`, `bind`, `sit`, `arms`, `reach`, `run`, or a moment of a clip: `idle@0.3`, `walk@0.25`, `sit-drive@0.3`, `pet.kneel@0.5` ... (`POSES` in `layering.ts`) |
| `close` | portraits |
| `light` | `day`, `evening`, `shade` |
| `wet` | 0..1 |

`looks.ts` also feeds the tests in `../person.test.ts`.
