# Kız Kulesi and Salacak

The sunset place of the city: the Maiden's Tower on its islet, the steps with cushions and tea opposite, the small pier with the boats, anglers along the coast road, two mosques on the slope.

```mermaid
flowchart LR
  T((kiz-kulesi<br/>islet, fort, tower to walk up)) -. boat .- P[salacak-iskelesi<br/>pier, ticket house]
  T -. view .- S[salacak-merdivenleri<br/>cushions, tea, string lights]
  S --- R[coast road<br/>anglers, benches, boat harbour] --- P
  S -->|up the slope| F[salacak-fatih-camii]
  F --> A[ayazma-camii<br/>skyline]
  D[district.json] --> T & P & S & F & A
```

| File | Purpose |
| --- | --- |
| `district.json` | style, life, landmarks, places, props, people, boats, beads |
| `district.json` `people` with `sit*` | sit on fixed cushion pairs of the steps: `TAKEN` in `landmarks/salacak-merdivenleri.ts`; move both together |
| `landmarks/` | the five landmarks, [README](landmarks/README.md) |
| `landmarks.test.ts` | all three levels against the budget; `LARGE` is empty |

## Sources

- **Maiden's Tower**: plan from the outlines of OpenStreetMap; shape after the restoration of 2023 (masonry fort with battlements, square shaft, white cabin, lead dome with an upper balcony, entrance house, beacon) from press photographs,
  looked at only. Heights are estimated from those photographs with the width of the tower as the measure: balcony 17.5 m above the quay, finial 41 m above the sea.
- **Ayazma Mosque**: position of the dome and length from OpenStreetMap, lodge to the left and minaret to the right of the visitor from photographs on Wikimedia Commons and the encyclopaedia of Islam (TDV); heights estimated.
- **Steps, pier, small mosque**: footprint and shoreline from the map, the rest from general knowledge; no photograph was available while they were built.

## Known gaps

- The stairs inside the tower are invented (ten flights round an open well), and so is the furniture of the museum hall.
- The bird houses of the Ayazma Mosque are missing; its courtyard has a gate with two short walls instead of the whole precinct wall.
- The mosque of Salacak is the tiled type of the kit, not a survey.
- The ground of the map rises steeply behind the quay; terrain patches level a strip at the steps and at the pier only.
- Seated people have a height above the terrain (`y`): a change of the terrain patch or of the step heights needs new values.
- Checked in the game with draft pictures only; no frame-rate measurement (no GPU).
