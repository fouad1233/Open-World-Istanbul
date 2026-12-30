# gebze-gtu/landmarks — what stands where

```mermaid
flowchart TB
  subgraph north[north of the railway]
    D100[d100-kapisi] --- K[kongre-merkezi] --- M[muhendislik-fakultesi] --- C[kelebek-cafe, yabanci-diller, gol-parki]
    C --- A[mimarlik-fakultesi, ogrenci-yemekhanesi] --- I[isletme-fakultesi]
    R[rektorluk] --- X[hunkar-cesmesi-camii]
    N[nanoteknoloji] --- G[ana-kapi] --- GA[kapi-adasi, kapi-arkasi] --- GW[sokak-duvari-1 to 6, guney-1, guney-2]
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
| film made on the spot, measured | `ana-kapi` `kapi-adasi` `kapi-arkasi` `sokak-duvari-1` `sokak-duvari-2` |
| the same wall, continued | `sokak-duvari-3` to `-6` (north of the film), `sokak-duvari-guney-1` `-2` (seen from afar at its beginning) |
| photographs or drawings | `d100-kapisi` `rektorluk` `kutuphane` `kongre-merkezi` (south side) `muhendislik-fakultesi` (north side) `bilgisayar-muhendisligi` `temel-bilimler` `havacilik-*` `kimya-muhendisligi` `molekuler-biyoloji` `yabanci-diller` `kelebek-cafe` `kyk-yurdu` `altgecit` `hunkar-cesmesi` (measured) |
| aerial photograph or building site, details added | `nanoteknoloji` `harita-endustri` `biyomuhendislik` |
| drawn campus map only | `elektronik-insaat` `isletme-fakultesi` `mimarlik-fakultesi` `merkezi-derslikler` `ogrenci-yemekhanesi` `hunkar-cesmesi-camii` `gtu-fatih-istasyonu` `gol-parki` |

`otopark-*` are the solar car parks of 2026, `yon-*` the direction signs. `gtu-fatih-istasyonu` and `altgecit` stand on the level of the rails (`y` in `district.json`): change it when
the railway profile of the map changes.

**The main gate** is four kinds of landmark: the building with its level forecourt (`ana-kapi`), the round island before it (`kapi-adasi`), the walk behind it (`kapi-arkasi`) and the wall
along the street. The last two carry heights above the sea (`y` 0); the wall takes its line from `parts/wall.json`. People pass between the turnstiles because their bodies stop them less
than they show, and through the swing gate, which has no collision; cars pass through the arms of the lift gates, only the boxes at their ends are hard.
