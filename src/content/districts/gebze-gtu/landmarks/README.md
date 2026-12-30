# gebze-gtu/landmarks — what stands where

```mermaid
flowchart TB
  subgraph north[north of the railway]
    D100[d100-kapisi] --- K[kongre-merkezi] --- M[muhendislik-fakultesi] --- C[kelebek-cafe, kafe-bahcesi, yabanci-diller, kirtasiye, gol-parki]
    C --- A[mimarlik-fakultesi, mimarlik-m, -k, -u, ogrenci-yemekhanesi] --- I[isletme-fakultesi]
    A --- Z[yol-kenari, yol-calilari, dubalar-*] --- BB[beyaz-bina, beyaz-hol]
    R[rektorluk] --- X[hunkar-cesmesi-camii]
    N[nanoteknoloji] --- G[ana-kapi]
  end
  north -- altgecit --> south
  G -- gtu-fatih-istasyonu --> south
  subgraph south[south of the railway]
    B[bilgisayar-muhendisligi] --- E[elektronik-insaat] --- H[havacilik-fakultesi, havacilik-atolye]
    DE[merkezi-derslikler] --- L[kutuphane] --- KM[kimya-muhendisligi, molekuler-biyoloji]
    T[temel-bilimler] --- Y[harita-endustri, biyomuhendislik] --- Q[kyk-yurdu]
  end
```

| Certainty of the look | Landmarks |
| --- | --- |
| film of the owner of the game, December 2026: sizes solved from its pictures | `kirtasiye` `kafe-bahcesi` `kelebek-cafe` (garden side) `yabanci-diller` (south and east) `mimarlik-fakultesi` (south-east and north-east) `beyaz-bina` (court and east) `beyaz-hol` `yol-kenari` `yol-calilari` `dubalar-*`; seen between trees only: `mimarlik-m` |
| photographs or drawings | `ana-kapi` `d100-kapisi` `rektorluk` `kutuphane` `kongre-merkezi` (south side) `muhendislik-fakultesi` (north side) `bilgisayar-muhendisligi` `temel-bilimler` `havacilik-*` `kimya-muhendisligi` `molekuler-biyoloji` `kyk-yurdu` `altgecit` `hunkar-cesmesi` (measured) |
| aerial photograph or building site, details added | `nanoteknoloji` `harita-endustri` `biyomuhendislik` |
| drawn campus map only | `elektronik-insaat` `isletme-fakultesi` `merkezi-derslikler` `ogrenci-yemekhanesi` `hunkar-cesmesi-camii` `gtu-fatih-istasyonu` `gol-parki` |
| nothing found, built like the neighbours | `mimarlik-k` `mimarlik-u`, the court of `mimarlik-fakultesi`, the north sides of `yabanci-diller` and `beyaz-bina` |

`kafe-bahcesi` and `yol-calilari` reach over a slope: their things stand on heights baked from the map (`parts/heights.json`), their `y` is the highest of these. Bake them again when
the ground there changes. `yol-calilari` also carries the `terrain` of the asphalt road: the map has a hollow of five metres there, the film shows level ground at 10.4 to 11.9 m.

`otopark-*` are the solar car parks of 2026, `yon-*` the direction signs. `gtu-fatih-istasyonu` and `altgecit` stand on the level of the rails (`y` in `district.json`): change it when
the railway profile of the map changes.
