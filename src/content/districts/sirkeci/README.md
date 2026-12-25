# Sirkeci

The terminus quarter: station, the great post office, the Fourth Vakıf Han, the car ferry ramp to Harem, hotel and sweet-shop streets.

```mermaid
flowchart LR
  J[district.json] --> G[sirkeci-gari<br/>station kit]
  J --> P[buyuk-postane]
  J --> V[dorduncu-vakif-han]
  J --> I[sirkeci-iskelesi]
  O[landmarks/parts/outline] --> P & V
```

| File | What |
| --- | --- |
| `district.json` | style, life, landmark places, shops, props, people, vehicles, beads |
| `landmarks/` | four landmarks |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions, footprints and ground heights from the compiled map (`atlas`, `landmark fit`); dimensions from the kit presets and general knowledge. No photograph was compared.

Known gaps: tomb of Abdülhamid I is only a map building; the post office atrium cannot be entered; facade details are approximated.
