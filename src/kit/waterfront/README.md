# kit/waterfront — the edge between city and sea

Quays, piers, marinas, fish boats, lighthouses, harbours. Every function is pure: `(b, options)`, with all three levels of detail, collision, night lights and
named anchors inside.

```mermaid
flowchart LR
  S[shore.ts<br/>line of the edge, places, hall walls] --> Q[quay.ts<br/>wall, steps, bollards] --> P[promenade.ts<br/>railings, anglers]
  S --> PP[pier-parts.ts<br/>deck, turnstiles, ramp, clock] --> O[pier-ottoman.ts] & T[pier-timber.ts] & G[pier-modern.ts] & R[restaurant.ts] & M[marina.ts]
  SE[seating.ts<br/>tables, stools, parasols] --> TG[tea-garden.ts] & R & F[fish-boat.ts]
  TR[trees.ts<br/>plane tree] --> TG & P
  Q --> BW[breakwater.ts] --> L[lighthouse.ts]
  Q --> C[port.ts] & Y[shipyard.ts] & FI[fishing.ts] & B[sea-bath.ts]
  N[navigation.ts<br/>buoys, radar tower]
  CR[cruise.ts]
```

`edge.ts` is no model: `openShore(source)` reads the exact edge of the sea of one map tile (walls, moved nodes) for `terrain` and `streets`; `yieldTo` takes away what a district does itself.

## Frame

- **The sea is at −Z, the land at +Z; the quay edge is z = 0 and its top y = 0.** `sea` = height of the quay above the water (default 1.4 m).
- What floats (`fishSandwichBoat`, `pontoon`, `buoy`, `floatLine`) has the **water at y = 0**: `b.at(0, -1.4, -2.6, (c) => fishSandwichBoat(c))`.
- Things along an edge take a `Shore`: a length (straight, along x) or points `[x, y, z]` with the **sea on the right** of the way.
- Movable parts are nodes and need different names inside one model: `gangway`, `beam`, `radar`, `name` options.

## One line for each

```ts
quayWall(b, points, { style: 'stone', bollards: 12, ladders: 36, tyres: 4, rings: 8 });   // stone, concrete, rubble, piles
quaySteps(b, { style: 'seats', w: 12 });                     // front, side, seats
mooringBollard(b, { kind: 'tee', rope: true });  mooringRing(b);  quayLadder(b, { h: 2.3 });   // mushroom, tee, horn, cleat
promenade(b, points, { width: 7, railing: 'bars', lamps: 16, benches: 8, trees: 15, anglers: 12 });
seaRailing(b, points, { style: 'waves', gaps: [{ from: 10, to: 14 }] });                  // bars, cable, waves, stone, chain
anglerSpot(b, { rods: 2 });  rodHolder(b, { rods: 1 });  coinTelescope(b);

teaGarden(b, { w: 22, d: 14, trees: 2, table: 'tea', name: 'ÇINARALTI' });  teaKiosk(b);  // seats sit.<table>.<n>
planeTree(b, { h: 14, spread: 13, trunk: 0.8, props: true });
tableSet(b, { style: 'cloth', seats: 4, anchor: 'sit.1' });                               // tea, cloth, low, cafe
terraceChair(b, { style: 'rattan' });  lowStool(b, { style: 'kilim' });  teaGlass(b);  parasol(b, { w: 3, round: true });
fishSandwichBoat(b, { hull: '#1d3a5c', roof: '#1f5c4a' });  fishStools(b, { w: 9, d: 4 }); // npc.cook.N, buy.N, sit.<table>.<n>
pileRestaurant(b, { name: 'YAKAMOZ BALIK', floors: 2, terrace: 6 });

ottomanPier(b, BUYUKADA_PIER);  ottomanPier(b, { ...MODA_PIER, name: 'KALAMIŞ', deck: false });   // HAYDARPASA_PIER, BOSTANCI_PIER
timberPier(b, { name: 'KANLICA', color: '#f3f3ee', trim: '#2f6c86', bridge: 5 });
glassPier(b, { name: 'KADIKÖY', roof: 'vault', lines: ['KARAKÖY  14:20'], gates: 3 });    // slab, wave, vault
pierDeck(b, { w: 20, d: 12, style: 'timber', fenders: 'ne' });  turnstiles(b, { count: 4 });  boardingRamp(b, { name: 'gangway.1' });
pierClock(b, { r: 0.4, double: true });  nameBoard(b, 'ÜSKÜDAR', { style: 'enamel' });  waitingBench(b, { w: 3, double: true });  ticketMachine(b);

marina(b, { piers: 3, length: 60, finger: 10, berth: 9 });   // berth.<pier>.<n>, yaw = direction of the bow
pontoon(b, { length: 24 });  mooringPile(b);  powerPost(b);  boatHoist(b);  landingStage(b, { name: 'DENİZ TAKSİ' });
shipyard(b, { name: 'TEKNE YAPIM' });  slipway(b, { length: 14 });  hullOnSlip(b, { planked: 0.5 });
fishingShelter(b, { huts: 5 });  fishingHut(b);  netPile(b);  netRack(b, { w: 5 });  fishCrates(b, { count: 4 });  fishStall(b, { trays: 4 });
seaBath(b, { name: 'DENİZ HAMAMI' });  bathingDeck(b, { w: 16 });  sunLounger(b);

breakwater(b, points, { kind: 'both', light: 'red' });       // light at the end of the line
rockArmour(b, points, { kind: 'tetrapod' });  shoreRocks(b, { count: 34 });  boulder(b, { shape: 2 });  tetrapod(b, { size: 2 });
lighthouse(b, FENERBAHCE_LIGHT);  lighthouse(b, AHIRKAPI_LIGHT);  moleLight(b, { color: 'green' });   // turn node beam
buoy(b, { kind: 'port', number: '3' });  floatLine(b, [0, 0, 0], [20, 0, 0]);             // 8 IALA marks, mooring, swim
radarTower(b, { h: 48 });                                    // turn node radar

containerBerth(b, { w: 110, cranes: 2 });  quayCrane(b, { raised: 1.3 });                 // nodes crane.boom, crane.trolley
yardCrane(b);  containerStack(b, { bays: 4, rows: 6, tiers: 4 });  container(b, { feet: 20, name: 'POYRAZ' });
cruiseTerminal(b, { w: 84, bridges: 2 });  boardingBridge(b, { h: 5 });
```

Helpers for your own parts: `shoreLine`, `shorePlaces(line, step, { out, up })`, `shoreBoxes`, `many`, `spread`, `grid`, `sides`, `hallWall` (wall with
two faces, lit windows and free doorways: openings with `y: 0` and neither `door` nor `window`), `circlePath`, `flatPolygon`.

## To look at it

`npm run -s shot -- model dev/samples/waterfront.ts` shows the whole kit; `--export buyukada` (or `fish`, `eminonu`, `kadikoy`, `besiktas`, `timber`, `tea`, `walks`,
`quays`, `railings`, `harbour`, `mole`, `lights`, `buoys`, `port`, `cruise`, `yard`, `fishers`, `bath`, `restaurant`) one group; add `--night`.

If something is missing in the water, check the sign: floating parts stand at `y: -sea`. If a railing or a row of stones is on the wrong side, the points run the wrong way round.
