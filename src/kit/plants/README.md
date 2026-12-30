# kit/plants — trees and garden green of Istanbul

Drawn with `ModelBuilder` from two things only: tapered wood (`limb`) and twigs (`spray`): a folded kite of two triangles, cut to the outline of one of the
eight twigs in a leaf picture ([`tools/textures/leaves.py`](../../../tools/textures/leaves.py)). No balls, no single leaves, no empty corners.

```mermaid
flowchart LR
  G[growth.ts<br/>limb, spray, arc] --> C[crown.ts<br/>clouds of leaves on boughs] --> B[broadleaf.ts<br/>plane, linden, judas, olive, street trees, shrubs]
  G --> H[boughs.ts<br/>groups of twigs become one spray] --> C
  C --> K[conifers.ts<br/>stone pine, pine]
  G & H --> K2[conifers.ts<br/>cypress, palm]
  G & C --> D[garden.ts<br/>tulip bed, pots, ivy, wisteria]
  B & K & K2 & D --> T["catalogue.ts<br/>PLANTS, SHAPES"] --> V[module vegetation]
  D & B --> P[content packs: b.at(x, 0, z, plane)]
```

```ts
import { ivy, plane, potPlant, tulipBed, wisteria } from '@kit/plants/index.ts';
b.at(12, 0, 4, () => plane(b, { variant: 0 }));            // 0 = the old giant, 25 m
b.at({ x: 3, ry: Math.PI / 2 }, () => ivy(b, { w: 5, h: 6 }));   // wall face at z = 0, looks to -Z
wisteria(b, { w: 3, h: 2.6 });                              // `frame: false` when the gate exists already
potPlant(b, 'laurel');                                      // geranium, laurel, olive, basil, oil-tin
```

| Plant | Variants (height, crown radius in m) |
| --- | --- |
| `plane` çınar | 25/10 old giant, 18/6 street, 20/8 leaning |
| `cypress` servi | 15, 11, 18; about 1.4 wide |
| `stonePine` fıstık çamı, `pine` | 14, 11, 17 and 15, 12, 19 |
| `judas` erguvan | 6.6, 5.2, 8; in flower |
| `avenuePlane` | 19/4.8, 16.5/4.3: cut back long ago, white arms from the foot, narrow crown |
| `cedar` sedir | 16/5.2, 11/3.9, flat storeys |
| `old-pine` old kızılçam | 17/4.7, 15.5/5 forked, 19/4.4, thick grey trunk |
| `linden`, `olive`, `palm` | three each |
| `streetTree` | 10 round, 13 upright, 9 wide and light, 5.2 clipped ball |
| `shrub` | laurel 1.7, oleander 2.3, low green 0.85 |

- **Levels.** LOD 0 up to 2500 triangles, LOD 1 up to 400, LOD 2 up to 20. LOD 1 is made from LOD 0: `boughs.ts` puts about seven neighbouring twigs together and sets one
  large spray in their place, with their average light and colour and more twigs of the leaf picture (`twigs`), so the leaves stay small. Trunk, boughs and fronds
  stand in the same places in both. So a tree keeps its outline, its holes and its brightness; `plants.test.ts` compares the outlines, `vegetation/dev` the pictures.
  Never give LOD 1 dice of its own. `grow` in a `CrownSpec` is the one number to turn when it covers too much or too little.
- **Light.** The normals of a spray follow the outside of the crown, `ao` darkens what lies inside and below. This makes the volume; do not flatten it.
- A model with one of these trees spends its own triangle budget. Trees that only decorate the map belong into the map data or the ground classes: the `vegetation` module draws them for almost nothing.
- Add a plant: a function in one of the files, a line in `PLANTS` with the measured size. The list may hold 64 shapes (`instance.ts` of the vegetation module), 36 are taken. The map stores numbers of `SHAPES` nowhere, so the order is free.

**Look:** `npm run -s shot -- model dev/samples/plants.ts --export planes --views eye-front` (or `streets`, `small`, `conifers`, `palms`, `garden`).
