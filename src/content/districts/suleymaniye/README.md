# Süleymaniye

The great silhouette above the Golden Horn: Sinan's mosque on its terrace, the whole complex around it, the bean restaurants of Tiryaki Çarşısı,
Sinan's own small tomb, a lane of timber houses and the mouth of the metro tunnel.

```mermaid
flowchart LR
  J[district.json] -->|style, life, buildings| CITY[houses, people, traffic of the map]
  J -->|places, props, beads| GAME[shops, viewpoints, small things]
  J -->|position, heading, clear, terrain| LM[landmarks/*.ts]
  LM --> PARTS[landmarks/parts<br/>cells, cloister, bean shops]
  LM --> KIT["@kit/ottoman, houses, bridges, plants, props"]
```

| File | Content |
| --- | --- |
| `district.json` | all data; one coordinate system lies behind the numbers, see below |
| `landmarks/` | 13 models, list in [`landmarks/README.md`](landmarks/README.md) |
| `landmarks.test.ts` | every landmark at all three levels: triangles, loose parts, size like in the manifest |

## One axis for the whole complex

Everything was measured on the map in the frame of the mosque: origin 41.016069, 28.96403 (middle of the prayer hall), front 317.8 degrees,
+X = 47.8 degrees = towards the Golden Horn, +Z = qibla. The terrace lies at 56.3 m; Mimar Sinan Caddesi is 4 to 6 m lower, the back of the soup kitchen 9 m lower.

The strip between the mosque and the terrace wall is cleared of map trees and bushes (`clear.what` of `suleymaniye-avlusu`): they stood in front of the view. The people who eat at the bean shops sit on the chair anchors of `parts/bean-shops.ts`.

The houses right under the terrace wall on the Golden Horn side are held at two floors (`buildings`), so that the view goes over their roofs. The court floor of the mosque lies 1.6 m above the terrace: whoever stands in the court needs `"y": 1.6` in `district.json`. The wall towards the Golden Horn is a low parapet, the other sides have the high grilled wall.

## Sources of the measurements

- Footprints, minarets, streets and ground heights: OpenStreetMap and Copernicus data of the compiled map. The four minarets of the model stand within 2 m of the mapped ones.
- Mosque: preset of `@kit/ottoman` (dome 26.5 m wide, 53 m high; minarets 76 and 56 m). The court is as wide as the hall.
- Tombs, madrasas, bath: general knowledge of the plans; heights are estimates. No photographs could be opened while this was built (the source was limiting requests).

## Known gaps

- Hospital, soup kitchen and guest house are regular cloisters of the kit on high basements; their real plans are less regular.
- The Botanical Garden is a viewpoint with benches and lamps, not a model; the institute building keeps its map shape.
- The mosque preset of the Ottoman kit is over the common budget (LOD 0 / 1 / 2 about 155 K / 15.5 K / 2.2 K triangles); the limits are entered in `landmarks.test.ts`, and the game prints a warning about it.
- The court fountain is the kit's round one; the real one is a rectangular marble tank.
- The lawn of the outer court is the map's grass, with tall tufts: a landmark cannot change the ground, so `suleymaniye-avlusu` only lays paving at the foot of the mosque and from the gates.
- The plain garden walls of the map around the precinct cannot be cleared; `suleymaniye-avlusu` is built around them, so its windows start 2.1 m above the ground and there is no gate towards Tiryaki Çarşısı.
- The bridge in front of the tunnel belongs to `golden-horn-bridges`.
- `Fatih/Sarıdemir` and `Fatih/Yavuz Sinan` have only style, no landmarks of their own.
