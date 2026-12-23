# example-sultanahmet — sample district

Shows every part of a district that the engine reads, with three simplified landmarks. **Temporary:** the teams of `sultanahmet` and `ayasofya` replace it; delete this
folder when the first of them arrives, because a neighbourhood belongs to one district only. How to make a district: [`docs/district-guide.md`](../../../../docs/district-guide.md)

```mermaid
flowchart LR
  J[district.json] --> W[world module<br/>style, patches, clear zones] & L[landmarks module<br/>place, heading, size]
  A[landmarks/ayasofya.ts] & S[landmarks/sultanahmet-camii.ts] & O[landmarks/dikilitas.ts] --> L
  K["@kit/ottoman"] --> A & S
  T[landmarks.test.ts] -. checks .-> J & A & S & O
```

| File | Content |
| --- | --- |
| `landmarks/ayasofya.ts` | Hagia Sophia, composed from parts of the Ottoman kit and plain shapes |
| `landmarks/sultanahmet-camii.ts` | one call of the kit with a ready preset |
| `landmarks/dikilitas.ts` | Obelisk of Theodosius, written by hand |

Known simplifications: no tombs, no madrasa and no şadırvan beside Hagia Sophia; the obelisk stands on the level of the square instead of in its pit.
