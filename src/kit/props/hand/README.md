# kit/props/hand

What people hold: food and drink, bags, umbrellas, phones, tools, instruments, weapons, and the litter that is left. Every `prop` of `content/items` has its thing here.

```mermaid
flowchart LR
  market[props/market<br/>food, dishes, produce] --> eat[eat.ts]
  held[held.ts<br/>one box for the horizon] --> eat & carry[carry.ts] & tools[tools.ts] & weapons[weapons.ts]
  eat & carry & tools & weapons --> index[index.ts<br/>hand: PropSet] --> user["characters.hold(id)"] & litter[litter: thrown things] & combat[WeaponDef.prop]
```

## The fist

- The **origin is the middle of the closed fist**. +Y is the side of the thumb, −Z points away from the body along the forearm. With the forearm level a glass stands upright and a barrel points forward.
- What hangs (bags, bucket, suitcase) lies below the origin; what lies on the palm (plates, books, presents) lies before it at z = −0.05 to −0.12; what is carried with both hands is held at its right edge.
- Long sticks (broom, mop, shovel) run along y with 1 m below the fist; the fishing rod rises forward, its line hangs straight down.
- No `instances`: thrown and dropped things copy the meshes.
- Anchors: `muzzle` (guns), `flame` (molotov, burning torch), `beam` (flashlight). Nodes: `slide`, `pump`, `rocket`, `pin`.
- Telephone, radio and book show their face to the holder (+Z). Weapons are of no real make.

## Functions

### `hand/eat.ts`: food, drink, litter

```ts
paperCup(b, { h: 0.095 })              // Paper cup, printed band; foam = drink on top
bottle(b, { label: '#2f7a4a' })        // Plastic or glass bottle with label and cap, foot at y = 0
can(b)                                 // Drinks can
ayranCup(b)                            // Sealed ayran cup with foil lid
paperCone(b, (r) => rice(b, r, 0.02))  // Paper cone; fill draws at its mouth with the given radius
wrap(b)                                // Bread roll wrap: flat bread rolled round its filling, lower half in paper
iceCream(b, …)                         // Scoops of ice cream in a cone, 19 cm; point at y = -0.09
bun(b)                                 // Round soft bun: açma (ring) or poğaça (round with seeds)
kumpir(b)                              // Loaded baked potato in foil with toppings
burger(b)                              // Sesame bun burger, wet kind of Taksim if wet
gozleme(b)                             // Thin filled pastry folded to a rectangle with brown spots
macun(b)                               // Macun on a stick: twisted colours
halkaTatli(b)                          // Fried ring in syrup
lokum(b)                               // Cube of Turkish delight dusted with sugar
```

### `hand/carry.ts`: bags, presents, music, toys

```ts
shoppingBag(b, { w: 0.3 })         // Bag that hangs from the fist by two loops: paper or thin plastic
umbrella(b, { color: '#23262c' })  // Umbrella over the head: the fist holds the handle, the roof is 0.75 m above it
closedUmbrella(b)                  // Folded umbrella hanging down along the leg
suitcase(b)                        // Suitcase on wheels with its pull-out handle in the fist; it stands on the ground 0.95 m below
bouquet(b, { kind: 'rose' })       // Bunch of flowers in paper; the fist holds the stems
balloon(b)                         // Balloon on its string; fly metres above the fist
handFlag(b, { color: '#e30a17' })  // Flag of Türkiye or of any colour on a stick, 0.45 m wide, waving to +x
prayerBeads(b)                     // String of 33 beads with tassel, over the fingers
saz(b)                             // Long-necked lute (bağlama), neck in the left hand at the origin; body to -x and below, strings to the front
darbuka(b)                         // Goblet drum under the arm, skin to the front
football(b)                        // Football, 22 cm: black patches on white
```

### `hand/tools.ts`: work tools, phones, cameras

```ts
phone(b, { color: '#2a2d33' })  // Telephone, upright, screen to the holder (+Z), lenses to the front
camera(b)                       // Reflex camera, lens to -Z, right-hand grip at the origin
fishingRod(b, { len: 3.2 })     // Fishing rod, tip up and forward, line down to the water
broom(b, { twig: false })       // Broom; the fist holds the stick 1 m above the ground
```

### `hand/weapons.ts`: weapons

```ts
pistol(b)                   // Service pistol
smg(b)                      // Compact machine pistol with a straight magazine and a wire stock
shotgun(b)                  // Pump-action shotgun with walnut furniture
rifle(b, { scope: false })  // Self-loading rifle with a curved magazine; scope adds a telescope and a longer barrel
launcher(b)                 // Shoulder tube with a rocket in it
```

`held(about, mass, outline, draw)` makes a `PropDef` out of a drawing function; `outline` is the box that stands for it on the horizon.

## Debugging

`npm run -s shot -- model dev/samples/props-market.ts --export eat` (or `carry`, `tools`, `weapons`). The things hang at the height of the hand.
