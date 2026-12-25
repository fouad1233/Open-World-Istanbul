# Rumeli Hisarı

The shore village under the second bridge: the fortress of 1452 on its slope, the red Perili Köşk, the small mosque by the road, the white coast palace of Baltalimanı, anglers and students on the promenade.

```mermaid
flowchart LR
  J[district.json] --> H[rumeli-hisari] & P[perili-kosk] & M[haci-kemalettin-camii] & B[baltalimani-sahil-sarayi]
  H --> F[kit/fortress]
  P & B --> A[kit/palace]
  M --> O[kit/ottoman]
```

| File | What |
| --- | --- |
| `district.json` | style, life, places, props, people |
| `landmarks/rumeli-hisari.ts` | three great towers, ten watch towers, walls, sea gate, guns; own simple shapes from middle distance |
| `landmarks/perili-kosk.ts` | brick mansion with corner tower |
| `landmarks/haci-kemalettin-camii.ts` | neighbourhood mosque |
| `landmarks/baltalimani-sahil-sarayi.ts` | waterside palace in three blocks |

**Sources.** Plan and ground heights of the fortress: outline r7318154 of the compiled map. Tower sizes and dates: encyclopaedic knowledge, not checked against a survey.

**Over budget.** The fortress has about 137 K triangles at LOD 0 (limit of a landmark: 120 K); the test lists it.

**Gaps.** The map has no footprint of the Baltalimanı palace, its place and size are estimates. The Japanese garden is a place only. The gate of the fortress does not open into a walkable courtyard with stairs to the towers.

**Debugging.** `landmark plan rumeli-hisari/rumeli-hisari` shows walls against the outline.
