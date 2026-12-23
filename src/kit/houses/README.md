# kit/houses — the houses of Istanbul

Facade elements and complete houses for hand-made streets and landmarks. Every function takes the builder and options with good defaults;
the same seed always gives the same house. All three levels of detail, collision boxes, door lamps and lit windows are handled inside.

```mermaid
flowchart LR
  subgraph base
    site[site.ts<br/>shares equal parts] --- shapes[shapes.ts<br/>bars, plates, rims, plans] --- palette[palette.ts<br/>paints, dice]
  end
  subgraph elements
    windows & doors --> facade[facade.ts<br/>wall with openings] --> bays[bays.ts<br/>cumba, turret]
    ornament & balconies & shopfront & roofs & rooftop & foliage --> garden
  end
  subgraph houses
    timber & mansion & yali & rowhouse & beyoglu & galata & modern
  end
  base --> elements --> houses --> D[districts, landmarks]
```

A house stands on y = 0, centred; its street front lies on **z = -d / 2** and looks to -Z. Elements lie on a wall face at **z = 0** and look to -Z.

## Whole houses

```ts
import { street, timberHouse } from '@kit/houses/index.ts';

timberHouse(b, { seed: 4, overhang: 'bay', attic: true, color: '#ece2cb', trim: '#8c2f33' });   // Kuzguncuk
timberHouse(b, { seed: 9, wear: 0.9, lattice: true });                                          // Zeyrek: grey, never painted
woodenMansion(b, { w: 13, d: 11, floors: 3, turret: 'left', turretRoof: 'spire' });             // Büyükada
yali(b, { w: 24, color: '#8f3b2d', boathouse: 2, quay: 0.9, garden: [9, 9] });                  // y = 0 is the quay, the sea is `quay` lower
rowHouse(b, { w: 5.2, floors: 3, color: '#6b9ab0', bay: 'narrow', shop: 'TERZİ NURİ' });        // Balat, Fener
rowHouses(b, { n: 8, seed: 5, shops: 0.25 });                                                   // a whole terrace of them
beyogluApartment(b, { style: 'nouveau', corner: 'left', shops: ['ŞEKERCİ HAFİZE', 'LEYLEK FIRINI'] });
passage(b, { width: 5, length: 26, name: 'AYNALI PASAJ' });                                     // front building + arcade towards +Z, walk-through
galataHouse(b, { masonry: 'banded', closed: 0.4, roof: 'terrace' });                            // iron shutters, brick bands
archedGate(b, { name: 'KURŞUNLU HAN', open: 1.2 });
sixtiesBlock(b, { floors: 6, roof: 'flat', name: 'HUZUR APT.' });
```

All of them share `w, d, floors, color, trim, joinery, wear (0..1), seed, lamp, anchor` (`anchor: 'door.main'` names the point in front of the door).

**More than one house in a model: wrap them in `street`.** Equal windows, balconies and brackets of all houses are then drawn with one call each.

```ts
street(b, () => { for (const p of plots) b.at({ x: p.x, z: p.z, ry: p.ry }, () => timberHouse(b, { seed: p.seed })); });
```

## Elements

