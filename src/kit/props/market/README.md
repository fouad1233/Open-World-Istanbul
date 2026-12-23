# kit/props/market

Everything that sells and feeds: street carts, market stalls, crates of fruit, plates of Turkish food, tea and coffee, cafe tables, awnings, umbrellas, bazaar goods, shop equipment.

```mermaid
flowchart LR
  shapes[shapes.ts<br/>skin, ball, lump, flakes] --> food[food.ts] & tableware[tableware.ts] & produce[produce.ts]
  food & tableware --> dishes[dishes.ts<br/>plates]
  food & produce --> carts[carts.ts] & stalls[stalls.ts] & shop[shop.ts]
  tableware & sunshades[sunshades.ts] --> cafe[cafe.ts]
  dishes & carts & stalls & shop & cafe & goods[goods.ts] --> index[index.ts<br/>market: PropSet] --> user[districts, shopfronts, seating]
  food & dishes --> hand[props/hand]
```

- **By id**: `drawProp(b, 'simit-cart', { x, z, ry })`, or in `district.json`. All ids with a description: `npm run -s atlas -- kit props`.
- **By function**: sizes, colours and texts are options; the ids are the same functions with good defaults.
- The customer stands at −Z, the seller at +Z (`spots`: `counter`, `seller`). An awning hangs on a wall that stands at z = 0.
- Things on tables stand on y = 0 like everything else: put them at the height of the table (`TABLES[kind][2]`).
- Moving parts: nodes `doner.spin` (about y) and `kokorec.spin` (about x); whoever owns the scene turns them. Smoke and steam: anchor `steam`.
- Night: carts, stalls and counters carry one real light each and `lamp` bulbs.

## How food gets its look

`GLAZE`, `SATIN` and `DRY` are three grades of gloss. A dish is a few smooth bodies (`lump`, `skin`, `ball` with true round normals) and hundreds of tiny leaves in one mesh (`flakes`): sesame, herbs, chopped tomato, slices of döner. Two triangles each, a different shade each time.
Fruit in a crate are open balls on a coloured mound; what nobody sees is not drawn. In stalls goods below 4.5 cm become flakes on the mound.

| | LOD 0 | LOD 1 | LOD 2 |
| --- | --- | --- | --- |
| plate, crate | 200–3 000 | a tenth, no crumbs | one box |
| cart, stall | 4 000–13 000 | below 3 000, goods as mounds | 12–60 |
| chair, table | 100–1 000 | 60–300 | one box |

## Functions

### `market/tableware.ts`: china, glass, pots

```ts
plate(b, 0.13, { line: '#1f5fa8' })       // Round plate; line = colour of the painted ring
platter(b, 0.36, 0.25)                    // Oval plate, w metres long: kebab, fish
bowl(b, 0.08, 0.05, { fill: '#e39a22' })  // Bowl with something in it
teaGlass(b, { level: 1 })                 // Tulip-shaped tea glass, 9 cm
teaSet(b)                                 // Tea on its saucer with spoon and two lumps of sugar
coffeeSet(b, { color: '#1f5fa8' })        // Turkish coffee: small painted cup with foam, saucer, a cube of lokum
coffeeCup(b, { color: '#1f5fa8' })        // Coffee cup alone, 5.5 cm high
ayranMug(b)                               // Ayran in a hammered copper mug with foam
tumbler(b, { r: 0.032 })                  // Straight glass filled with a drink, h metres high
hangingTeaTray(b, { glasses: 6 })         // Round tray of tea-house waiters, hung from three wires, with six teas
teaSetLight(b)                            // Glass of tea on a saucer in few triangles, for trays and tables with many of them
tray(b)                                   // Round metal tray
doubleTeapot(b)                           // Double teapot: water below, brew above, wooden handles
samovar(b, { mat: 'brass' })              // Brass samovar with tap and teapot on top, 0.62 m
sugarBowl(b)                              // Bowl of sugar cubes
cutlery(b)                                // Cutlery and a folded napkin beside a plate
waterPipe(b, { color: '#1c4fa0' })        // Water pipe with a coloured glass bowl, 0.75 m; the hose is laid round its foot
backgammon(b)                             // Backgammon board, open, with its stones in play
tableVase(b)                              // Vase with a few flowers for a table
```

