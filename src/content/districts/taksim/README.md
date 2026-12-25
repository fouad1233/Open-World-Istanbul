# taksim — Taksim, Gümüşsuyu and Talimhane

The square with everything people know from the news and from postcards: the Republic Monument, the mosque, the opera with its red ball, the park, the hotel tower.

```mermaid
flowchart LR
  J[district.json] --> W[world module<br/>style, patches, clear zones] & L[landmarks module<br/>place, heading, size] & P[population, props, places]
  M[landmarks/*.ts<br/>10 models] --> L
  K["@kit/ottoman, church, towers, props"] --> M
  H[landmarks/parts<br/>outline, bronze, flowers] --> M
  T[landmarks.test.ts] -. checks .-> J & M
```

| File | Content |
| --- | --- |
| `district.json` | style, life, 10 landmarks, places, props, people, vehicles, beads, heights of known houses |
| `landmarks/` | the models: [README](landmarks/README.md) |
| `landmarks/parts/` | walls along an outline, bronze figures, flower beds: [README](landmarks/parts/README.md) |

**Sources.** Outlines, axes and dome sizes come from the map (OpenStreetMap). Heights and years from encyclopaedic knowledge: monument 11 m (1928), mosque dome 30 m and minarets 61 m (2021),
distribution house 1732, church 1880, barracks 1862. Heights of the opera, the hotels and the wings of the barracks are estimates.
No photograph could be opened while this was built (the picture service was limiting requests), so colours and facade rhythm are from memory.

**Known gaps.** The district was checked with the landmark tools and model pictures only; no picture of the finished square in the running game exists yet. The bronze groups of the monument have the right cast and arrangement, not the real faces and folds. The opera wings behind the glass hall are plain boxes. The stairs of Gezi Park towards the square are missing;
the park meets the square as a slope. The hotels carry invented names. The map draws the dome of Hagia Triada 7 m beside its nave; the model puts it over the crossing.
