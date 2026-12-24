# ayasofya/landmarks

```mermaid
flowchart TB
  subgraph north[north]
    S[sogukcesme-sokagi<br/>13 timber houses at the palace wall]
  end
  subgraph middle[middle]
    Y[yerebatan-sarnici<br/>entrance and hall below] --- M[milyon-tasi<br/>pillar, water tower]
    V[ayasofya-avlusu<br/>fountain, school, clock house] --- A[ayasofya] --- F[ucuncu-ahmet-cesmesi]
    T[ayasofya-turbeleri<br/>four tombs] --- A
  end
  subgraph south[south]
    H[haseki-hurrem-hamami]
  end
  north --- middle --- south
```

| File | Remember |
| --- | --- |
| `ayasofya.ts` | order of drawing only; the building is in [`parts/`](parts/README.md) |
| `ayasofya-turbeleri.ts`, `ayasofya-avlusu.ts` | same axes as the church: −Z west, −X the square |
| `haseki-hurrem-hamami.ts` | two equal baths back to back, mirrored in z; only the men have a porch |
| `sogukcesme-sokagi.ts` | `SLOPE` is the height of the kerb along the row, y = 0 is 38 m above the sea |
| `yerebatan-sarnici.ts` | the node `hall` is invisible until the player goes down; then the player counts as underground (`physics.setUnderground`) and the light of the sky is turned down. The water is a pane of dark glass over a second, mirrored hall |
| `milyon-tasi.ts` | pillar, railing, water tower |

**Debugging:** the hall alone: `landmark views ayasofya/yerebatan-sarnici`. Stuck below? `player.teleport` to any street: `live` notices and gives light and terrain back.
