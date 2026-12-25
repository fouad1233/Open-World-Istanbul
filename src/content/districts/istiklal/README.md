# districts/istiklal — İstiklal Caddesi

The avenue between Taksim and the Tünel end of Tomtom: the passages, the red-brick church, the school gate where everybody meets, fish market and tavern street,
three embassies. Aya Triada and the square belong to `taksim`, the Tünel end and the Pera hotels to `sishane-pera`.

```mermaid
flowchart LR
  J[district.json] --> W[world module<br/>style, terrain patches, clear zones] & M[landmarks module<br/>place, heading, size] & P[people, stalls, tables, beads]
  L[landmarks/*.ts<br/>16 landmarks] --> M
  K[kit/houses, kit/church, kit/ottoman] --> L
  T[landmarks.test.ts] -. checks .-> J & L
  R[content/rail/t2.json<br/>red tram] -. runs through .-> W
```

| File | Content |
| --- | --- |
| `district.json` | landmarks, places, props, people, vehicles, 5 beads, corrected houses |
| [`landmarks/`](landmarks/README.md) | the landmarks and what is where |
| `landmarks.test.ts` | every landmark at three levels: triangles, size, loose parts, height and radius |

## Sources of the measurements

- Plans, positions, headings: OpenStreetMap footprints, including the round court of Çiçek Pasajı and the transept of St Anthony. Ground heights: the game terrain.
- St Anthony: nave 20 m wide, 1906-1912 (encyclopaedic); front (friezes, wheel windows, portals, turrets, brick colour) drawn after two photographs of Wikimedia Commons, its height estimated from them. Building years and architects: encyclopaedic, from general knowledge.
- Heights of all other houses are number of storeys times storey height, not measured. For all but St Anthony no photograph could be fetched (Wikimedia limited the search),
  so their ornament and colours come from general knowledge.

## Traps

- The hill falls quickly to the east. Houses stand with `y` on the level of their street door; `cellar` in `palazzo` closes the wall below on the low side.
- The arcade of Çiçek Pasajı lies level at 73.5 m, the fish market beside it is 0.8 m lower: a terrain patch lifts the lane at the side door.
- The tram runs in the middle of the avenue. Props keep 3.5 m from the centre line.
- Nevizade is only 3.4 m wide at its western end: one row of tables there, two further east.

## Known gaps

- Avrupa Pasajı is not on the map: it fills the gap between the houses, so its arcade is 3 m wide and 39 m long, less than the real one.
- Halep, Rumeli and Hazzopulo passages are ordinary map houses; Grand Pera has no interior.
- Aznavur Pasajı: the exact plot is not named on the map; it stands on the most likely one, and its arcade is much shorter than the real one.
- Whether Ağa Camii shows a dome or a hipped roof to the street was not checked.
