# gebze-gtu/landmarks — what stands where

```mermaid
flowchart TB
  subgraph north[north of the railway]
    D100[d100-kapisi] --- K[kongre-merkezi] --- M[muhendislik-fakultesi] --- C[kelebek-cafe, kafe-bahcesi, yabanci-diller, kirtasiye, gol-parki]
    C --- A[mimarlik-fakultesi, mimarlik-m, -k, -u, ogrenci-yemekhanesi] --- I[isletme-fakultesi]
    A --- Z[yol-kenari, yol-calilari, dubalar-*] --- BB[beyaz-bina, beyaz-hol]
    R[rektorluk] --- X[hunkar-cesmesi-camii]
    N[nanoteknoloji] --- G[ana-kapi] --- GA[kapi-adasi, kapi-arkasi] --- GW[sokak-duvari-1 to 6, guney-1, guney-2]
    DK[dere-kuzey] --> DO[dere-kongre] --> DB[dere-koprusu] --> DM[dere-orta] --> DR[dere-ray]
  end
  north -- altgecit --> south
  G -- gtu-fatih-istasyonu --> south
  subgraph south[south of the railway]
    B[bilgisayar-muhendisligi, bilgisayar-meydani] --- E[elektronik-insaat] --- H[havacilik-fakultesi, havacilik-atolye]
    DE[merkezi-derslikler] --- L[kutuphane] --- KM[kimya-muhendisligi, molekuler-biyoloji]
    DG[dere-guney]
    T[temel-bilimler] --- Y[harita-endustri, biyomuhendislik] --- Q[kyk-yurdu]
  end
```

| Certainty of the look | Landmarks |
| --- | --- |
| film of the owner of the game, December 2026: sizes solved from its pictures | `ana-kapi` `kapi-adasi` `kapi-arkasi` `sokak-duvari-1` `-2` `altgecit` `dere-koprusu` `dere-orta` `kirtasiye` `kafe-bahcesi` `kelebek-cafe` (garden side) `yabanci-diller` (south and east) `mimarlik-fakultesi` (south-east and north-east) `beyaz-bina` (court and east) `beyaz-hol` `yol-kenari` `yol-calilari` `dubalar-*` `bilgisayar-muhendisligi` (front, north side) `bilgisayar-meydani`; seen between trees only: `mimarlik-m` |
| the same wall, continued | `sokak-duvari-3` to `-6` (north of the film), `sokak-duvari-guney-1` `-2` (seen from afar at its beginning) |
| photographs or drawings | `d100-kapisi` `rektorluk` `kutuphane` `kongre-merkezi` (south side) `muhendislik-fakultesi` (north side) `temel-bilimler` `havacilik-*` `kimya-muhendisligi` `molekuler-biyoloji` `kyk-yurdu` `hunkar-cesmesi` (measured) |
| aerial photograph or building site, details added | `nanoteknoloji` `harita-endustri` `biyomuhendislik` |
| drawn campus map only | `elektronik-insaat` `isletme-fakultesi` `merkezi-derslikler` `ogrenci-yemekhanesi` `hunkar-cesmesi-camii` `gtu-fatih-istasyonu` `gol-parki` |
| map only, bed as in the film | `dere-kuzey` `dere-kongre` `dere-ray` `dere-guney` |
| nothing found, built like the neighbours | `mimarlik-k` `mimarlik-u`, the court of `mimarlik-fakultesi`, the north sides of `yabanci-diller` and `beyaz-bina` |

`kafe-bahcesi` and `yol-calilari` reach over a slope: their things stand on heights baked from the map (`parts/heights.json`), their `y` is the highest of these. Bake them again when
the ground there changes. `yol-calilari` also carries the `terrain` of the asphalt road: the map has a hollow of five metres there, the film shows level ground at 10.4 to 11.9 m.

`otopark-*` are the solar car parks of 2026, `yon-kutuphane` a direction sign. `gtu-fatih-istasyonu` stands on the level of the rails (`y` in `district.json`): change it when
the railway profile of the map changes. `altgecit` has `y` 0 and absolute heights; its deck follows the rails in `parts/under-bridge.ts` (`bed`).

**The main gate** is four kinds of landmark: the building with its level forecourt (`ana-kapi`), the round island before it (`kapi-adasi`), the walk behind it (`kapi-arkasi`) and the wall
along the street. The last two carry heights above the sea (`y` 0); the wall takes its line from `parts/wall.json`. People pass between the turnstiles because their bodies stop them less
than they show, and through the swing gate, which has no collision; cars pass through the arms of the lift gates, only the boxes at their ends are hard.

`bilgisayar-muhendisligi` can be entered: its door stands in `live`, one comes out on the stone floor before it. `bilgisayar-meydani` lays the only paving that is not of the map: square, path from the road, shelters, bushes; it lies 3 cm over
ground levelled to 6.58 m. Both are written in one frame (front wall at z = -22.6), the square is moved by 36 m.
