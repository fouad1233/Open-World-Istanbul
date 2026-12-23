# cooking

Rules of the kitchen without any graphics. All time is the clock of the save (seconds played), so an oven goes on while the player is outside.

```mermaid
flowchart LR
  I[item packs<br/>cooksInto] --> D[dishes.ts dishesOf] --> H[home-state.ts<br/>oven, hob, fridge, table, rubbish]
  T[heat.ts<br/>warm up, done, burnt] --> H
  E[tea.ts double teapot] --> H
```

| File | |
| --- | --- |
| `heat.ts` | temperature of the oven, progress and quality of a dish |
| `tea.ts` | water boils, tea brews, gets bitter |
| `dishes.ts` | list of dishes from the item packs |
| `home-state.ts` | state of one kitchen, reading and catching up |
