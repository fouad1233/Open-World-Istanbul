# gebze-gtu/landmarks — what stands where

```mermaid
flowchart TB
  subgraph north[north of the railway]
    D100[d100-kapisi] --- K[kongre-merkezi] --- M[muhendislik-fakultesi] --- C[kelebek-cafe, yabanci-diller, gol-parki]
    C --- A[mimarlik-fakultesi, ogrenci-yemekhanesi] --- I[isletme-fakultesi]
    R[rektorluk] --- X[hunkar-cesmesi-camii]
    N[nanoteknoloji] --- G[ana-kapi]
  end
  north -- altgecit --> south
  G -- gtu-fatih-istasyonu --> south
  subgraph south[south of the railway]
    B[bilgisayar-muhendisligi, bilgisayar-meydani] --- E[elektronik-insaat] --- H[havacilik-fakultesi, havacilik-atolye]
    DE[merkezi-derslikler] --- L[kutuphane] --- KM[kimya-muhendisligi, molekuler-biyoloji]
    T[temel-bilimler] --- Y[harita-endustri, biyomuhendislik] --- Q[kyk-yurdu]
  end
```

| Certainty of the look | Landmarks |
| --- | --- |
| measured from a film | `bilgisayar-muhendisligi` (front, north side) `bilgisayar-meydani` |
| photographs or drawings | `ana-kapi` `d100-kapisi` `rektorluk` `kutuphane` `kongre-merkezi` (south side) `muhendislik-fakultesi` (north side) `temel-bilimler` `havacilik-*` `kimya-muhendisligi` `molekuler-biyoloji` `yabanci-diller` `kelebek-cafe` `kyk-yurdu` `altgecit` `hunkar-cesmesi` (measured) |
| aerial photograph or building site, details added | `nanoteknoloji` `harita-endustri` `biyomuhendislik` |
| drawn campus map only | `elektronik-insaat` `isletme-fakultesi` `mimarlik-fakultesi` `merkezi-derslikler` `ogrenci-yemekhanesi` `hunkar-cesmesi-camii` `gtu-fatih-istasyonu` `gol-parki` |

`otopark-*` are the solar car parks of 2026, `yon-*` the direction signs. `gtu-fatih-istasyonu` and `altgecit` stand on the level of the rails (`y` in `district.json`): change it when
the railway profile of the map changes.

`bilgisayar-muhendisligi` can be entered: its door stands in `live`, one comes out on the stone floor before it. `bilgisayar-meydani` lays the only paving that is not of the map: square, path from the road, shelters, bushes; it lies 3 cm over
ground levelled to 6.58 m. Both are written in one frame (front wall at z = -22.6), the square is moved by 36 m.
