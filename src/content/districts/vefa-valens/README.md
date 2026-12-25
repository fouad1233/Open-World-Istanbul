# Vefa and the Valens Aqueduct

The aqueduct over Atatürk Boulevard, Şehzade Mosque, City Hall, Kalenderhane, Saraçhane park and a boza shop.

```mermaid
flowchart LR
  J[district.json] --> K[bozdogan-kemeri<br/>fortress kit]
  J --> S[sehzade-camii<br/>imperialMosque preset]
  J --> C[belediye-sarayi]
  J --> L[kalenderhane-camii]
```

| File | What |
| --- | --- |
| `district.json` | style, life, landmark places, shops, props, people, vehicles, beads |
| `landmarks/` | four landmarks |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions, footprints and ground heights from the compiled map (`atlas`, `landmark fit`); dimensions from the kit presets and general knowledge. No photograph was compared.

Known gaps: Vefa Church Mosque and the medreses are map buildings only; no Fatih monument (only a statue prop); aqueduct piers may stand on traffic lanes; the test ignores the loose grass tufts of the kit.
