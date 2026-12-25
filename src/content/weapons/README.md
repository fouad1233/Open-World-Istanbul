# weapons

Everything that can be held against somebody, as data. All names are invented.

```mermaid
flowchart LR
  M[melee.ts] & F[firearms.ts] & T[thrown.ts] -->|folder scan| C[combat module]
  C --> H[hunting shop, cheats, police, gangs]
  P[(kit/props/hand)] -->|prop| C
```

Each file exports `WeaponDef[]` as default. A new weapon is a new entry; nothing else has to be changed.

- Fields: `src/contracts/life.ts` and `src/contracts/ext/combat.ts`. `damage` is per bullet or pellet for a person with 100 health, `spread` is in degrees from the hip.
- `price` 0 = not for sale. Launchers, thrown things and submachine guns are not on the public list of the hunting shop, but Rıza under the counter sells them.
- Balance: `npx vitest run src/modules/gameplay/combat --silent=false` prints shots and seconds to stop a person at 5, 15, 40 and 100 m.
- Props that do not exist are drawn by `combat/flight/shapes.ts` when they fly (`shoe`, `tomato`); `hold` says what the hand shows instead. The rolling pin borrows the bat until the prop library has one.
