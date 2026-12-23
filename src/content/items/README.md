# content/items — everything that fits into the backpack

One folder is one pack. The `inventory` module finds packs by itself: `index.ts` (default export `ItemDef[]`) and `icons.ts` (default export `IconSet`).

```mermaid
flowchart LR
  subgraph packs
    A[street-food] & B[drinks] & C[sweets] & D[kitchen] & E[groceries] & F[tools] & G[gifts]
    J[junk]
  end
  A & B & C & E -->|leaves| J
  D -->|"cooksInto, oven or stove"| D
  packs --> I[inventory module] --> S[shops] & P[backpack] & K[kitchens]
```

Rules for a new item

- `effect` is **added** to the player: `health` 0..100, `hunger` −1..0 (food lowers it), `stamina` 0..1.
- `price` is what a normal shop asks in lira; level in [`economy/prices.ts`](../../modules/gameplay/economy/prices.ts). A shop may ask more.
- `prop` is an id of [`kit/props`](../../kit/props/README.md) for the hand, `leaves` an item of `junk`, `about` one short line with some wit.
- Food you can eat has no `cooksInto`; ingredients have no `effect` and must end in a dish (tested in the inventory module).
- Icon: 32 × 32 grid, 3 to 8 layers `[paint, path, lineWidth?]` from the shared palette, light from the upper left, nothing outside 2.5..29.5.
  The white rim is added by the renderer. Shorthands: `O cx,cy,rx[,ry]` and `R x,y,w,h[,r]`.
