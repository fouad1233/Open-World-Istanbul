# kit/props/street

Furniture of the streets, squares, parks and roofs of Istanbul: about 200 props by id, and the free functions behind them.

```mermaid
flowchart LR
  shapes[shapes.ts<br/>plate, stroke, rod, far] --> groups
  pictograms[pictograms.ts<br/>pictures of signs] --> signs & stops & cabinets
  table[sign-table.ts<br/>road signs as data] --> signs
  subgraph groups[one file per theme]
    lamps & signals & signs & stops
    seats & greens & bins & barriers
    works & cabinets & adverts & flags
    cycles & water & monuments & play
    animals & rooftop
  end
  groups -- "LAMPS, SIGNS, ... (PropSet)" --> index[index.ts<br/>street] --> all[props/index.ts<br/>drawProp by id] --> user[districts, street module]
  groups -- free functions --> user
```

Two ways in:

```ts
drawProp(b, 'lamp-istiklal', { x: 4, z: 2 });              // by id, from data: the ids are the keys of the PropSets
b.at({ x: 4, z: 2 }, () => istiklalLamp(b, { arms: 4 }));  // by function, with every option
```

Rules that hold for all of them: the front looks to −Z, the foot stands on y = 0 (things for a wall have the wall at z = 0 and hang in front of it), LOD2 is a silhouette of at most 160 triangles, a prop with `breaksAt` also has a `mass`, tags `light`, `seat`, `sign`, `wall`, `roof`, `park` ... help to choose by kind.

## One line per function

**lamps.ts**: real light entries, warm or white. `LampOptions`: `h`, `color`, `light`.

```ts
highMast(b, { h: 25, heads: 6 });                 // motorway junctions
roadLamp(b, { arms: 2, reach: 1.8 });             // median of a boulevard
boulevardLamp(b, { pennant: '#b3262e' });         // two heights: road and pavement
istiklalLamp(b, { arms: 2 });                     // cast iron, 0, 2 or 4 arms
sultanahmetLamp(b);                               // two hanging bells
promenadeLamp(b, { globes: 2 });                  // Bosphorus shore
parkLamp(b);  bollardLamp(b);
wallLamp(b, { style: 'lantern' });                // or 'shade'
```

**signals.ts**: every lens is a node (`signal.red`, `signal.yellow`, `signal.green`; the second head in a model is `signal2.*`). With `lit` the picture is fixed and no nodes are made.

```ts
trafficLight(b, { pedestrian: true });  trafficLightArm(b, { reach: 4.5 });
pedestrianSignal(b, { lit: 'green' });  blinker(b);
signalHead(b);  pedestrianHead(b);                // heads alone, for gantries
```

**signs.ts**, **sign-table.ts**, **pictograms.ts**: 33 road signs as data (`sign-stop`, `sign-speed-50` ...).

```ts
roadSign(b, 'no-parking', { plate: 'ÇEKİLİR' });  roadSign(b, 'crossing', { also: 'children' });
roadSignBoard(b, 'stop', 0.3);                    // without a post
directionSign(b, [{ text: 'Taksim', arrow: 'up' }], { kind: 'road' });        // two posts; green motorway, blue road, white local, brown tourist
directionBoard(b, [{ text: 'Ankara', arrow: 'up' }], { kind: 'motorway' });   // the board alone, for bridges and gantries
fingerPost(b, [{ text: 'Ayasofya', side: 'left', picture: 'mosque' }]);
streetName(b, 'Çınaraltı Sokak', { district: 'Beyoğlu', kind: 'street', post: true });
trafficMirror(b);
```

**stops.ts**

```ts
busShelter(b, { name: 'ÇINARALTI', w: 4, display: true });  stopPole(b, { kind: 'tram', name: 'LALELİ', lines: 'T1' });
departureBoard(b, [['28T', 'BEŞİKTAŞ', '3 dk']]);  ticketMachine(b);
taxiRankSign(b, { name: 'ÇINAR TAKSİ' });  transitTotem(b, { letter: 'M', name: 'TAKSİM' });
```

**seats.ts**: the PropDefs carry the sitting spots (seat height 0.45 m).

```ts
ironBench(b, { w: 1.8, color: '#2f6b4a' });  shoreBench(b);  flatBench(b);  stoneBench(b, { mat: 'marble' });
treeBench(b, { r: 1.1 });  plazaBench(b, { w: 2.4 });  seatRow(b, { seats: 4 });
```

**greens.ts**

```ts
plantTub(b, { style: 'round', plants: 'flowers', seed: 3 });    // concrete, round, wood, steel; flowers, hedge, olive, grass
b.at(0, 0.5, 0, () => planting(b, 'flowers', 1, 0.4));          // plants alone, for a tub of your own
flowerBed(b, { w: 4, d: 1.2 });  lawnHoops(b, { w: 6 });  treeGrate(b);  treeStakes(b);
```

**bins.ts**

