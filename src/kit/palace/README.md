# kit/palace — palaces, pavilions and monumental buildings

Classical orders, carved windows, balustrades and stairs of the 19th century, the kiosks of Topkapı, the banks, hotels and post offices around 1900,
formal gardens. Every function takes the builder and options with good defaults; levels of detail, collision boxes, lit windows and floodlights are inside.

```mermaid
flowchart LR
  stone[stone.ts<br/>MASONRY: stones of real buildings] --> parts
  subgraph parts[ornament]
    columns & entablature & relief & crests & openings & ironwork
  end
  parts --> front[front.ts<br/>palaceFront, palaceBlock]
  parts --> stairs & portico
  front & stairs & portico --> seafront[seafront.ts<br/>SEAFRONTS] --> pavilions
  front & portico --> city & national
  front --> topkapi & gates
  ironwork --> gates & garden
  ottoman[kit/ottoman<br/>Parts, domes, arcades, tiles] --> topkapi & national
  seafront & pavilions & city & national & topkapi & gates & garden --> D[districts, landmarks]
```

**Frames.** Ornaments lie on a wall at z = 0 and look to -Z. `palaceBlock` and all city buildings stand centred on y = 0 with the front at **z = -d / 2**.
`seafrontPalace` and `gardenPavilion` have the front line at **z = 0** and the building behind it (+Z). Gates are centred, the way runs along z.
`stone` takes one of `MASONRY.dolmabahce | ciragan | beylerbeyi | marble | karakoy | national | embassy | beyazit` or your own four stones.

## Whole buildings

```ts
import { gardenPavilion, MASONRY, SEAFRONTS, seafrontPalace } from '@kit/palace/index.ts';

seafrontPalace(b, SEAFRONTS.dolmabahce);                       // 285 m; also ciragan (126 m) and beylerbeyi (65 m)
seafrontPalace(b, { ...SEAFRONTS.ciragan, sections: [/* own pavilions and wings */] });
gardenPavilion(b, { style: 'kucuksu' });                       // or 'ihlamur'
hamidiyeClockTower(b, { h: 21, hour: 4.5 });                   // Yıldız; for Dolmabahçe and Tophane use clockTower of kit/ottoman
bankHouse(b, { w: 34, d: 24, floors: 3, giant: 'column' });    // Bankalar Caddesi
grandHotel(b, { w: 46, floors: 4 });                           // Pera Palace type
embassy(b, { w: 42, stone: { ...MASONRY.embassy, wall: { mat: 'plaster', tint: '#c98d6a' } } });
museum(b, { w: 82, porticoes: 2 });                            // Archaeological Museums
nationalHall(b, { w: 62, floors: 3, towers: true, porch: 3 }); // Great Post Office, Vakıf Han
tileKiosk(b, { plan: 'octagon', w: 15 });                      // Baghdad and Revan Kiosks; plan 'rect' for plain garden kiosks
towerOfJustice(b);  twinTowerGate(b);  iftarBower(b);          // Topkapı
palaceKitchens(b, { halls: 10 });                              // domes and tall chimneys, 84 m
palaceBlock(b, { w: 22, d: 16, storeys, crown: 'balustrade', urns: 2, front: { bays: 5 }, back: false });
```

## Gates, stairs, porches

```ts
palaceGate(b, { style: 'sultan', wings: 9, open: 1.2 });       // Dolmabahçe; 'treasury' has a clock
universityGate(b);  sublimePorte(b);                           // Beyazıt; Bâb-ı Âli
grandStairs(b, { w: 8, h: 1.6 });                              // top edge at z = 0, climbs from -Z; needs stairsDepth(h)
horseshoeStairs(b, { h: 2.4, landing: 2.4 });                  // two curved flights around a basin
templePortico(b, { w: 10, d: 4, columns: 4, h: 8, floor: 1.4, gable: 'temple' });
colonnade(b, { length: 20, columns: 7, h: 4, balustrade: true });
palaceDoor(b, { w: 2.4, h: 4 });  glassCanopy(b, { w: 6, d: 2.6 });
```

