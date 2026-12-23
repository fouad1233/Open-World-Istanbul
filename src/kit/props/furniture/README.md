# kit/props/furniture

261 props for every room the player enters: homes, shops, restaurants, offices, police, hospital, school, museum, ferry, garage, gym, mosque, hamam.

```mermaid
flowchart LR
  parts["parts.ts<br/>boxes, legs, fronts, handles,<br/>moving nodes, stand-ins far away"] --> themes
  goods["goods.ts<br/>what stands on a shelf"] --> themes["kitchen, living, shop, cafe ...<br/>drawing functions + PropSet"]
  themes --> index[index.ts<br/>furniture] --> props["props/index.ts<br/>drawProp(b, id, at, seed)"]
  props --> rooms[interiors, districts, ferries, street cafes]
  themes -- "with own size and colour" --> rooms
  index --> cat[dev/samples/props-furniture.ts<br/>furnished rooms, catalogue]
```

```ts
drawProp(b, 'cooker', { x: 1.2, z: -0.3 }, seed);            // by id; the seed chooses colour and content
cooker(b, { color: '#2b2d31' });                             // or the function with your own options
```

## Rules of the kit

- **Place.** Things on the floor are centred, front to -Z: a piece of depth d stands at the wall when its middle is d / 2 away. What hangs on a wall (tag `wall`)
  has its back at z = 0 when `about` says so. What hangs from a ceiling (tag `ceiling`) has y = 0 at the ceiling. `about` tells the height at which wall cupboards and shelves hang.
- **Counters.** The customer is at -Z, the seller at +Z (spot kind `serve`). Worktops are 0.88 m high (`WORKTOP`).
- **Moving parts** are nodes: `door`, `lid`, `drawer`, `rack`, `chair`, `spit`, `lift`, `belt`; what glows is `flame`, `light` or `picture` and can be hidden. A name that is taken gets a number
  (`door2`), in drawing order. To open: `rotation.y` negative when the hinge is at +x (fridge, safe, washing machine), positive at -x; ovens and dishwashers `rotation.x` = -1.5; lids hinged behind `rotation.x` = +1.3; drawers and sliding doors move. A prop with nodes may not stand inside `b.instances`.
- **Far away.** Nodes and small parts exist at LOD 0 only; LOD 1 is a few boxes, LOD 2 one box.
- **Budget.** Below 6000 triangles; lit counters, the greengrocer's stand and large lamp rings up to 12 500, meant once or twice per room (list in `furniture.test.ts`).
- **Metal** is `metal-painted` in a light grey where the surface is large: real `steel` mirrors the sky and looks black in a room.
- `src/modules/gameplay/interiors/furniture` has simple pieces chosen by width for flats; this kit has the detailed and the special ones.

## Look at it

`npm run -s shot -- model dev/samples/props-furniture.ts --export living --night --views eye-front` ; rooms: `kitchen`, `living`, `bath`, `bakery`, `grocery`, `bazaar`, `clothes`, `meyhane`, `office`, `garage`, `mosque`.
The default export draws all props in rows.

## Ids

