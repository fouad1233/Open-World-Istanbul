# gebze-gtu/landmarks — what stands where

```mermaid
flowchart TB
  subgraph north[north of the railway]
    D100[d100-kapisi] --- K[kongre-merkezi] --- M[muhendislik-fakultesi] --- C[kelebek-cafe, yabanci-diller, gol-parki]
    C --- A[mimarlik-fakultesi, ogrenci-yemekhanesi] --- I[isletme-fakultesi]
    R[rektorluk] --- X[hunkar-cesmesi-camii]
    N[nanoteknoloji] --- G[ana-kapi]
    DK[dere-kuzey] --> DO[dere-kongre] --> DB[dere-koprusu] --> DM[dere-orta] --> DR[dere-ray]
  end
  north -- altgecit --> south
  G -- gtu-fatih-istasyonu --> south
  subgraph south[south of the railway]
    B[bilgisayar-muhendisligi] --- E[elektronik-insaat] --- H[havacilik-fakultesi, havacilik-atolye]
    DE[merkezi-derslikler] --- L[kutuphane] --- KM[kimya-muhendisligi, molekuler-biyoloji]
    DG[dere-guney]
    T[temel-bilimler] --- Y[harita-endustri, biyomuhendislik] --- Q[kyk-yurdu]
  end
```

| Certainty of the look | Landmarks |
| --- | --- |
| photographs or drawings | `ana-kapi` `d100-kapisi` `rektorluk` `kutuphane` `kongre-merkezi` (south side) `muhendislik-fakultesi` (north side) `bilgisayar-muhendisligi` `temel-bilimler` `havacilik-*` `kimya-muhendisligi` `molekuler-biyoloji` `yabanci-diller` `kelebek-cafe` `kyk-yurdu` `hunkar-cesmesi` (measured) |
| film of December 2026 | `altgecit` (measured) `dere-koprusu` `dere-orta` |
| aerial photograph or building site, details added | `nanoteknoloji` `harita-endustri` `biyomuhendislik` |
| drawn campus map only | `elektronik-insaat` `isletme-fakultesi` `mimarlik-fakultesi` `merkezi-derslikler` `ogrenci-yemekhanesi` `hunkar-cesmesi-camii` `gtu-fatih-istasyonu` `gol-parki` |
| map only, bed as in the film | `dere-kuzey` `dere-kongre` `dere-ray` `dere-guney` |

`otopark-*` are the solar car parks of 2026, `yon-*` the direction signs. `gtu-fatih-istasyonu` stands on the level of the rails (`y` in `district.json`): change it when
the railway profile of the map changes. `altgecit` has `y` 0 and absolute heights; its deck follows the rails in `parts/under-bridge.ts` (`bed`).
