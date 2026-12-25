# Çapa and Topkapı

Wide avenues, hospitals and dense flats; Sinan's Kara Ahmet Paşa Mosque under the walls.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props] --> G[game]
  L0[kara-ahmet-pasa-camii] --> G
```

| File | Purpose |
| --- | --- |
| `district.json` | look of the streets, people, props, places, beads |
| `landmarks/kara-ahmet-pasa-camii.ts` | Ottoman kit, dome about 12.5 m, one minaret, court |
| `landmarks.test.ts` | checks every landmark at three levels |

Positions and sizes: the compiled map (`landmark near` / `fit`); history from general knowledge.

Known gaps: The hexagonal inner plan is not modelled. Medical faculty, police headquarters, Haseki and Fenari İsa are map buildings with a facade. Pertevniyal Valide Mosque was not found in the map and is missing.