```ts
facade(b, { w: 6, h: 3.2, mat: 'plaster', color: '#d9c39a', openings: row(3, 6, 0.8, { w: 0.9, h: 1.8, trim: 'hood' }) });
facade(b, { w: 4, h: 3.6, mat: 'brick', openings: [{ x: 0, y: 0, door: { w: 1.4, h: 2.8, shape: 'round', style: 'iron-glass', trim: 'stone' } }] });
windowFrame(b, { w: 1, h: 1.8, shutters: 'louver', lattice: true, grille: 'belly', flowers: true });   // without wall and glass
door(b, { w: 1.3, h: 2.7, style: 'panel', steps: 4, rail: true, lamp: true });
glassCanopy(b, { w: 2.6 });  wallLantern(b);
bay(b, { w: 2.6, floors: 2, shape: 'chamfer', brackets: 'corbel', roof: 'lead' });
turret(b, { r: 2, h: 10, floors: 3, roof: 'onion' });
balcony(b, { w: 2.2, railing: 'belly' });  railing(b, { path: [[2, 0], [-2, 0]], style: 'balusters' });
balconyClutter(b, { w: 2.2 });  flowerPot(b, { flower: '#c8322e' });
verandah(b, { w: 8, depth: 2.4, bays: 4, entrance: 1, roof: true });
shopfront(b, { w: 3, sign: 'KÖŞE BAKKAL', goods: 'grocery', awning: '#a8322a' });  awning(b, { w: 3 });   // cut a `hole` in the wall for it
cornice(b, { plan: rectPlan(8, 10), style: 'modillion' });  stringCourse(b, { w: 6 });
pilaster(b, { h: 6, fluted: true });  quoins(b, { w: 6, h: 9 });  rustication(b, { w: 6, h: 4, free: [[0, 0, 2, 3]] });
garland(b, { w: 1.2 });  medallion(b);  caryatid(b, { h: 2.4 });  cornerBoards(b, { plan: rectPlan(7, 9), h: 6 });
curvedBracket(b, { out: 0.8 });  bracketRow(b, { w: 6, n: 5, out: 0.8, kind: 'scroll' });
tiledRoof(b, { w: 8, d: 10, eave: 0.8 });  flatRoof(b, { w: 8, d: 10 });  cornerDome(b, { r: 1.2, shape: 'onion' });  glassArcadeRoof(b, { w: 5, length: 20 });
```

## Roof and garden

```ts
chimney(b, { pots: 3 });  satelliteDish(b);  waterTank(b);  solarHeater(b);  airConditioner(b);  downpipe(b, { h: 9 });
laundryLine(b, { from: [2, 5, -1], to: [-2, 5, -1] });  teaTable(b);  roofTerrace(b, { w: 7, d: 8, parasol: '#e8dcc0' });
gardenWall(b, { length: 8, style: 'iron' });  gardenGate(b, { style: 'timber' });  well(b);  gardenFountain(b);
pergola(b, { w: 4, d: 3, plant: 'wisteria' });  climber(b, { w: 3, h: 4, bloom: '#c2347f' });  foliage(b, { size: [1, 1, 1] });
```

## For writing a new house

```ts
onSite(b, (s) => {                                                       // opens or joins the site; `s` collects equal parts
  const rng = dice(b, seed);                                             // same choices in every level of detail
  wallsOn(s, rectPlan(w, d), { h: 3, mat: 'plaster', color: blend('#d9c39a', '#ffffff', 0.2) }, rng, (e, i) => i === 0 ? row(3, e.length, 1, { w: 0.9, h: 1.7 }) : []);
  b.at(0, 3, -d / 2, () => bayOn(s, { w: 2.4, floors: 2 }, rng));
});
```

- `wallOn`, `bayOn`, `turretOn`, `balconyOn`, `clutterOn`, `leavesOn` are the elements above for use inside `onSite`, with a running random source.
- `windowOpening(o, x, y, length)` is the hole for `b.wall`, `windowPane(b, o, rng)` the glass behind a `windowFrame`; `stepsHeight(n)` is how high a door with n steps stands.
- `bayPlan` is the outline of a bay for floors and roofs; `plateBands` are the brick or stone stripes along a plan that spare the openings in `keep`; `arc` gives the points of a circular arc.
- `timberSkin` picks material and paint for a wear, `wornBoards` adds the bare boards; `blend` and `shade` mix and darken colours.

## Good to know

- Catalogue: `npm run -s shot -- model dev/samples/houses.ts --export elements|garden|timber|mansion|yalis|rows|beyoglu`.
- Triangles near / middle / far: timber house 6 k / 0.5 k / 0.15 k, row house 5 k, mansion 28 k / 1.6 k / 0.5 k, yalı 14 k, Beyoğlu 30 k (corner 60 k), passage 45 k. `houses.test.ts` guards the limits.
- Inside `street`, and inside every house, `Site` listens to `b.at`, `repeat`, `ring` and `mirrorX` to know where parts are. Mirrored, leaning or unevenly scaled frames fall back to plain triangles.
- Window panes are drawn one by one with different curtains; the pale ones are the lit rooms at night.
- The interior of a shop is one metre deep and only for looking; real interiors hang on the `anchor`.
- Side walls of `rowHouse`, `beyogluApartment` and `galataHouse` are blank because neighbours stand there; a Beyoğlu `corner` gets windows on that side.
