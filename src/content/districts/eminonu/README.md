# Eminönü

The busiest pavement of the city, between the New Mosque, the Spice Bazaar, the market streets of Tahtakale and the ferries. Everything here is data plus eleven landmarks; the streets and ordinary houses come from the map.

```mermaid
flowchart LR
  Q[Quay<br/>fish boats, two piers] --- U[underpass<br/>two mouths] --- S[Square<br/>simit, pigeons, taxis]
  S --- Y[New Mosque] --- H[Sultan's pavilion]
  S --- M[Spice Bazaar<br/>walkable inside]
  Y --- T[Tomb of Turhan Sultan] --- I[İş Bankası Museum]
  M --- HS[Hasırcılar street<br/>stalls, porters] --- R[Rüstem Paşa Mosque] --- TK[Tahtakale]
```

| File | Purpose |
| --- | --- |
| `district.json` | style of the houses, life, places, props, people, beads, heights of known buildings |
| [`landmarks/`](landmarks/README.md) | the buildings |
| `landmarks.test.ts` | every landmark at all three levels: triangles, size, loose parts |

## Sources

- Plans: outlines of the OpenStreetMap map (`atlas footprint`), all models lie on them.
- New Mosque: dome 17.5 m wide and 36 m high, minarets of 52 m with three balconies (TDV İslâm Ansiklopedisi, preset of the Ottoman kit); proportions compared with photographs on Wikimedia Commons.
- Rüstem Paşa Mosque: dome 15.2 m wide, 22.8 m high, eight piers, half domes in the diagonals, terrace over shops (encyclopaedias).
- Spice Bazaar: L-shaped, six gates, about 88 shops, 1664. Heights of vault, heads and shops are estimates.
- Tomb, pavilion, museum: plan from the map, heights and rhythm of the windows estimated. The photograph service was limited, so these three were made from memory.

## Known gaps

- The passage of the underpass is not modelled, and its mouths are small houses instead of open stairs, because the ground of the map cannot be cut sharply: at the doors the player is taken to the other side.
- Inside the Spice Bazaar the shops are scenery; to buy something use the shops of Hasırcılar street. The mosques have no interior.
- Some people (porters, anglers, shopkeepers) appear as soon as `content/characters` has their archetypes.
- The preset `yeniCami` has 1551 triangles at LOD 2, 51 above the budget (entered in the test).
