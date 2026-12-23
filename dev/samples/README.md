# dev/samples

Small scenes for the viewer: the smallest example of the modelling language and test pictures of single kits.

```mermaid
flowchart LR
  tower.ts[tower.ts<br/>smoke test of the picture tool] --> viewer[dev/viewer.html]
  materials.ts[materials.ts<br/>every material with its name] --> viewer
  street.ts[street.ts<br/>street corner: scale, rain, snow, night] --> viewer
  kits[boat, vehicle, ottoman, motion...<br/>samples of the kits] --> viewer
  viewer --> png[shots/*.png]
```

```bash
npm run -s shot -- model dev/samples/materials.ts --export page2 --views front --nohuman      # 15 materials per page
npm run -s shot -- model dev/samples/street.ts --views front --zoom 2 --focus 0,4,0 --query "wet=1" [--night]
```
