# districts/sultanahmet — Sultanahmet

The mosque with six minarets, the monuments of the Hippodrome, the palace of İbrahim Paşa, and around them low timber and stone houses.
It is also the finished sample of [`docs/district-guide.md`](../../../../docs/district-guide.md). Hagia Sophia and the bath of Hürrem belong to `ayasofya`.

```mermaid
flowchart LR
  J[district.json] --> W[world module<br/>style, terrain patches, clear zones] & M[landmarks module<br/>place, heading, size] & P[people, props, beads]
  L[landmarks/*.ts<br/>13 landmarks] --> M
  K[kit/ottoman, kit/palace] --> L
  T[landmarks.test.ts] -. checks .-> J & L
```

| File | Content |
| --- | --- |
| `district.json` | 13 landmarks, 12 places, props, people, taxis, 5 beads, 29 corrected buildings, one zone without trees |
| [`landmarks/`](landmarks/README.md) | the landmarks and what is where |
| `landmarks.test.ts` | every landmark at three levels: triangles, size, loose parts, height and radius |

## Sources of the measurements

- Plans, positions and headings: footprints and building parts of OpenStreetMap (minarets, galleries and court of the mosque, both courts of the palace).
- Mosque: dome 23.5 m wide and 43 m high, minarets 64 m, two exedrae on the side of the qibla and three on the others (encyclopaedic).
  The height of the two minarets at the court (55 m) is an estimate.
- Obelisk of Theodosius 18.5 m (25.6 m with base), Serpent Column 5.35 m, Walled Obelisk 32 m: encyclopaedic, from memory.
- Heights of palace, tomb, Firuz Ağa, pavilion and shops are estimates.

## Traps

- The view from the pool to the mosque is kept open by `clear` (trees only): a wedge from the viewpoint `iki-cami-seyri` towards the dome.
- The map has a market place at the Arasta, and `street-props` fills the lane with fruit stalls wherever there is room. The goods in front of the shops
  (every 3.3 m on both sides) take that room; remove them and the stalls come back.
- Hotels west of the square got their floors and fronts by hand: the map only knows "hotel", which is drawn as a modern block.

## Known gaps

- Only the mosque could be compared with photographs (Wikimedia limited most requests): colours and ornament of the rest come from general knowledge.
- The map draws its own chain-link fence round the obelisks, outside the iron railing of the models: clear zones cannot remove fences yet.
- Between roof and exedrae the real mosque has one more stepped tier of walls than the kit draws.
- The three monuments of the Hippodrome stand on the level of the square; in reality they stand in pits 2 to 3 m deep. The terrain grid of 4 m cannot
  show a pit that small.
- `sultanahmet-camii` is over the common triangle budget at every level (155 K / 19.5 K / 2.4 K), like the preset of the kit.
- The lights between the minarets hang all year round, not only in Ramadan. The ramp of the sultan's pavilion is missing. Nothing can be entered yet.
- Vaults of the Sphendone, the south end of the Hippodrome, lie in `kucuk-ayasofya`.
