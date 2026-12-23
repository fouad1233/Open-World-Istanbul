# content/shops — kinds of shop

One folder per kind, found by folder scan. The map says where a shop is, this says what it is.

```mermaid
flowchart LR
  M["map: shop.bakery, amenity.cafe..."] --> T["index.ts<br/>ShopType"] --> S[module shops<br/>name, door, panel]
  P["pavement: StallPlan"] --> T
  I[content/items] -->|ids| T
```

Fields: `ShopType` in `src/contracts/life.ts`, additions in `src/contracts/ext/shops.ts`.

- `poiTypes` + `share`: several kinds may want the same map type; `share` weighs them (`amenity.restaurant`: eatery 3, kebab 3, lahmacun 2, meatballs 1, fish 1).
- `names`: 25 to 60, invented, as they could hang over a door in Istanbul. A name with a person in it (`Kasap Ekrem`, `Rüstem Usta`) also names the owner. Real chains are refused by the test.
- `opens`, `closes`: clock hours; `closes` smaller than `opens` = after midnight, 0 to 24 = always.
- `stock`: ids from `content/items` or from `goods` (own things of this kind, with drawings in `icons.ts`; any other shop may sell them, too).
- `trade`: absent = shelf; `wear`, `vehicles`, `fuel`, `garage`, `hotel`, `bank` have their own counters.
- `stall`: seller on the pavement; `outdoorSeats` + `table`: a kit prop with seats in front of the door.
- Prices are those of winter 2026, see `economy/prices.ts`.

Not covered on purpose: offices and trades without a counter for the player (furniture, curtains, glaziers, opticians, estate and travel agents, laundries, tattoo...).
