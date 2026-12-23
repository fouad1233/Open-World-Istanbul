# kit/ottoman/mosques — whole mosques from a few measurements

```mermaid
flowchart LR
  presets[presets.ts<br/>measurements] --> imperial & baroque
  imperial[imperial.ts<br/>levels from dome and heights] --> K[domes, courtyard, minaret, portal, windows]
  baroque[baroque.ts<br/>cube, great arches, lodge] --> K
  neighbourhood[neighbourhood.ts<br/>footprint + seed] --> K
  neighbourhood --> modern[modern.ts]
```

| Function | Example | Triangles LOD 0 / 1 / 2 |
| --- | --- | --- |
| `imperialMosque` | `imperialMosque(b, IMPERIAL_MOSQUES.sultanahmet)` | 44–154 K / 5–17 K / 0.9–2.4 K |
| `baroqueMosque` | `baroqueMosque(b, BAROQUE_MOSQUES.ortakoy)` | 29–36 K / 3–5 K / 1 K |
| `modernMosque` | `modernMosque(b, { width: 26, depth: 34, kind: 'shell' })` | 2 K / 0.5 K / 0.1 K |
| `neighbourhoodMosque` | `neighbourhoodMosque(b, { width: 18, depth: 24, seed: id })` | < 8 K / < 1.5 K / < 250, one draw call |

- The origin is the middle of the prayer hall at street level, the entrance looks to −Z. Real mosques turn their **back** to Mecca, so −Z points roughly north-west.
- `neighbourhoodMosque` uses the middle of the plot as origin and keeps inside `width` × `depth` (eaves reach out up to 0.85 m). Style `old`, `revival`, `tiled` or `modern` follows from seed and size unless given.
- In `ImperialMosqueSpec` the heights of dome and minarets count from the floor; `platform` is added below. `semiDomes` says how many exedrae each semi-dome has; a side that is left out gets a windowed tympanum.
- `imperialLevels(spec)` returns the heights of roof, shoulders and drum, to put something on top (`mahya`, scaffolding).
- Dimensions: domes, heights and halls of the imperial mosques from encyclopaedic sources; the heights of the baroque mosques are estimates from photographs.
- Anchors: `door.main`, `gate.front`, `gate.left`, `gate.right`, `fountain.taps`.

| File | Purpose |
| --- | --- |
| `imperial.ts` | central dome on four piers with 0, 1, 2 or 4 semi-domes, court or portico |
| `baroque.ts` | single-domed glass cube with sultan's lodge |
| `modern.ts` | metal shell or pierced cube |
| `neighbourhood.ts` | ordinary mosques of the quarters |
| `presets.ts` | `IMPERIAL_MOSQUES`, `BAROQUE_MOSQUES` |

Debugging: `npm run -s shot -- model dev/samples/ottoman.ts --export ortakoy --views front-left`; if a floor of domes floats, print `imperialLevels(spec)` first.