### `market/food.ts`: food without its plate

```ts
simitRing(b, { r: 0.058 })       // Sesame ring, 15 cm: two twisted strands
loaf(b, { w: 0.3 })              // Whole loaf or half a loaf cut open (open), 0.3 m along x; the filling is drawn by sandwich
sandwich(b, 'fish')              // Bread split along its length with a filling that looks out: fish, kofte, döner, kokorec
tomatoSlice(b, 0, 0.02, 0)       // Slice of tomato lying at (x, y, z); tilt leans it towards the front
cucumberSlices(b, 5)             // Slices of cucumber fanned out along x
grilledSides(b)                  // Grilled tomato half and long green pepper, side by side
pepper(b)                        // Long green pepper, len metres along z
rice(b)                          // Rice as a dome or as a heap: white grains with a butter shine; orzo browns some of them
adana(b)                         // Minced kebab from the wide skewer, along x, with the marks of the fingers
shish(b)                         // Cubes of grilled meat in a row, as they come from a skewer; with stick still on it
kofte(b)                         // Grilled meat ball, long
donerMeat(b)                     // Thin slices of döner in a heap, about 2 r wide
herbs(b, 20, 0.05, 0.02)         // Parsley, chopped, on a round spot at height y
onionSalad(b)                    // Raw onion with sumac and parsley
lemonWedge(b, { fold: false })   // Wedge of lemon
flatBread(b, 0.2, 0.14)          // Soft flat bread, folded once or lying flat, with brown blisters
lahmacun(b)                      // Lahmacun, 24 cm: thin dough, red mince, herbs
pide(b, 'mince')                 // Boat-shaped pide with cheese, egg or mince, cut in slices; along x
baklava(b, 6, { kind: 'roll' })  // Baklava: n diamonds with syrup and pistachio in rows; about 4 cm each
kunefe(b)                        // Künefe: round, orange-brown threads in syrup, pistachio in the middle
friedEgg(b, { fried: false })    // Fried egg
fish(b, { fried: false })        // Whole fish on its side along x, head to the left of the reader; 0.22 m
mussel(b, { open: true })        // Mussel stuffed with rice: two black shells, one ajar
corn(b, { roast: false })        // Corn cob, w metres along x: rows of kernels; roast = charred
chestnut(b)                      // Roasted chestnut, split
breakfast(b)                     // White cheese in slabs, olives, tomato, cucumber: what is on every breakfast plate
borek(b)                         // Slice or whole slab of layered pastry, gold on top
donerCone(b)                     // Döner on its vertical spit, foot at y = 0; draws the moving meat round +Y
```

### `market/dishes.ts`: dishes

```ts
kebabPlate(b, { meat: 'adana' })  // Oval plate with a grilled dish on flat bread, rice, tomato, pepper and onions: the kebab plate of every restaurant
pan(b, (r) => friedEgg(b))        // Copper frying pan with two handles; fill draws the food inside the given radius
pudding(b)                        // Rice pudding with a burnt skin in a clay bowl
sprig(b)                          // Bunch of parsley
leaves(b)                         // Rocket or lettuce, a loose bed
```

### `market/produce.ts`: crates, sacks, fruit, fish