```ts
litterBin(b);  squareBin(b);  bottleCage(b);  recyclingBin(b, { kind: 'glass' });
wasteContainer(b, { open: 0.6, full: true });  undergroundBins(b, { count: 3 });  heapOfBags(b, 5, 0);
```

**barriers.ts**

```ts
bollard(b, { style: 'iron' });  chainedBollards(b, { count: 5, step: 1.5 });  parkingBlocker(b);
concreteBlock(b, { stripes: true });  plasticBarrier(b);  trafficCone(b);
streetRailing(b, { w: 6, style: 'spear' });  boomBarrier(b, { reach: 3, raised: 1.2 });   // the arm is a node; `raised` fixes it
```

**works.ts**

```ts
roadWorks(b, { w: 4, d: 2.4 });  siteFence(b, { kind: 'mesh' });  worksLamp(b);  rubbleHeap(b, { r: 1.2, mat: 'sand' });
scaffolding(b, { bays: 4, floors: 5, net: true });  cementMixer(b);  palletStack(b, { count: 2, load: 'bricks' });
shippingContainer(b, { name: 'MARMARA' });        // `site: true` = office container with door and window
```

**cabinets.ts**

```ts
kiosk(b, { name: 'MARTI BÜFE' });  publicToilet(b);  cashMachine(b, { wall: true });  parkingMeter(b);
postBox(b);  phoneBox(b, { booth: true });  transformerBox(b);  junctionCabinet(b, { tagged: true });
wallCabinet(b, { y: 1 });                         // meter box on a house wall
```

**adverts.ts**: `POSTERS` holds the invented adverts; no real brand appears.

```ts
billboard(b, { w: 6, h: 3, posts: 2, seed: 4 });  cityLight(b, { seed: 1 });  advertColumn(b);
noticeBoard(b, { title: 'MAHALLE PANOSU' });  sandwichBoard(b, { text: 'TAZE SIKMA PORTAKAL' });
poster(b, POSTERS[0]!, 1.2, 1.8, { glow: true });  // the picture alone, on the plane z = 0
```

**flags.ts**: the crescent and star follow the proportions of the flag law.

```ts
flagPole(b, { h: 8, flag: 1.2 });  turkishFlag(b, 1.2);  plainFlag(b, 1, ['#1f5fa8', '#f2f2f2']);
flagString(b, [-4, 5, 0], [4, 5, 0], { kind: 'turkey' });  bulbString(b, [-4, 4, 0], [4, 4, 0], { light: true });
```

**cycles.ts**, **water.ts**

```ts
sharedScooter(b, { fallen: true });  cityBike(b, { basket: true });  bikeStand(b, { hoops: 5, bikes: 3 });  bikeDock(b, { docks: 8, bikes: 5 });
drinkingFountain(b, { text: 'HAYRAT' });  tapRow(b, { taps: 5 });  standTap(b);  fireHydrant(b);  oldWell(b);  manhole(b, { kind: 'round' });
```

**monuments.ts**, **play.ts**: persons are nobody in particular.

```ts
statue(b, { text: 'ŞAİR', pose: 'book' });  bust(b, { beard: true });  pedestal(b, { h: 1.6, steps: 3 });  b.at(0, 1.6, 0, () => statueFigure(b));
gullSculpture(b, { count: 7 });  sundial(b);  oldCannon(b);
swing(b, { seats: 2 });  slide(b);  seesaw(b);  springRider(b, { animal: 'fish' });  playTower(b);
gymMachine(b, { kind: 'walker' });  chessTable(b, { stools: 2, set: true });  picnicTable(b);
```

**animals.ts**, **rooftop.ts**

```ts
catHouse(b, { floors: 2 });  dogHouse(b, { name: 'KARABAŞ' });  foodBowls(b);  feedingTower(b);
birdHouse(b, { post: true });  birdPalace(b, { y: 5 });  pigeonLoft(b);
airConditioner(b, { wall: true, y: 3 });  satelliteDish(b, { r: 0.45 });  antenna(b);  solarHeater(b, { panels: 2 });
waterTank(b, { kind: 'plastic' });  laundryLine(b, [-2, 3, 0], [2, 3, 0]);  clothesRack(b);
```

## Files

| File | Content |
| --- | --- |
| `<theme>.ts` | functions of the theme and its `PropSet` (id, `about`, spots, `breaksAt`, `mass`, tags) |
| `shapes.ts` | flat outlines, rods, the shared colours, `far()` for the LOD2 box |
| `street.test.ts` | every prop at three detail levels: triangles, loose parts, warnings, lights, spots |

## Look at it

`dev/samples/props-street.ts`: the default export draws all props sorted by height, `square` a small square with everything in use, the other exports one group each.

```bash
npm run -s shot -- model dev/samples/props-street.ts --views front --size 2000x1100
npm run -s shot -- model dev/samples/props-street.ts --export square --night --query "eye=2,1.7,-9&focus=-1,1.6,4&nohuman=1"
npm run -s shot -- model dev/samples/props-street.ts --export seats --views eye-front
```
