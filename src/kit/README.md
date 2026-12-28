# kit — shared production tools

The toolbox of everybody who makes content (districts, vehicles, props). It knows nothing about the state of the game.

```mermaid
flowchart LR
  subgraph kit
    model[model<br/>ModelBuilder: modelling language]
    materials[materials<br/>material table, textures]
    render[render<br/>ModelData → three.js]
    world[world<br/>tile decoder, ground table]
    kits[ottoman, bridges, props...<br/>ready-made parts]
  end
  kits --> model --> materials
  render --> model & materials
  content[content/*] --> kits & model
  modules[modules/*] --> render & world
```

| Folder | Content |
| --- | --- |
| [`model`](model/README.md) | **the language every model is written in, with a summary** |
| [`materials`](materials/README.md) | names, colours and textures of materials |
| [`render`](render/README.md) | shared materials, variables for night, wetness and snow |
| [`near`](near/README.md) | fine things that exist only around the camera |
| [`rooms`](rooms/README.md) | parts shared by shops, tea houses and other public rooms |
| [`world`](world/README.md) | opening tiles, terrain height, clear zones |

A new family of buildings (such as `kit/ottoman`) gets its own folder, written as pure functions that take only a `ModelBuilderApi`.