```ts
crate(b, { w: 0.5 })                         // Box for goods
heap(b, 'tomatoes', 1.2, 0.6, 0.15)          // Heap of one kind of goods over a w x d field with its foot at y = 0; h = height in the middle
shade('#c8142c', 0.8)                        // Colour times a factor
fullCrate(b, 'lemons', { kind: 'plastic' })  // Crate full of one kind of goods, with a price card
sack(b, 'turmeric')                          // Open sack with a rolled rim, full of spice, nuts or pulses
watermelon(b, { x: 0 })                      // Striped watermelon; y is its middle
bananaHand(b)                                // Five bananas on one stem
banana(b)                                    // One banana along z, bowed upwards
fishTray(b, { r: 0.42 })                     // Fan of fish on a round red tray with ice and leaves, as the fishmongers of the Bosphorus lay them
melonPile(b)                                 // Pyramid of watermelons with one cut half in front
melonHalf(b)                                 // Half a watermelon, cut side up
```

### `market/carts.ts`: street sellers

```ts
cart(b, { w: 1.1 })                 // Painted street cart: panelled body, wheels, push bar, roof with scalloped edge and sign
canopy(b, 1.4, 0.9)                 // Low hipped tin roof with a painted board round it and scallops below
simitCart(b)                        // Red simit cart of Istanbul: glass box with simits on shelves and in towers on sticks
chestnutCart(b, { sells: 'both' })  // Chestnuts on a hot plate and corn on the grill, coals glowing below
roughCorn(b, 0.22)                  // Corn cob for grills and heaps: rows of kernels painted by facets, a twentieth of the triangles of corn
musselStand(b, { r: 0.42 })         // Mussel seller: round tray full of stuffed mussels and lemons on folding legs
pickleJar(b, { r: 0.12 })           // Jar of pickles, 0.4 m: vegetables in bright brine behind glass
pickleStand(b)                      // Pickle juice stand: jars in two rows, tub of red juice and glasses
iceCreamStand(b)                    // Maraş ice cream: hammered copper front, deep tubs, cones, bells on a bar and the long paddle
juicePress(b)                       // Lever press for oranges and pomegranates, 0.6 m
juiceStand(b)                       // Juice stand with pyramids of oranges and pomegranates, two presses and filled cups
fishSandwichStall(b)                // Fish sandwich stall: fish on the grill, loaves cut open, onions, lettuce, lemon juice; smoke at anchor steam
riceCart(b)                         // Glass cart with a hill of chickpea rice and roast chicken
roastChicken(b)                     // Whole roast chicken, golden, 0.24 m
kokorecStand(b)                     // Kokoreç grill: long spits turning in front of coals behind glass
donerSpit(b, { h: 0.62 })           // Döner on its spit in front of glowing burners, with the drip pan
cottonCandyPole(b)                  // Pole with bags of cotton candy, carried through parks and along the shore
macunStand(b)                       // Tray of coloured macun paste on a tripod, with a bundle of sticks
salepUrn(b)                         // Large copper jug of hot salep with cups, for winter evenings on the ferry pier
balloonBunch(b)                     // Bunch of balloons at the hand of a seller: strings meet at (0, 1.1, 0)
musselPlate(b)                      // Three mussels and lemon on a sheet of paper
cornPot(b)                          // Corn boiled in a cauldron, for carts of the shore
```

### `market/stalls.ts`: stalls

```ts
stall(b, { w: 3, cloth: '#3f78b8' }, (w, d) => heap(b, 'olives', w, d, 0.1))  // Table of the weekly market under a sagging cloth on poles; goods draws on the table: x along it, z = 0 its front edge, y
marketCloth(b, 4, 2.4, '#d8762c')                                         // Cloth of the market on four poles, 2.3 m high in front: sags between them, ropes to the ground
produceStall(b, ['tomatoes', 'lemons', 'parsley', 'onions'], { w: 2 })    // Table with rows of heaps, parted by boards
oliveStall(b)                                                             // Olives in white tubs, front rows black, back rows green, with ladles and a tin of oil
cheeseStall(b)                                                            // Cheese: white blocks in tins, yellow wheels, braids and a goatskin
spiceStall(b, { w: 2.4 })                                                 // Spices and teas as steep cones in copper bowls, sacks in front
nutStall(b, { w: 2.7 })                                                   // Nuts and dried fruit in open sacks and bins
fishStall(b, { w: 2.7 })                                                  // Fishmonger: tiers of red round trays with fish in fans, ice, bright bulbs
flowerBucket(b, { color: '#d81f3c' })                                     // Zinc bucket full of flowers of one kind; about 0.75 m high
blossom(b, 'tulip', '#e8541c')                                            // Head of a flower, foot at y = 0, 5 to 7 cm
flowerStall(b, { w: 2.2 })                                                // Florist on the pavement: stepped bench with buckets under a parasol-like cloth
bakeryStall(b)                                                            // Bread, simit and pastry on a table with a white cloth
```

