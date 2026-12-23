# kit/station — railway, metro, bus, airport and roadside

Transport buildings as pure functions `(b, options)`. Everything has good defaults; three levels of detail, collision boxes, lit signs,
night lamps and anchors are handled inside. Names on signs are options; no real operators, the metro sign is an invented M.

```mermaid
flowchart LR
  parts[parts.ts<br/>plates, beams, arcs, copies, lamps] --> masonry[masonry.ts<br/>rows of windows, horseshoe arch, rose]
  parts --> symbol[symbol.ts<br/>M, badges, name boards]
  parts --> lines[lines.ts<br/>masts, wires, poles, pylon]
  masonry --> haydarpasa & sirkeci
  lines --> railway[railway.ts<br/>track, platform, canopy]
  symbol --> railway
  footbridge[footbridge.ts<br/>bridge, stairs, lift] --> railway & metrobus & entrance[metro-entrance.ts]
  railway --> tram & metrobus & underground[underground.ts<br/>closed sets] & ropeways
  symbol --> entrance & bus
  parts --> airport & airfield --> roadside
  haydarpasa & sirkeci & railway & entrance & underground & tram & bus & metrobus & ropeways & airport & airfield & roadside --> D[districts, landmarks]
```

## Frame

- Buildings stand on y = 0 and look to **−Z**. Whatever has rails or a platform runs along **z**; `railTrack`, `overheadLine`, halls: rail head at y = 0. Bus stop, taxi rank, bays, petrol station and toll plaza run along x with the road at −Z.
- `PLATFORM` holds height and edge distance per system; they fit the vehicles of `@kit/rail`. Put the track where the platform says, not by eye.
- `metroEntrance` goes **below** the ground (default 5 m): the terrain needs a hole of `metroPit(options)`, from z = 0 to +Z.
- `metroPlatformHall`, `metroConcourse` and `funicularStation` are **sets**, made to be seen from inside only.
- Water in front of `waterTerminal` lies below y = 0; the flight of steps ends at y = 0 on the quay.

## Railway

```ts
import { waterTerminal, suburbanStation } from '@kit/station/index.ts';

waterTerminal(b, { name: 'HAYDARPAŞA', length: 62, wings: [34, 54] });     // two round towers, steep slate roofs, clock gable, U plan open to +Z
orientalTerminal(b);                                                       // Sirkeci: banded brick, horseshoe arches, stained glass, clock towers
suburbanStation(b, { name: 'SÖĞÜTLÜ', length: 120 });                      // platforms, canopies, bridge with lifts, catenary, ticket hall
terminusPlatforms(b);  ticketHall(b, { name: 'ÇINARALTI' });               // heads of the tracks with buffer stops
railTrack(b, { length: 60 });  bufferStop(b);  railPlatform(b, { length: 60, width: 6, edges: 'both' });
platformCanopy(b, { style: 'cast-iron' });                                 // butterfly, gable, cast-iron, arch, flat
cornerTower(b, { r: 5.2, h: 23 });  clockGable(b, { w: 20, h: 11 });  slateRoof(b, 40, 16, 10);  dormer(b);
stationClockTower(b, { h: 22, hour: 9.1 });
masonry(b, { length: 30, h: 12, axes: 8, rows: [{ y: 1, w: 1.4, h: 2.6 }], mat: 'brick', stripes: { mat: 'limestone', step: 0.8, h: 0.3 } });
horseshoeArch(b, { r: 1.3, h: 4.6, door: true });  roseWindow(b, 1.1);     // cut `horseshoeHole(x, r, h)` in the wall
```

## Metro, tram, bus

