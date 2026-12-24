# Landmarks of Eminönü

```mermaid
flowchart LR
  O[kit/ottoman] --> yeni-cami & rustem-pasa-camii & turhan-sultan-turbesi & hunkar-kasri
  P[parts/] --> misir-carsisi
  O --> P
  W[kit/waterfront] --> balik-ekmek-tekneleri & eminonu-vapur-iskelesi & eminonu-motor-iskelesi & eminonu-rihtimi
  B[kit/boat] --> eminonu-motor-iskelesi
  M[kit/model] --> is-bankasi-muzesi & eminonu-altgecidi
```

| File | What it is |
| --- | --- |
| `yeni-cami.ts` | New Mosque: preset of the kit with the plan of the map, wide stairs where people sit |
| `misir-carsisi.ts` | Spice Bazaar with both vaulted streets; the floors climb with the ground, each arm is tilted as a whole |
| `rustem-pasa-camii.ts` | mosque on a terrace above shops, stair at the corner, tiles in the porch |
| `turhan-sultan-turbesi.ts`, `hunkar-kasri.ts` | tomb with annexe, royal pavilion with the street through it |
| `is-bankasi-muzesi.ts` | bank building of 1892 |
| `eminonu-rihtimi.ts` | quay wall and its paved edge on both sides of the bridge; the `terrain` strips in `district.json` belong to the same lines |
| `balik-ekmek-tekneleri.ts` | three gilded boats that roll at the quay (`live`), stools and parasols |
| `eminonu-vapur-iskelesi.ts`, `eminonu-motor-iskelesi.ts` | ferry pier, motorboat pier |
| `eminonu-altgecidi.ts` | mouth of the underpass, used twice; `ACROSS` must match the distance of the two in `district.json` |

Debugging: if a street of the bazaar sinks into the ground, compare `START`, `CROSS`, `FAR_FLOOR` with the `terrain` steps of `misir-carsisi` in `district.json`: the ground lies 0.15 to 0.3 m below the floor.