### `market/goods.ts`: books, papers, souvenirs, carpets

```ts
bookRow(b, 1.2)                // Row of standing books along x, spines to the front
bookPile(b)                    // Flat pile of books, covers up
bookTable(b, { w: 1.8 })       // Second-hand bookseller's table as in the book market: rows, piles and a crate below
newspaperStand(b, { w: 1.2 })  // Newspapers and magazines on a sloped rack; headlines are bars, no real titles
frontPage(b)                   // Upper half of a folded newspaper, upright, 21 x 27 cm
mosaicLamp(b, { r: 0.1 })      // Turkish mosaic lamp hanging from (0, 0, 0): ball of coloured glass with brass; glows at night
lampStand(b, { w: 1.6 })       // Frame full of mosaic lamps at different heights, 1.6 m wide: the colours of the bazaar at night
tableLamp(b)                   // Mosaic table lamp with a brass foot
evilEye(b)                     // Blue glass eye, round, facing the front; r metres
evilEyeBoard(b)                // Board with evil eye beads of every size on strings
magnetBoard(b)                 // Rack with fridge magnets: little houses, tulips, ferries and domes in bright colours
magnet(b, …)                   // One souvenir magnet, 6 cm
souvenirStand(b)               // Souvenir table: plates, eyes, small lamps, tea glasses, scarves at the sides
iznikPlate(b)                  // Painted plate standing upright, picture to the front; foot at y = 0
scarf(b)                       // Scarf hanging over a rail at y = 0, down to -h, with fringes
scarfRack(b)                   // Rail full of scarves, 1.5 m wide
clothesRail(b, { w: 1.5 })     // Rail of clothes on hangers: shirts, coats and dresses side by side
rug(b)                         // Carpet with borders and medallion, picture upwards, w x d, foot at y = 0
carpetStack(b)                 // Pile of folded carpets, 0.7 m high, the top one laid open
carpetRolls(b)                 // Rolled carpets leaning in a basket-like row
carpetHung(b)                  // Two carpets hanging on a frame, 2.1 m high, picture to the street
copperTable(b)                 // Copper ware on a cloth: jugs, trays, coffee pots
cezve(b)                       // Turkish coffee pot with a long handle to +x, 7 cm high
shoeshineBox(b)                // Brass shoeshine box of the old masters: domed lids, bottles, foot rest, little pictures; with a stool for the shiner
postcardRack(b)                // Revolving rack of postcards, 1.7 m
toyStand(b)                    // Balls, buckets and toys in nets: beach shop and bazaar
```

### `market/cafe.ts`: chairs, tables, groups

```ts
cafeChair(b, { kind: 'bentwood' })   // Cafe chair, seat 0.45 m high, the guest looks to -Z
cafeTable(b, { kind: 'marble' })     // Cafe table in six kinds: marble on an iron foot, wood, folding metal, plastic, standing height, long
teaStool(b, { color: '#6a4226' })    // Low stool of the tea house, seat of woven rush or cloth, 0.38 m
teaTable(b, { kind: 'wood' })        // Low square tea table, 0.45 m high, wood or with a copper tray on a folding stand
barStool(b)                          // Bar stool, 0.76 m
floorCushion(b)                      // Cushions on the ground round a low table, carpet below: corner of a tea garden
cafeSet(b, { chair: 'bentwood' })    // Table with chairs all round, as many as seats, something on it, and an umbrella if wanted
teaHouseSet(b, { kind: 'wood' })     // Low tea-house group: table, four stools, teas, a backgammon board
tableCloth(b, { color: '#c4242c' })  // Checked cloth on a table of w x d, falling over the edge; foot of the cloth's top at y = 0
```

