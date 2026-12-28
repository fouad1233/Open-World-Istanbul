# Kapalıçarşı (Grand Bazaar)

The covered streets are walkable: the map already holds every street of the bazaar with its name, and the landmarks put painted vaults,
lit show windows by trade (gold, carpets, cloth, lamps, leather; fine goods within 17 m), tiled roofs, the two bedestens with lead domes and three gates on top.
Around it: Sahaflar Çarşısı, Büyük Valide Han, Kürkçü Han and the clothes stalls of the Mahmutpaşa slope.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places] --> G[game]
  M[(map: covered streets)] --> S[landmarks/parts/streets.ts] --> Q[four quarters] --> G
  H[hans, Sahaflar] --> G
```

| File | What |
| --- | --- |
| `district.json` | style, life, places, stalls, people |
| `landmarks/` | see its README |
| `landmarks.test.ts` | every landmark at all three levels |
| `wares.test.ts` | the goods in the windows: size, budget, places |

Sources: street plan and footprints from OpenStreetMap (compiled map); dates and patrons from encyclopaedic knowledge.
Known gaps: heights and positions of the two bedestens and of the gates are estimates; the bedestens cannot be entered; `streets.ts` is a
snapshot of the map and has to be cut again if the covered streets change there.
