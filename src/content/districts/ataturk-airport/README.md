# Atatürk Airport

The old airport of Yeşilköy. Its paint and lamps are drawn by the streets module from `airfield.json`; trees and props are cleared from the whole manoeuvring area.

```mermaid
flowchart LR
  A[airfield.json<br/>runway, taxiways, stands, holds] --> S[streets/build/airfield.ts] --> M[marks mesh of a near tile]
  J[district.json<br/>clear zone, wind sock] --> G[game]
  L[landmarks] --> G
```

| File | Content |
| --- | --- |
| `airfield.json` | world metres (x, z); from the OpenStreetMap ways `aeroway=runway, taxiway, parking_position` and nodes `holding_position` (ODbL) |
| `district.json` | the cleared polygon (hull of runway and taxiways plus 70 m) and the wind sock |
| `landmarks/` | the wind sock |

The map holds one runway, 05/23 (2,445 m between the thresholds). The former runways 17/35 lie under the park and the hospital that were built after the airport closed. Marking sizes follow ICAO Annex 14, volume I.
Known gaps: no approach lamps, no taxiway signs, no stand numbers; the two other aprons of concrete at other helipads are not painted.