### `market/sunshades.ts`: awnings and umbrellas

```ts
awning(b, { kind: 'straight' })     // Awning on a wall: the wall stands at z = 0 and looks to -Z, the ground is y = 0
sunUmbrella(b, { kind: 'square' })  // Sun umbrella on a foot, open at 2.1 m head height
```

### `market/shop.ts`: counters and shop equipment

```ts
shopCounter(b, { w: 1.8 })                                                // Shop counter with a stone top: wood, tile or steel front; 1 m high, customers at -Z
glassCounter(b, { w: 2 }, (shelf, w, d) => baklavaTray(b, shelf))         // Lit glass counter; fill draws on each shelf (shelf 0 = lowest, width and depth given)
baklavaTray(b)                                                            // Tray of baklava, 40 x 30 cm; kind 0 diamonds, 1 rolls, 2 walnut squares, 3 dark
pastryCounter(b, { w: 1.8 })                                              // Pastry shop counter: baklava below, cakes and lokum above
cake(b)                                                                   // Whole cream cake, 20 cm
lokumPyramid(b)                                                           // Turkish delight piled in a pyramid with sugar
kebabCounter(b)                                                           // Kebab shop counter: skewers, peppers and tomatoes behind glass, the spit beside it
iceCreamFreezer(b, { w: 1.3 })                                            // Chest freezer with a sliding glass lid and colourful ice cream below
drinksFridge(b, { color: '#b8202c' })                                     // Tall lit refrigerator with a glass door and rows of bottles and cans
sodaCrate(b, { color: '#c4242c' })                                        // Bottle crate with 24 soda bottles, 0.42 m
gasBottle(b, { size: 12 })                                                // Gas bottle: 12 kg for homes, 2 kg for camping stoves, 45 kg for restaurants
chalkBoard(b, { lines: ['BUGÜN', 'Mercimek 90', 'Köfte 260', 'Sütlaç 95', 'Çay bizden'] })  // A-frame chalk board with a painted menu
menuStand(b)                                                              // Menu with pictures of dishes on a stand before the door, lit at night
waterBottles(b)                                                           // Large blue water bottles, n of them stacked
boxHeap(b)                                                                // Heap of cardboard boxes, folded and whole, before the shop at closing time
shopScales(b)                                                             // Shop scales with a steel plate and a price display
cashRegister(b)                                                           // Cash register with printer and drawer
charcoalGrill(b, { w: 0.9 })                                              // Charcoal grill on legs with skewers over the glow
bakeryRack(b)                                                             // Baker's window rack on wheels, simit and bread on six trays
candyJars(b)                                                              // Three glass jars of coloured sweets
sauceBottles(b)                                                           // Squeeze bottles of a snack counter: ketchup, mustard, mayonnaise
```

`shapes.ts` holds the drawing helpers (`skin`, `sheet`, `ball`, `lump`, `flakes`, `packed`, `bulb`, `wheel`, `glassCase`, `priceTag`); each has its line of documentation there.

## Debugging

`npm run -s shot -- model dev/samples/props-market.ts --export carts` (or `kebabs`, `pastries`, `homeCooking`, `tableware`, `produce`, `stalls`, `wares`, `cafe`, `sunshades`, `shop`, `bazaar`); without `--export` the whole kit.
A sheet that is invisible from its front is wound the wrong way: in `skin` u runs to the left and v downwards for somebody who looks at it.
