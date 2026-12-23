# tools/human/garments

Everything a person wears, modelled in code on the reference dummy of each sex (average, 25 years) in the bind pose.
A function `name(sex) -> Piece` makes one part. Cloth is cut from the smooth body shell, eased, simulated and hemmed; it is not sculpted by hand.

```mermaid
flowchart LR
  B[base.py<br/>Dummy: body, joints, distance field, shell] --> T[tops.py]
  B --> O[bottoms.py]
  T --> L[layers.py<br/>vests, apron, belt, tie, tucked shirt]
  B --> H[head.py<br/>hairline, rays from the skull]
  H --> HR[hair.py<br/>cuts, beards, headscarf]
  H --> HT[hats.py]
  B --> X[extras.py<br/>shoes, glasses, backpack]
```

| File | Parts |
| --- | --- |
| `tops.py` | tshirt, jersey, shirt, sweater, hoodie, jacket, suit, coat, dress, robe |
| `bottoms.py` | jeans, trousers, shorts, shalwar, skirt, long_skirt |
| `layers.py` | dickey (shirt front with tie), undershirt, knit_vest, safety_vest, apron, belt, tucked_shirt |
| `hair.py` | short, crop, curly, bald_ring, ponytail, bun, long, bob, beard, moustache, headscarf |
| `hats.py` | cap, beanie, flat_cap, fez, helmet, police_cap, captain, chef, sun_hat, hard_hat |
| `extras.py` | sneakers, dress_shoes, glasses, backpack |

Zones mark triangles that disappear when something covers them: shirt 1 under a vest, 2 behind an apron; bottoms 1 under an untucked top; hair 1 under a hat; glasses 4 = lenses, only for sunglasses.
