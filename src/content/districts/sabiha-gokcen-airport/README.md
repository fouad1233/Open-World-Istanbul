# Sabiha Gökçen Airport

The airport of the Asian side, between Kurtköy and Pendik. Buildings, aprons and runways come from the map; this pack paints the airfield and keeps it free of trees.

```mermaid
flowchart LR
  A[airfield.json<br/>runways, taxiways, stands, holds] --> S[streets/build/airfield.ts] --> M[marks mesh of a near tile]
  J[district.json<br/>clear zone, wind sock] --> G[game]
  L[landmarks] --> G
```

| File | Content |
| --- | --- |
| `airfield.json` | world metres (x, z); from the OpenStreetMap ways `aeroway=runway, taxiway, parking_position` and nodes `holding_position` (ODbL) |
| `district.json` | the cleared polygon (runways plus 75 m, taxiways plus 45 m, gaps closed) and the wind sock |
| `landmarks/` | the wind sock |

Two runways: 06L/24R (2,996 m x 45 m) and 06R/24L (3,535 m x 60 m, opened in 2023). The letters L and R are not painted: the painter knows only digits.
Known gaps: no approach lamps, taxiway signs or stand numbers; the terminal is the plain block of the map; thresholds are taken to lie at the ends of the pavement.
