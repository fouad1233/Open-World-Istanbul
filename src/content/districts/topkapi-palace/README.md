# topkapi-palace — Topkapı Palace and Gülhane

The palace hill: three walled courts behind each other, the terrace over the Golden Horn, Hagia Irene, the museums and the park below. The palace is
laid out on the plan of the map, one landmark per building group, so that far groups drop to a lower level of detail.

```mermaid
flowchart TB
  J[district.json<br/>style, life, terrain, places, props, people, beads] --> G[game]
  subgraph hill[from the gate to the sea]
    I[bab-i-humayun] --> C1[first court<br/>aya-irini] --> S[babus-selam]
    S --> C2[second court<br/>adalet-kulesi, saray-mutfaklari, harem] --> F[babus-saade]
    F --> C3[third court<br/>arz-odasi, ucuncu-ahmet-kutuphanesi, kutsal-emanetler, fatih-kosku]
    C3 --> C4[fourth court<br/>bagdat-kosku, mecidiye-kosku]
  end
  subgraph low[below the wall]
    M[arkeoloji-muzesi, cinili-kosk] --- P[Gülhane<br/>alay-kosku, gotlar-sutunu] --- A[ahirkapi-feneri]
  end
  hill --> G
  low --> G
```

| File | Content |
| --- | --- |
| `district.json` | all data; `terrain` patches level the courts, because the height model of the city smooths the terraces away |
| [`landmarks/`](landmarks/README.md) | 17 landmarks |
| `landmarks/parts/` | ranges with lead roofs, porches |
| `landmarks.test.ts` | triangles, size and soundness at all three levels |

**Sources.** Plans, axes and positions: OpenStreetMap footprints. Heights: Hagia Irene 34 m and dome 15.5 m, Tower of Justice 42 m, Column of the Goths 18.5 m, lighthouse
26 m to the lantern (encyclopaedic figures from memory). The other heights are estimates. Wikimedia Commons was rate-limited while this was built: **nothing was compared with a photograph**.

**Known gaps.** The inside of the buildings is closed. The harem shows its three large courts only. The dormitory of the halberdiers, the stables, the barracks
in Gülhane and the Museum of the Ancient Orient keep their map shape. City and sea walls come from the map (`streets`), without gates of their own.

**Debugging.** `landmark lint topkapi-palace`, `landmark plan topkapi-palace/<landmark>`. A porch under the ground or in the air: compare `y` of the landmark with its `terrain` patch, both must be equal.