| File | Ids |
| --- | --- |
| `kitchen.ts`: fitted kitchen | `kitchen-counter` `kitchen-drawers` `kitchen-corner` `kitchen-sink` `cooker` `cooker-black` `extractor-hood` `fridge` `dishwasher` `wall-cabinet` `wall-cabinet-glass` `kitchen-shelf` `kitchen-island` |
| `kitchenware.ts`: things on a worktop, kitchen table and chairs | `microwave` `kettle` `double-teapot` `toaster` `frying-pan` `cooking-pot` `copper-saucepan` `pan-rail` `plate-rack` `knife-block` `spice-rack` `bread-box` `pedal-bin` `kitchen-table` `kitchen-table-bare` `kitchen-chair` `tea-tray` `oil-and-salt` |
| `living.ts`: living room | `sofa-carved` `armchair-carved` `sofa-corner` `wing-chair` `sedir` `pouffe` `doily-table` `nesting-tables` `carpet-medallion` `carpet-runner` `television` `television-wall` `television-stand` `wall-unit` `bookcase` |
| `decor.ts`: lamps, curtains, heating, pictures, plants | `floor-lamp` `table-lamp` `desk-lamp` `pendant-lamp` `globe-lamp` `chandelier` `mosaic-lamp` `curtains` `radiator` `gas-heater` `wood-stove` `evil-eye` `framed-picture` `picture-group` `wall-clock` `pendulum-clock` `house-plant` `sword-plant` `fern` `ornaments` `ornament-shelf` `dial-telephone` `old-radio` `floor-vase` |
| `bedroom.ts`: bedroom, children, hall | `bed-double` `bed-single` `bunk-bed` `baby-cot` `wardrobe` `bedside-table` `dressing-table` `dowry-chest` `toy-box` `floor-toys` `pupil-desk` `shoe-cabinet` `hall-mirror` `coat-stand` `umbrella-stand` `door-mat` |
| `bath.ts`: bathroom, laundry, balcony | `shower-cabin` `bath-tub` `bath-tub-feet` `toilet` `squat-toilet` `wash-basin` `wash-basin-cabinet` `bath-mirror` `urinal` `washing-machine` `towel-radiator` `laundry-basket` `mop-and-bucket` `clothes-horse` `hand-dryer` `balcony-set` `folding-chair` `flower-pots` |
| `shop.ts`: shelves, fridges, till, trolleys | `shelf-grocery` `shelf-grocery-double` `shelf-snacks` `shelf-cleaning` `shelf-wood` `shelf-pharmacy` `drinks-fridge` `drinks-fridge-double` `chilled-wall` `ice-chest` `shop-counter` `shop-counter-plain` `till` `checkout` `shop-scales` `brass-scales` `shopping-baskets` `shopping-trolley` `shopping-trolley-full` `open-sign` `magazine-rack` `counter-sweets` `seller-stool` |
| `foodshop.ts`: bakery, butcher, greengrocer, bazaar, sweets | `bakery-tray` `bakery-rack` `bread-shelf` `pastry-counter` `simit-counter` `butcher-counter` `butcher-rail` `chopping-block` `greengrocer-stand` `spice-stand` `open-sack` `sack-trio` `delight-tower` `sweets-counter` `deli-counter` `nut-stand` `dried-garlands` |
| `stores.ts`: clothes, barber, jeweller, carpets, books, electronics, hardware, weapons | `clothes-rack` `dress-rack` `clothes-table` `clothes-shelf` `shoe-wall` `mannequin-woman` `mannequin-man` `mannequin-child` `fitting-room` `barber-chair` `barber-station` `barber-pole` `jeweller-window` `carpet-pile` `carpet-rolls` `wall-carpet` `book-table` `book-shelf-shop` `television-wall-shop` `phone-cabinet` `appliance-row` `hardware-wall` `paint-shelf` `toy-shelf` `weapon-wall` `weapon-counter` `lamp-cluster` `ceramics-shelf` |
| `cafe.ts`: restaurant, tea house, bar, grill, ovens | `table-laid` `table-laid-two` `table-meze` `tea-table` `tea-table-okey` `tea-table-backgammon` `bistro-table` `cafe-chair` `low-stool` `high-chair` `bar-counter` `back-bar` `bar-stool` `espresso-machine` `tea-stove` `charcoal-grill` `doner-grill` `pide-oven` `steam-table` `menu-board` `water-dispenser` `tray-station` |
| `office.ts`: office, police station, hotel | `computer` `computer-old` `office-desk` `director-desk` `office-chair` `director-chair` `filing-cabinet` `copier` `meeting-table` `white-board` `office-partition` `reception-desk` `key-rack` `luggage-trolley` `police-desk` `cell-bars` `cell-bed` `lockers` `safe` |
| `public.ts`: hospital, school, museum, ferry | `hospital-bed` `drip-stand` `waiting-chairs` `medical-trolley` `wheelchair` `ward-screen` `heart-monitor` `school-desk` `black-board` `globe` `showcase` `table-case` `marble-bust` `rope-barrier` `ferry-bench` `ferry-bench-padded` `ferry-buffet` `life-jacket-chest` `life-ring` |
| `workshop.ts`: garage and gym | `car-lift` `tool-trolley` `tyre` `tyre-stack` `tyre-rack` `mechanic-bench` `oil-drum` `compressor` `engine-hoist` `creeper` `treadmill` `bench-press` `dumbbell-rack` `punching-bag` `exercise-bike` `gym-mats` |
| `worship.ts`: mosque, hamam, church | `mosque-carpet` `minbar` `minbar-wood` `preacher-seat` `book-rest` `lamp-ring` `lamp-ring-large` `mosque-shoe-shelf` `hamam-slab` `hamam-basin` `hamam-bench` `church-pew` `candle-stand` |