```ts
metroEntrance(b, { name: 'ÇINARALTI', style: 'arched', lines: [['M2', '#0b8a4a']] });   // arched, flat, open; escalators, stairs, lift
metroPavilion(b, { name: 'ÇINARALTI' });                                   // glazed hall at street level
metroConcourse(b);  metroPlatformHall(b, { roof: 'flat', doors: true, line: 'M7', color: '#d8628f' });
tunnelMouth(b);  platformDoors(b, { length: 60 });  metroColumn(b, 4);  platformBench(b);
metroSymbol(b, 0.9);  metroTotem(b);  lineBadge(b, 'T1');  nameBoard(b, 'ÇINARALTI', { double: true });
tramStop(b, { layout: 'side', name: 'ÇINARALTI' });  tramShelter(b);       // island = one platform between the tracks
metrobusStation(b);  busDisc(b, 0.9, 4);                                   // busway, island platform, footbridge with turnstiles
footbridge(b, { span: 40, clear: 5.4 });  liftTower(b, { rise: 6 });  stairFlight(b, { rise: 6 });
busStop(b, { lines: '15 · 28T' });  busBays(b, { count: 6 });  taxiRank(b);
coachStation(b, { radius: 62, name: 'OTOGAR' });                           // Esenler: horseshoe of numbered platforms, lit tower
```

## Ropeways

```ts
funicularStation(b, { slope: 0.13, length: 24 });                          // same slope as `funicular` in @kit/rail
funicularEntrance(b, { name: 'TÜNEL' });                                   // street front, wall face at z = 0
cableCarStation(b, { name: 'TELEFERİK' });  cableMast(b, { h: 16 });       // ropes leave to −Z at the anchors rope.up and rope.down
ropeSpan(b, [[0, 4.35, -12], [0, 20, -80], [0, 34, -160]], { sag: 2 });
```

## Airport

```ts
airportTerminal(b, { bays: 6, name: 'İSTANBUL' });                         // kerb −Z, apron +Z; anchors door.N, airside.N
airportPier(b, { length: 150, gates: 3, letter: 'A' });  jetBridge(b, { reach: 22 });   // anchor gate.A1 = door of the aeroplane
controlTower(b, { h: 64, style: 'tulip' });                                // or `basket`: concrete stem of the 1970s
hangar(b, { w: 46, open: 0.6 });  fireStation(b, { bays: 4, open: [1] });  gatehouse(b);
runwayLights(b, { length: 600, w: 45 });  approachLights(b);  taxiwaySign(b, 'A3 →');  windsock(b, { wind: 0.7 });  groundHelipad(b);
apronSet(b);                                                               // everything round a parked airliner, or one by one:
baggageTrain(b);  airStairs(b, { h: 3.4 });  beltLoader(b);  fuelBowser(b);  cargoContainer(b);  trolleys(b);
```

## Roadside and lines

```ts
petrolStation(b, { name: 'AYÇİÇEK', islands: 3 });  fuelPump(b);  priceTotem(b);        // anchors pump.N
tollPlaza(b, { lanes: 8, fast: 3 });  tollGantry(b, { span: 22 });                      // barriers = nodes boom, boom.2 …; anchors lane.N
parkingGarage(b, { levels: 4 });                                           // ramps are real: front landing up to the back landing
ventTower(b, { style: 'oval' });  ventShaft(b);  roundPlate(b, 'P');
catenaryMast(b);  catenaryPortal(b, { span: 14 });  overheadLine(b, { length: 60 });
powerPole(b, { kind: 'wood', transformer: true });  powerWires(b, { length: 40 });  pylon(b, { h: 32 });
```

## Look and debug

`npm run -s shot -- model dev/samples/station.ts --views front-left` draws everything; `--export` one theme: `haydarpasa sirkeci suburban metroEntrances
metroHall metroHallFlat concourse tram metrobus coaches streetStops airport pier airfield roadside parking ropeways funicularHall lines`.
Camera at eye level: `--query 'eye=8,1.7,-12&focus=12,3,2'`. `station.test.ts` holds the triangle budget of every building.

`waterTerminal` costs about 119 000 triangles at LOD 0, nearly all in window reveals: use it once, and nothing of the same size beside it.
