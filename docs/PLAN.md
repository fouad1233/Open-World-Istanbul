# Roadmap

The wish: an endless, believable Istanbul with the taste of GTA. The story comes last; its engine (missions, a field for parallel universes) is there from the start.

```mermaid
flowchart TB
  T[0 Foundation<br/>contracts, kernel, modelling language ✔] --> H[1 Map<br/>terrain, road and building tiles]
  T --> K[1 Building kits<br/>mosque, bridge, waterside mansion, tower...]
  T --> A[2 Vehicles]
  H --> M[1 Engine<br/>world streaming, buildings, water, sky]
  M --> O[2 Gameplay<br/>player, driving, traffic, people, police]
  M --> Y[2 Life<br/>shops, food, home, radio, cheats]
  K --> S[3 Districts<br/>100 pieces, one agent or more per piece]
  H --> S
  O & Y & A & S --> Q[4 Integration<br/>play tests, speed, bugs, release]
  Q --> N[5 Later<br/>story, new cities, commercial edition]
```

## Modules

| Layer | Modules |
| --- | --- |
| engine | `jobs` `render` `environment` `lights` `water` `models` `world` `terrain` `streets` `roads` `buildings` `shopfronts` `landmarks` `vegetation` `street-props` `rails` `tunnels` `physics` `input` `camera` `audio` `vfx` `characters` |
| gameplay | `entities` `player` `vehicles` `cars` `boats` `aircraft` `trains` `ferries` `traffic` `parking` `npcs` `animals` `wanted` `combat` `economy` `inventory` `interaction` `seating` `shops` `interiors` `litter` `cheats` `missions` `activities` `collectibles` `radio` `ambience` `save` |
| ui | `ui` `hud` `map` `menus` `notifications` `phone` `touch` `loading` `debug` `photo-mode` |

## Content

| Kind | Folder | Goal |
| --- | --- | --- |
| Districts | `content/districts/<id>` | 100 pieces, listed in `worlds/istanbul/pieces.json` |
| Vehicles | `content/vehicles/<id>` | ~70: city cars, classics, super and race cars, dolmuş, buses, boats, ferries, planes, trains |
| People | `content/characters/<id>` | ~40 types |
| Shops, items, interiors | `content/{shops,items,interiors}/<id>` | ~30 kinds of shop, homes, hotels, stations |
| Radio | `content/radio/<id>` | 12 stations with free recordings and presenters |
| Cheats | `content/cheats/<pack>` | money, health, food, vehicles, boats, planes, weather, police... |
| Missions | `content/missions/<id>` | skippable tutorial, taxi, courier, races; the story later |
| Rail lines | `content/rail/<id>.json` | trams, metros, Marmaray, funiculars |

## Building kits (`src/kit/<name>`)

`ottoman` mosque, tomb, madrasa, fountain, bath · `palace` palace, pavilion, neoclassical front · `fortress` walls, towers, gates · `bridges` suspension, cable-stayed, piers ·
`towers` glass skyscrapers · `waterfront` jetties, quays, ferry piers · `houses` timber houses, waterside mansions, coloured rows, bay windows · `church` churches, synagogues ·
`stadium` · `station` terminals, metro entrances, stops · `props` street furniture · `vehicle` car bodies, wheels, cabins · `boat` · `aircraft` · `rail` · `person` body rig and clothes

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Scale | 1:1, one metric frame | the real map fits as it is; districts join by themselves |
| Division | 512 m tiles (technical) + district folders (human) | tiles are for streaming, districts for adding and removing; neither disturbs the other |
| Far view | a coarse version of the whole city stays in memory | the horizon is never empty, from a plane or from a hill |
| Server | none, static files | runs on GitHub Pages; a commercial edition needs a server for licence checks |
| Database | Atlas: SQLite generated from manifests and tiles | the source files are the truth, the database is derived; they can never disagree |
| Language | code and docs English, game Turkish + English | open to every developer, at home in Istanbul |