## Functions

All options have defaults.

```ts
// kitchen.ts
kitchenCounter(b, { w, color, top })                       // Base unit with doors and a worktop
kitchenDrawers(b, { w, color, top })                       // Base unit with four drawers
kitchenCorner(b, { w, color, top })                        // Corner unit, w x w, open to the front and to the left end of the row
kitchenSink(b, { w, color, top })                          // Sink unit
cooker(b, { color })                                       // Free-standing cooker
extractorHood(b, { w })                                    // Extractor hood with chimney and lamp
fridge(b, { color, seed })                                 // Fridge with freezer below
dishwasher(b, { w, color, top })                           // Dishwasher with node `door` (hinge below) and a basket of plates
wallCabinet(b, { w, color, top, h, glass })                // Wall cupboard with doors, lower edge at y = 0
kitchenShelf(b, { w, seed })                               // Open shelf board on brackets with jars and a row of cups
kitchenIsland(b, { w, color })                             // Small free-standing island on wheels with a wooden top, a cut loaf and a knife
// kitchenware.ts
microwave(b)                                               // Microwave oven 0.48 m, node `door` with hinge at the side, node `light`
kettle(b, { color })                                       // Electric kettle on its base, node `lid`
doubleTeapot(b, { color })                                 // The double teapot of every Turkish kitchen
toaster(b, { color })                                      // Toaster with two slices looking out
pan(b, { kind, r })                                        // Frying pan or pot
panRail(b, { w })                                          // Rail with ladles, whisk, pan and copper pot hanging from hooks
plateRack(b)                                               // Draining rack with washed plates and glasses
knifeBlock(b)                                              // Knife block with six knives
spiceRack(b)                                               // Two-storey spice rack with twelve jars
breadBox(b)                                                // Bread box with a roll-up front
pedalBin(b, { color, h })                                  // Pedal bin with node `lid`
kitchenTable(b, { w, d, cloth, laid })                     // Kitchen table under a chequered oilcloth, breakfast laid when `laid`
plate(b, x, y, z, r, food)                                 // Dinner plate
kitchenChair(b, { color, seat })                           // Light kitchen chair, padded seat on four round legs
teaTraySet(b, { glasses })                                 // Tray with a teapot, filled tea glasses, sugar bowl and a plate of biscuits
oilAndSalt(b)                                              // Oil bottle, vinegar, salt and a tin of sunflower oil together
// living.ts
carvedSofa(b, { w, color, accent })                        // Sofa with carved walnut frame, buttoned back and turned feet, the pride of the guest room
cornerSofa(b, { w, color, accent })                        // Low modern corner sofa
wingChair(b, { color })                                    // High-backed wing chair for reading
sedir(b, { w, color })                                     // Floor sofa of an old house
doilyTable(b, { w, color })                                // Low table with a lace doily, a vase and a bowl of sweets
doily(b, r, x, y, z)                                       // Crocheted lace
nestingTables(b, { color })                                // Three small tables that slide under each other
carpet(b, { w, d, color, border, field })                  // Woven carpet with border, medallion and fringe
television(b, { w, foot })                                 // Flat television on its foot, or on the wall without it
televisionStand(b, { w, color })                           // Low cabinet for the television with a row of drawers and a satellite receiver
wallUnit(b, { w, color, seed })                            // The wall unit every family has
bookcase(b, { w, h, color, seed })                         // Tall open bookcase filled with books
pouffe(b, { color })                                       // Round pouffe of stitched leather
// decor.ts
floorLamp(b, { h, color })                                 // Standing lamp with fabric shade
tableLamp(b, { color, foot })                              // Lamp for a side table or a desk
deskLamp(b, { color })                                     // Bent desk lamp, turned to the work
pendantLamp(b, { drop, color })                            // Pendant lamp
chandelier(b, { arms, r, drop })                           // Chandelier with `arms` candle lamps and glass drops
mosaicLamp(b, { drop, r, color, light })                   // Lamp of coloured glass mosaic, as in the Grand Bazaar
curtains(b, { w, h, color, net })                          // Curtains beside a window of width w
panelRadiator(b, { w })                                    // Panel radiator with valve and pipes
gasHeater(b)                                               // Mobile gas heater on wheels
woodStove(b, { h, color })                                 // Enamelled wood stove with pipe to the wall
evilEye(b, { r })                                          // Blue glass eye against envy, on its cord
framedPicture(b, { w, h, subject, frame })                 // Framed picture
pictureGroup(b)                                            // Several small frames together, as above a sofa
wallClock(b, { pendulum })                                 // Wall clock with pendulum, or a plain round one
housePlant(b, { kind, h, pot })                            // House plant in a pot
ornaments(b)                                               // Little things for a shelf
dialTelephone(b, { color })                                // Old wall telephone or a table telephone with a dial
oldRadio(b)                                                // Old valve radio with glowing dial
floorVase(b)                                               // Vase on the floor with dried branches
ornamentShelf(b)                                           // Shelf board for a corner or a wall with ornaments
globeLamp(b, { r, drop, color })                           // Paper globe lamp for children's rooms and cafes
// bedroom.ts
bed(b, { w, color, frame })                                // Bed with headboard at +Z, turned-back sheet, pillows and a folded blanket at the foot
bunkBed(b, { frame })                                      // Two beds above each other with ladder and rail
babyCot(b, { color })                                      // Baby cot with bars, mattress and a mobile of felt animals
wardrobe(b, { w, color, mirror, seed })                    // Wardrobe with `doors` hinged leaves as nodes `door`, clothes on a rail inside
garment(b, x, y, z, seed, len)                             // Shirt, coat or dress on a hanger that hangs on a rail along x
bedsideTable(b, { color })                                 // Bedside table with drawer, lamp space and an alarm clock
dressingTable(b, { color })                                // Dressing table with three-part mirror, bottles and a stool in front
dowryChest(b)                                              // Dowry chest of a grandmother
toyBox(b)                                                  // Toy box with node `lid`, a bear, blocks and a ball
floorToys(b)                                               // Toys lying on the floor
pupilDesk(b, { color, seed })                              // Writing desk of a pupil
shoeCabinet(b, { color })                                  // Narrow shoe cabinet with tilting doors, key bowl and a shoehorn on top
hallMirror(b, { w, h, frame })                             // Tall hall mirror in a carved frame
coatStand(b, { seed })                                     // Coat stand with a coat, a hat and a bag
umbrellaStand(b)                                           // Stand with three umbrellas
doorMat(b)                                                 // Door mat with stripes
// bath.ts
showerCabin(b, { w })                                      // Shower with tray, glass walls and a sliding front as node `door`
bathTub(b, { feet, foam })                                 // Built-in bath tub with tap and foam
toilet(b)                                                  // Western toilet with cistern
squatToilet(b)                                             // Squat toilet with foot places, water tap and jug
washBasin(b, { cabinet })                                  // Wash basin on a pedestal or on a cabinet, with tap, soap and a cup of toothbrushes
bathMirror(b, { w })                                       // Mirror cupboard over the basin with a lamp
urinal(b)                                                  // Urinal with flush valve
washer(b)                                                  // Front-loading washing machine
towelRadiator(b, { h })                                    // Ladder radiator for towels, back at z = 0
laundryBasket(b)                                           // Wicker laundry basket with node `lid`
mopAndBucket(b)                                            // Bucket with mop and cleaner
clothesHorse(b)                                            // Folding clothes horse with washing
handDryer(b)                                               // Paper towel box, soap pump and hand dryer of a public toilet
balconySet(b, { color })                                   // Balcony table and two folding chairs, tea and sunflower seeds on the table
foldingChair(b, { color, slats })                          // Folding chair with slats
flowerPots(b)                                              // Row of three pots with geraniums and basil for a balcony floor or a sill
// shop.ts
shopShelf(b, { w, h, goods, color, seed, double, wood })   // Shop shelf full of goods with price rails
drinksFridge(b, { doors, color, seed, goods })             // Drinks fridge with glass doors as nodes `door`, light and coloured sign on top
chilledWall(b, { w, seed })                                // Open chilled wall with milk, yoghurt and cheese, lit from above
iceChest(b, { color })                                     // Chest freezer with ice cream
shopCounter(b, { w, color, glass, goods, seed })           // Shop counter with wooden front and glass top part full of small sweets
till(b)                                                    // Electronic till with customer display, receipt and a cash drawer as node `drawer`
checkout(b, { color })                                     // Supermarket checkout
shopScales(b)                                              // Shop scales with steel plate and display
brassScales(b)                                             // Old balance with two brass pans and weights
basketStack(b, { count, color })                           // Stack of wire or plastic shopping baskets
shoppingTrolley(b, { goods, color })                       // Supermarket trolley of steel wire with child seat
openSign(b, { text })                                      // Price board on two feet with chalk lines, or the glowing sign `AÇIK` for the window
magazineRack(b, { w, seed })                               // Magazine and newspaper stand with four tilted rows
counterSweets(b)                                           // Lottery and chewing-gum stand for the counter
sellerStool(b)                                             // Stool or chair for the seller behind the counter
// foodshop.ts
bakeryTray(b, { w, d, goods, tint, seed })                 // Metal tray, w x d, with one sort of baked goods
bakeryRack(b, { seed })                                    // Tall rack on wheels with trays fresh from the oven
breadShelf(b, { w, seed })                                 // Slanted wooden bread shelves for the wall, loaves standing in rows
pastryCounter(b, { w, color, goods, seed })                // Curved glass counter with two rows of trays, lamp inside
butcherCounter(b, { w })                                   // Butcher's chilled counter with cuts of meat, parsley and price flags
butcherRail(b, { w })                                      // Rail with hooks, hanging lamb sides, sausages and garlic
choppingBlock(b)                                           // Chopping block of a butcher with cleaver
greengrocerStand(b, { w, seed })                           // Greengrocer's stepped stand with crates of fruit and vegetables in full colours
spiceStand(b, { w, seed })                                 // Spice bazaar counter
openSack(b, { tint, r, h })                                // Open jute sack, filled to the brim
sackTrio(b)                                                // Three sacks with dried chick peas, bulgur and dried mint
delightTower(b)                                            // Tower of Turkish delight, dried fruit and nuts on brass plates
sweetsCounter(b, { w, color })                             // Sweets counter
deliCounter(b, { w })                                      // Cheese and olives
nutStand(b, { w })                                         // Nut roaster's bins
driedGarlands(b, { w })                                    // Garlands of dried peppers and aubergines on a pole
// stores.ts
clothesRack(b, { w, seed, sort })                          // Clothes rail on wheels, full of shirts and coats
clothesTable(b, { w, seed })                               // Low table with folded pullovers and trousers in stacks
mannequin(b, { kind, top, bottom, skin, dress })           // Shop-window figure in clothes
fittingRoom(b, { color })                                  // Fitting room
barberChair(b, { color })                                  // Barber's chair
barberStation(b, { w, color })                             // Barber's place
barberPole(b)                                              // Barber's pole, lit from inside, for the wall beside the door
jewellerWindow(b, { w })                                   // Jeweller's window
carpetPile(b, { seed })                                    // Pile of folded carpets with one hanging over the edge
carpetRolls(b, { seed })                                   // Standing rolls of carpet in the corner of the shop
wallCarpet(b, { w, h, seed })                              // Carpet that hangs on the wall
bookTable(b, { w, seed })                                  // Table of the bookshop with new books lying and standing
televisionWall(b, { columns, rows })                       // Wall of televisions in an electronics shop, all show the match
phoneCabinet(b, { w })                                     // Glass cabinet with telephones on stands, lit
applianceRow(b)                                            // Washing machine, small fridge and ovens side by side with price cards, for the electronics shop
hardwareWall(b, { w, h, seed })                            // Hardware wall
tool(b, index)                                             // One hand tool that hangs from y = 0
weaponWall(b, { w })                                       // Wall of weapons in the hunting shop
weaponCounter(b, { w })                                    // Glass counter of the hunting shop with cartridges and knives
lampCluster(b, { count, w })                               // Shop ceiling full of mosaic lamps in all colours, as in the Grand Bazaar
ceramicsShelf(b, { seed })                                 // Shelf of İznik plates and vases with a row of plates on the back wall
// cafe.ts
laidTable(b, { w, d, cloth, over, seats })                 // Restaurant table under a white cloth, laid for `seats` people
mezeTable(b, { w })                                        // Meyhane table
teaTable(b, { game, color })                               // Small square table of a tea house with tulip glasses
bistroTable(b, { r, laid })                                // Bistro table of a street cafe
cafeChair(b, { color, weave })                             // Cafe chair with bent back, woven seat
lowStool(b, { color })                                     // Low square stool with a woven seat, as before every tea house
highChair(b)                                               // High chair for small guests, with tray
barCounter(b, { w, color })                                // Bar with brass rail and marble top
backBar(b, { w, seed })                                    // Lit back wall of a bar with rows of bottles before a mirror
barStool(b, { color })                                     // High bar stool with round leather seat
espressoMachine(b, { color })                              // Two-group espresso machine with cups warming on top
teaStove(b, { w })                                         // Tea stove of a tea house
charcoalGrill(b, { w, h })                                 // Charcoal grill under a copper hood
donerGrill(b, { meat })                                    // Döner on its vertical spit before glowing burners
pideOven(b, { w, h, tile })                                // Wood-fired pide oven
steamTable(b, { w })                                       // Glass cabinet of a restaurant with steaming pans of home cooking behind
menuBoard(b, { lines })                                    // Black board on an easel with the dishes of the day in chalk
waterDispenser(b)                                          // Water dispenser with blue bottle
trayStation(b)                                             // Tray stand and cutlery box of a self-service restaurant
// office.ts
computer(b, { screens, old })                              // Screen with keyboard and mouse
officeDesk(b, { w, d, color, wood, seed })                 // Office desk with drawers, computer, papers, telephone and pen pot
officeChair(b, { color, tall })                            // Office chair on five castors
filingCabinet(b, { color })                                // Steel cabinet for files with four drawers
copier(b)                                                  // Large copying machine with paper trays, lit panel, lid as node `lid`
meetingTable(b, { w, d })                                  // Meeting table with eight places, papers and water
whiteBoard(b, { w, h, school })                            // White board with marks on two feet or for the wall
officePartition(b, { w, h })                               // Partition between desks, felt with notes pinned to it
receptionDesk(b, { w, color })                             // Curved reception desk with marble top, lamp strip and bell
keyRack(b, { columns, rows })                              // Board of a hotel with keys on hooks and pigeon-holes with letters
luggageTrolley(b)                                          // Brass luggage trolley of a hotel with two suitcases
policeDesk(b, { w })                                       // Desk of the duty officer
cellBars(b, { w, h })                                      // Bars of a police cell, w wide, with sliding door as node `door`
cellBed(b)                                                 // Narrow bed of a cell
lockers(b, { count, color })                               // Lockers in a row, one door open as node `door`
safe(b)                                                    // Safe with wheel and dial
// public.ts
hospitalBed(b, { raise })                                  // Hospital bed with rails, raised head part, blanket and chart
dripStand(b)                                               // Drip stand with a full bag and pump
waitingChairs(b, { count, color })                         // Row of waiting-room chairs on one beam
medicalTrolley(b)                                          // Trolley with bandages, bottles and steel bowls for a ward
wheelchair(b, { color })                                   // Folding wheelchair
wardScreen(b, { color })                                   // Folding screen of three cloth panels
heartMonitor(b)                                            // Heart monitor on a wheeled post, curves on the node `picture`
schoolDesk(b, { seed })                                    // Two-seat school desk with bench, books and satchel
globe(b)                                                   // Globe on a brass foot
exhibit(b, kind)                                           // What the museum shows, standing on y = 0, about 0.4 m high
showcase(b, { kind })                                      // Free-standing showcase of a museum with a lit exhibit and label
tableCase(b, { w })                                        // Flat table case with coins, books and jewels under glass
plinth(b, { kind, h })                                     // Marble bust or vase on a plinth
ropeBarrier(b, { w })                                      // Two posts with a red rope between them
ferryBench(b, { w, padded })                               // Wooden slatted double bench of a ferry saloon, backs together
ferryBuffet(b, { w })                                      // Tea buffet of a ferry
lifeJacketChest(b)                                         // Chest for life jackets with orange jackets on top
lifeRing(b)                                                // Life ring on its wall holder, back at z = 0
// workshop.ts
carLift(b, { color, raised })                              // Two-post car lift 3.4 m wide
toolTrolley(b, { color })                                  // Red tool trolley with drawers, one open as node `drawer`, tools on top
tyre(b, { r, w, rim, tread })                              // Car tyre lying on the ground, r = outer radius
tyreStack(b, { count })                                    // Stack of tyres
tyreRack(b, { w })                                         // Rack of tyres standing on two floors against the wall
mechanicBench(b, { w, tools })                             // Workbench with vice, drawers and scattered parts, tool board above when `tools`
oilDrum(b, { color, pump })                                // Oil drum with pump, 200 litres
compressor(b)                                              // Air compressor on wheels with hose
engineHoist(b)                                             // Engine on a hoist
creeper(b)                                                 // Oil pan, rag and a creeper board on the floor beside a car
treadmill(b)                                               // Running machine with lit display
benchPress(b, { color })                                   // Bench press with loaded bar as node `bar`
dumbbellRack(b, { w })                                     // Rack with ten pairs of dumbbells
punchingBag(b, { drop, color })                            // Punching bag on a chain
exerciseBike(b)                                            // Exercise bicycle with display
gymMats(b)                                                 // Rolled and spread exercise mats with a ball
// worship.ts
mosqueCarpet(b, { w, d, color, accent })                   // Mosque carpet w x d with prayer places in rows
minbar(b, { h, wood })                                     // Marble or wooden minbar
preacherSeat(b)                                            // Preacher's high seat with steps
bookRest(b)                                                // Folding book rest with an open book
lampRing(b, { r, drop, rings, every })                     // Large iron ring with glass oil lamps, hung low over the carpet
mosqueShoeShelf(b, { w, seed })                            // Shoe shelves at the door of a mosque with shoes of the visitors
hamamSlab(b, { r, h })                                     // Octagonal heated marble slab in the middle of a hamam
hamamBasin(b)                                              // Marble basin of a hamam with two brass taps and a copper bowl, carved back plate
hamamBench(b, { w })                                       // Changing room of a hamam
churchPew(b, { w })                                        // Church pew 2.2 m with carved ends
candleStand(b)                                             // Iron stand with burning candles in sand
// goods.ts
bottle(b, r, h, x, y, z, tint, cap, label)                 // Bottle, `r` wide and `h` high
packet(b, w, h, d, x, y, z, tint, label)                   // Box with a printed front
tin(b, r, h, x, y, z, tint, lid, mat)                      // Tin or jar with a printed band
teddy(b, h, x, y, z, tint)                                 // Sitting teddy bear, `h` high
goodsRow(b, kind, w, h, depth, seed, y, z)                 // Row of goods on a shelf
heap(b, w, d, r, tints, seed, { rise, squash, y, x, z })   // Heap of round fruit or vegetables on a w x d field, `rise` high in the middle
spiceCone(b, r, h, tint, x, y, z)                          // Cone of ground spice or a pyramid of tea leaves
loaf(b, len, x, y, z, ry, tint)                            // Loaf of the kind every bakery sells, `len` long
simit(b, x, y, z, tint)                                    // Ring of bread with sesame
teaGlass(b, x, y, z)                                       // Small curved tea glass on its saucer, filled
```