## Elements

```ts
classicColumn(b, { h: 5, order: 'corinthian', fluted: true }); // tuscan doric ionic corinthian composite moorish; engaged = half column
orderPilaster(b, { h: 5, w: 0.6, order: 'ionic' });  pedestal(b, { w: 0.9, h: 1.2 });
entablature(b, { w: 12, h: 1.2, dentils: true });              // or plan: corners, for a whole block
pediment(b, { w: 8, kind: 'segment', relief: true });  atticWall(b, { w: 14, h: 3, d: 8 });
stoneBalustrade(b, { length: 12, fine: true, urns: 1, collide: true });  urn(b, { h: 1.4 });  scrollConsole(b, { h: 0.6, out: 0.5 });
palaceFront(b, { w: 20, bays: 5, storeys: [{ h: 6, window: { kind: 'garland', w: 1.5, h: 3 }, between: 'pair', grand: true }] });
palaceWindow(b, { kind: 'triple', w: 3, h: 3.4 });             // plain hood pediment segment garland arched triple moorish pointed tiled round grille
festoon(b, { w: 2 });  sunburst(b, { r: 0.6, gilded: true });  reliefPanel(b, { w: 1.4, h: 3 });  shellCrest(b, { w: 2 });
crestRow(b, { plan, kind: 'palmette' });                       // or 'merlon'
paintedEaves(b, { plan, out: 2.4 });                           // painted and gilded underside, lead above
```

## Gardens and quays

```ts
palaceGarden(b, { w: 56, d: 40 });                             // everything below, laid out
parterre(b, { w: 14, d: 9, flowers: ['#c8324a', '#e8b23a'] });
basinFountain(b, { r: 5, tiers: 2, swans: 6 });  swan(b, { h: 1.4 });
crystalLamp(b, { arms: 4 });                                   // light: false when many stand together
palaceFence(b, { length: 60, bay: 4 });  ironGate(b, { w: 4, open: 1 });  ironLeaf(b, 2, 3);
```

## Rules that save time

- Several calls in one model: make one `Parts` (from `kit/ottoman/parts.ts`), hand it to every call as the last argument and `flush` it once; equal windows and
  columns then share a draw call. Inside such code move the frame with `parts.at`, **never** with `b.at`, or the shared parts stay behind.
- A front section of `SEAFRONTS` is `{ w, bays, out, tall, storeys, top, portico }`; the plan is read from left to right as seen from the water.
- Triangles: Dolmabahçe 0.29 M at LOD 0 for 285 m. Put a palace of that length into two or three models so that far wings can drop to LOD 1.

| File | Content |
| --- | --- |
| `stone.ts` | stones of real buildings, helpers for turned bodies |
| `columns.ts`, `entablature.ts`, `relief.ts`, `crests.ts` | orders; mouldings, gables, balustrades, urns; carving; battlements and painted eaves |
| `openings.ts`, `front.ts` | twelve kinds of windows; storeys and blocks |
| `stairs.ts`, `portico.ts`, `ironwork.ts` | stairs; porches; fences, gate leaves, lamps |
| `seafront.ts`, `pavilions.ts`, `topkapi.ts`, `gates.ts`, `city.ts`, `national.ts`, `garden.ts` | the buildings and gardens |
| `palace.test.ts` | budgets of all buildings, lengths, entasis, order of openings |

**Debugging.** Catalogue: `npm run -s shot -- model dev/samples/palace.ts --export <elements|block|dolmabahce|ciragan|beylerbeyi|gates|ironwork|topkapi|garden|city|civic|pavilions|kiosk|postOffice|postcard>`.
A window or column at the wrong place almost always means `b.at` instead of `parts.at`. A pane that stays invisible is hidden by a solid box behind the wall face: recess that box by 0.45 m.
