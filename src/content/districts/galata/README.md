# Galata

The hill of the Genoese: the tower and its square, the music shops of Galip Dede Street, the quiet garden of the Mevlevi lodge, the Doğan Apartments
with their court above the Bosphorus, and four houses of prayer hidden between the slopes.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props,<br/>people, vehicles, beads, buildings] --> D[districts module]
  J --> L[landmarks module]
  F[landmarks/*.ts<br/>ten buildings] --> L
  P[landmarks/parts<br/>window rows, instruments] --> F
  K[kits: church, houses, ottoman] --> F
  L --> G[world]
  D --> G
```

| File | Content |
| --- | --- |
| `district.json` | everything that is data |
| [`landmarks/`](landmarks/README.md) | the buildings, one file each |
| `landmarks.test.ts` | every landmark at all three levels: triangles, loose parts, size like in the manifest |

## Things to do here

- The door of the tower offers a ride to the gallery (and back): `live` in `landmarks/galata-kulesi.ts`, needs `interaction` and `player`.
- The gate of the Doğan Apartments, the gate house of the lodge and the passage of SS Peter and Paul are open: walk through.

## Sources and measurements

- Plans, positions and headings: OpenStreetMap through `landmark fit` and `near`; slopes from the height model.
- Tower: outer diameter 16.45 m, 62.59 m to the tip of the cone, 66.9 m with the pole (Wikipedia, Structurae).
- Bereketzade Fountain: 1732, founded by Saliha Sultan, moved to the wall by the tower in the 1950s; size estimated.
- SS Peter and Paul: Fossati brothers 1841-43, court behind the street house (Wikipedia). All other heights are estimated from the number of storeys.

## Known gaps

- The piece of Genoese wall north-east of the tower (way 708327981) comes from the map with the default of 9 m and Byzantine brick bands; the real one is lower and of plain rubble.
  `clear` does not reach barriers (`src/kit/world/open-tile.ts`), so it cannot be replaced from here. Keep props and people out of its strip, 1.7 m to each side.
- No photograph could be compared: the search of Wikimedia Commons was closed while this was built. Colours, the storey heights of the tower and
  the side of its entrance (120°, towards the open part of the square) come from memory.
- Written sources put the visitors' deck at 51.65 m; here the gallery lies at 44.7 m, because with the deck higher the crown and the cone would not fit under 62.6 m.
- Building w165516149 has a flat roof on purpose: its sloping roof got a corner that ran 250 m across the square (buildings module).
- Grass of the map grows through the paved way of the lodge.
- Yüksek Kaldırım is a plain slope: the map has no steps there, and most of the old ones are gone in reality.
- The Teutonia club, the Schneidertempel and Narmanlı Han keep the shape of the map with their own colour and floors.
