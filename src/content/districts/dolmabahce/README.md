# districts/dolmabahce — swans, guards of honour, match days

Vişnezade: the last palace of the sultans on the water, the mosque and the clock tower beside it, Beşiktaş's ground in the valley, the terraced houses of Akaretler up the hill.

```mermaid
flowchart LR
  T[Süleyman Seba Street<br/>akaretler, akaretler-alt] --> S[Dolmabahçe Street<br/>plane trees, saray-duvari]
  V[valley<br/>dolmabahce-tuneli, dolmabahce-stadi] --> S
  S --> K[dolmabahce-saat-kulesi<br/>tea garden, car park] --> M[dolmabahce-camii]
  K --> H[hazine-kapisi<br/>hazine-i-hassa, mefrusat-dairesi] --> B[has-bahce<br/>swan pool]
  S --> G[saltanat-kapi]
  B --> P[selamlik - muayede - harem - harem-kanadi - veliaht-dairesi] --> Q[rihtim-bati, rihtim-dogu<br/>water gates]
```

| File | Content |
| --- | --- |
| `district.json` | style, life, landmarks, places, props, people, vehicles, beads, seven corrected map buildings |
| `landmarks/` | one file per landmark, see its [README](landmarks/README.md) |
| `landmarks.test.ts` | every landmark at three levels of detail against budgets, `height` and `radius` |

**Measurements.** Plans of palace, gates, stadium, mosque and row houses: OpenStreetMap outlines. Heights: palace 285 m long, hall with a 36 m dome inside, clock tower 27 m (1895), mosque minarets about 40 m,
stadium for some 42 000 (2016): general encyclopaedic knowledge; storey heights are estimates. The photo service was rate-limited while this was built, so nothing was compared with photographs side by side.

**Known gaps.** The round bay in the sea front of the Ceremonial Hall is a straight portico. The Beşiktaş supporters wear the red and black of the shared `fan` character. The selamlık has 127 K triangles at LOD 0 (budget 120 K, entered in the test). The old open stand, the Swissotel, the
Glass Pavilion and the workshops behind the harem are map buildings with corrected heights and colours. The clocks stand still. The tunnel portal is only the southern mouth.

**Debugging.** The palace has its own frame: origin 41.03911, 29.00055, −Z = 159 degrees (sea), +X towards the clock tower; sea wall at z = −58.6. A wing that leaves a gap: compare `landmark plan dolmabahce/<id>` of both neighbours.
