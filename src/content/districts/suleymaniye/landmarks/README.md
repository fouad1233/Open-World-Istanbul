# Landmarks of Süleymaniye

```mermaid
flowchart TB
  subgraph NW [north-west, lower street behind them]
    D[suleymaniye-darussifasi] --- I[suleymaniye-imareti] --- T[suleymaniye-tabhanesi]
  end
  subgraph MID [terrace at 56.3 m]
    M[suleymaniye-medreseleri<br/>bean restaurants] --- A[suleymaniye-avlusu<br/>walls, gates, terrace] --- C[suleymaniye-camii] --- S[salis-rabi-medreseleri<br/>stepped]
  end
  subgraph SE [south-east]
    TU[suleymaniye-turbeleri] --- H[suleymaniye-darulhadisi] --- B[suleymaniye-hamami]
  end
  NW --- MID --- SE
  X[mimar-sinan-turbesi<br/>north corner]:::o
  E[suleymaniye-ahsap-evler<br/>200 m south-west]:::o
  Y[halic-metro-tuneli<br/>350 m north]:::o
  classDef o stroke-dasharray: 4
```

| Model | Notes |
| --- | --- |
| `suleymaniye-camii` | preset of the kit; the only one above the common triangle budget |
| `suleymaniye-avlusu` | wall runs with the height of their foot, measured outside the wall; terrace wall with workshops |
| `suleymaniye-turbeleri` | tomb of Süleyman with its colonnade, tomb of Hürrem, keepers' rooms, headstones |
| `mimar-sinan-turbesi` | wedge between two lanes: fountain house, garden wall, open canopy |
| `suleymaniye-medreseleri` | primary school and three madrasas in one front; signs are invented names |
| `suleymaniye-darussifasi`, `-imareti`, `-tabhanesi` | cloisters whose back stands on a high vaulted basement |
| `salis-rabi-medreseleri` | cells go down the hill in steps of 1.25 m |
| `suleymaniye-darulhadisi` | twenty cells in one row, five levels, lecture room at the northern end |
| `suleymaniye-hamami` | bath of the kit on a plinth |
| `suleymaniye-ahsap-evler` | seven timber houses on the plots of the map |
| `halic-metro-tuneli` | portal, abutment, cover up to the hillside |

**Moving something:** change `at` or `y` in `district.json`, then `landmark plan suleymaniye/<id>`. The feet of the walls in `suleymaniye-avlusu.ts` are relative to `y` = 56.3 m.
