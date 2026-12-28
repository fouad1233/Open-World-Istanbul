# Sounds

| Files | What | Whose |
| --- | --- | --- |
| `real-*.mp3` (3.7 MB) | recordings of the city, people, animals, water, weather, steps, crashes, weapons, homes | table at the end of this page |
| `pack-*.mp3` (0.6 MB) | what is still computed: interface, sirens, under water, some gears, tram bell; `near` also holds doors, gears, starter and handbrake from `cabin` | our own work |
| all others (1.3 MB) | engines and other parts of vehicles | next table |

`real-*` and `pack-*` are written by [`tools/sounds/pack.mjs`](../../tools/sounds/README.md); where every take lies stands in `pack.ts` of the modules `audio` and `ambience`.

## Recorded sounds of the vehicles

Cut from real recordings by [`tools/sounds/cut.py`](../../tools/sounds/README.md); where every take lies is written in `src/modules/engine/audio/samples/takes.ts`.
MP3, mono, 32 kHz, 80 kbit/s, 1.3 MB together. A file is loaded when its first vehicle comes near.

```mermaid
flowchart LR
  F[freesound.org<br/>CC0 recordings] --> C[tools/sounds/cut.py] --> E["i3, i4, i6, v6, v8, v10, diesel, truck, bus,<br/>moto, scooter, outboard, marine, propeller, rotor"] & K["cabin: door, gear lever, handbrake, starter"] & S["street: horn, skid, air brake"]
```

**Licence.** All sources are **CC0 1.0** (public domain dedication). The licence was read on the page of each sound on 26 December 2026; no attribution is required, the authors are named with thanks.
The files were made from the MP3 previews that the site offers without an account.

| Source | Title there | Author | Used in |
| --- | --- | --- | --- |
| [66792](https://freesound.org/s/66792/) | InsideBus.wav | ViaTorci | `bus` |
| [71736](https://freesound.org/s/71736/) | Chrysler LHS tire squeal 01 (04-25-2009).wav | audible-edge | `tyre.skid` |
| [71737](https://freesound.org/s/71737/) | Chrysler LHS tire squeal 02 (04-25-2009).wav | audible-edge | `tyre.skid` |
| [158891](https://freesound.org/s/158891/) | Vespa Scooter PX 200 GS old exhaust wav | druki | `scooter` |
| [264864](https://freesound.org/s/264864/) | Marine diesel engine | AugustSandberg | `marine` |
| [322321](https://freesound.org/s/322321/) | Small plane (Cessna) engine start, idle, and takeoff. | JLWSound | `propeller` |
| [391671](https://freesound.org/s/391671/) | Chevrolet Caprice (motor at different speeds & driving away) | romanholtwick | `v6`, `v8` |
| [436589](https://freesound.org/s/436589/) | JM_TRANSPORT_EXT_Horn 01a - Car_Short_Mini Countryman.wav | Julien_Matthey | `horn.car` |
| [439251](https://freesound.org/s/439251/) | Car parking brake tighten and loosen .wav | devy32 | `vehicle.handbrake` |
| [448217](https://freesound.org/s/448217/) | vw diesel engine.mp3 | Evilmikie | `diesel` |
| [454201](https://freesound.org/s/454201/) | speed boat outboard motors low gear bubbling gurgling bassy2.flac | kyles | `outboard` |
| [496171](https://freesound.org/s/496171/) | Import car revs on Chassis Dyno with Turbo.wav | editboy23 | `i6`, `v6`, `v8`, `v10` |
| [504865](https://freesound.org/s/504865/) | air_brakes_loud_fade_out.wav | rabbydaw | `vehicle.air-brake` |
| [522220](https://freesound.org/s/522220/) | Vehicle_Car_Peugeot_308_Door_Close_Mono_.wav | Nox_Sound | `vehicle.door-close` |
| [522221](https://freesound.org/s/522221/) | Vehicle_Car_Peugeot_308_Acceleration_Idle_Mono.wav | Nox_Sound | `i3`, `i4` |
| [522225](https://freesound.org/s/522225/) | Vehicle_Car_Peugeot_308_Idle_Exterior_Loop_Mono_02.wav | Nox_Sound | `i4` |
| [546740](https://freesound.org/s/546740/) | Isuzu Diesel Engine Sound | ithoanglong26 | `truck` |
| [566550](https://freesound.org/s/566550/) | 200116 edited driving sequence, car door open close, keys, beeps, seatbelt, | TRP | `i3`, `i4`, `vehicle.starter` |
| [570907](https://freesound.org/s/570907/) | ferry outside deck motor.wav | bruno.auzet | `marine` |
| [585215](https://freesound.org/s/585215/) | Car Engine: Maserati GranTurismo Switch to Sport Mode and Launch | myeclecticself | `i6`, `v6`, `v8`, `v10` |
| [610771](https://freesound.org/s/610771/) | Ram 5.9 cummins-startup-idle.m4a | Therancher01 | `truck` |
| [637744](https://freesound.org/s/637744/) | outboard motor boat onboard high speed.flac | kyles | `outboard` |
| [641223](https://freesound.org/s/641223/) | bike, ignition, start, idle, working, rev, bmw f800gs | AlexanderChe | `moto` |
| [675264](https://freesound.org/s/675264/) | S07-08 Car gear shift lever.wav | craigsmith | `vehicle.gear` |
| [862786](https://freesound.org/s/862786/) | Helicopter interior of a Robinson | geoffvt | `rotor` |

The makes in the titles say what was recorded; the game itself names no brands. The V10, V12 and Formula 1 have no recording of their own: they are the
recordings of a V8 and a turbocharged six at the matching firing frequency. The upper loops of `v6` and `v8` come from that six as well.

## Recordings of the city and its life

Cut on 28 December 2026: single events with a clean start, seamless loops, everything brought to the loudness of its recipe. Crashes, explosions, landings and the like are several recordings laid on top of each other.
Only recordings whose author states **CC0**, **public domain** or **CC BY** are used. The CC BY authors are named in [`docs/LICENSES.md`](../../docs/LICENSES.md) and in the game on the page "Künye"; to all others: thank you.

- `freesound.org`: taken from the data set **FSD50K** (https://zenodo.org/records/4060432), whose list states the licence of every clip. Eduardo Fonseca, Xavier Favory, Jordi Pons, Frederic Font, Xavier Serra, An Open Dataset of Human-Labeled Sound Events, IEEE/ACM TASLP 30, 2022 (arXiv:2010.00475).
- `archive.org`: field recordings of Radio Aporee, among them Kadıköy, Beyazıt, Antalya, Datça and Çıralı.
- `inaturalist.org`: observations with a sound, found through GBIF.
- `people.crowd` and `people.market` are two stretches of a street on top of each other, so that nobody can be followed. `home.tv` is talk whose syllables were put into another order: no word is left.

<!-- recordings: written by tools/sounds/credits.mjs -->

| Recording | Title there | Author | Licence | Used in |
| --- | --- | --- | --- | --- |
| [freesound.org/s/418545](https://freesound.org/s/418545/) | Running on concrete.WAV | 14FPanskaBubik_Lukas | CC0 1.0 | `body.jump`, `body.land`, `step.concrete.run` |
| [freesound.org/s/418153](https://freesound.org/s/418153/) | Cats meowing.wav | 14FPanskaZummer_Jakub | CC0 1.0 | `animal.cat` |
| [freesound.org/s/400925](https://freesound.org/s/400925/) | Eating.mp3 | 150112 | CC0 1.0 | `home.eat` |
| [freesound.org/s/400926](https://freesound.org/s/400926/) | Eating Apple.mp3 | 150112 | CC0 1.0 | `home.eat` |
| [freesound.org/s/336425](https://freesound.org/s/336425/) | Glass Shattering and Falling | 221Beimesche | CC0 1.0 | `crash.glass`, `crash.light`, `crash.medium`, `impact.glass`, `weapon.explosion` |
| [freesound.org/s/164561](https://freesound.org/s/164561/) | Clang metallic 2.wav | Adam_N | CC0 1.0 | `crash.heavy`, `crash.medium`, `impact.metal` |
| [freesound.org/s/164562](https://freesound.org/s/164562/) | Clang metallic 1.wav | Adam_N | CC0 1.0 | `crash.heavy`, `crash.medium`, `impact.metal` |
| [freesound.org/s/346692](https://freesound.org/s/346692/) | Body fall_04.wav | Adam_N | CC0 1.0 | `body.fall` |
| [freesound.org/s/346693](https://freesound.org/s/346693/) | Body fall_03.wav | Adam_N | CC0 1.0 | `body.fall` |
| [freesound.org/s/346694](https://freesound.org/s/346694/) | Body fall_02.wav | Adam_N | CC0 1.0 | `body.fall` |
| [freesound.org/s/346695](https://freesound.org/s/346695/) | Body fall_01.wav | Adam_N | CC0 1.0 | `body.fall` |
| [inaturalist.org/observations/228176428](https://www.inaturalist.org/observations/228176428) | Larus michahellis (HR), sound 1126155 | ahabo | CC0 1.0 | `animal.gull-laugh` |
| [freesound.org/s/368094](https://freesound.org/s/368094/) | Door Open and Close With a Creak | ahubbar1 | CC0 1.0 | `home.door-open` |
| [archive.org/details/aporee_37507_42951](https://archive.org/details/aporee_37507_42951) | Ulupınar Mahallesi, Unnamed Road, 07980 Kemer/Antalya, Turkey - Cicada | akile nazli kaya | Public Domain Mark 1.0 | `animal.cicadas` |
| [freesound.org/s/231852](https://freesound.org/s/231852/) | Walk Snow | alegemaate | CC0 1.0 | `step.snow` |
| [freesound.org/s/321543](https://freesound.org/s/321543/) | Footsteps with Concrete and Gravel | Alhoon | CC0 1.0 | `step.cobble` |
| [freesound.org/s/244976](https://freesound.org/s/244976/) | Wing Flap (Flag Flapping) 4a | ani_music | CC0 1.0 | `body.parachute` |
| [freesound.org/s/244977](https://freesound.org/s/244977/) | Wing Flap (Flag Flapping) 3a | ani_music | CC0 1.0 | `body.parachute` |
| [freesound.org/s/244979](https://freesound.org/s/244979/) | Wing Flap (Flag Flapping) 1a | ani_music | CC0 1.0 | `body.parachute` |
| [inaturalist.org/observations/46597805](https://www.inaturalist.org/observations/46597805) | Corvus cornix (GR), sound 92156 | Anna C | CC0 1.0 | `animal.crow` |
| [freesound.org/s/159704](https://freesound.org/s/159704/) | Bryco Arms Model 38 - 1 shot, then dryfire | AnthonyChan0 | CC0 1.0 | `weapon.empty` |
| [freesound.org/s/398778](https://freesound.org/s/398778/) | footsteps - gravel 01.wav | Anthousai | CC0 1.0 | `step.rail` |
| [freesound.org/s/406066](https://freesound.org/s/406066/) | water - running tap water down the drain in the kitchen sink 01.wav | Anthousai | CC0 1.0 | `home.tap` |
| [freesound.org/s/403981](https://freesound.org/s/403981/) | Bus horn long.wav | arundasstp | CC BY 3.0 | `horn.bus` |
| [freesound.org/s/422240](https://freesound.org/s/422240/) | Glass bottle smashing | awholenewlife1 | CC0 1.0 | `impact.glass` |
| [freesound.org/s/129355](https://freesound.org/s/129355/) | paloma.wav | Bernardomatasoto | CC0 1.0 | `animal.pigeon-wings` |
| [freesound.org/s/94122](https://freesound.org/s/94122/) | SingleBullet1.wav | BMacZero | CC0 1.0 | `weapon.empty` |
| [archive.org/details/aporee_51715_59066](https://archive.org/details/aporee_51715_59066) | Unnamed Road, 5291 Miren, Slovenia - Pine forest in the wind | Bojan Marusic | Public Domain Mark 1.0 | `weather.wind` |
| [inaturalist.org/observations/167030089](https://www.inaturalist.org/observations/167030089) | Gryllus campestris (AT), sound 735905 | Brendan McIntyre | CC BY 4.0 | `animal.crickets` |
| [freesound.org/s/365478](https://freesound.org/s/365478/) | Backdoor open & close.mp3 | Caitlin_100 | CC0 1.0 | `home.door-open` |
| [freesound.org/s/365657](https://freesound.org/s/365657/) | Shower running.mp3 | Caitlin_100 | CC0 1.0 | `home.shower` |
| [freesound.org/s/431902](https://freesound.org/s/431902/) | Footsteps on concrete | callumgrgbrrgbrvb | CC0 1.0 | `step.concrete` |
| [freesound.org/s/187313](https://freesound.org/s/187313/) | NYC_Subway train, screeching to a halt.aif | carroll27 | CC0 1.0 | `rail.squeal` |
| [freesound.org/s/415236](https://freesound.org/s/415236/) | rain_tin_roof.flac | Cheeseness | CC0 1.0 | `ambience.awning-rain` |
| [freesound.org/s/244238](https://freesound.org/s/244238/) | Glass Smash.wav | chewiesmissus | CC0 1.0 | `crash.glass`, `crash.medium` |
| [freesound.org/s/132929](https://freesound.org/s/132929/) | Explosion and Rubble/Debris | CkSned | CC0 1.0 | `crash.heavy`, `weapon.explosion` |
| [freesound.org/s/61504](https://freesound.org/s/61504/) | playground 2.wav | cognito perceptu | CC0 1.0 | `ambience.children` |
| [freesound.org/s/84359](https://freesound.org/s/84359/) | children distant.wav | cognito perceptu | CC0 1.0 | `ambience.children` |
| [freesound.org/s/412125](https://freesound.org/s/412125/) | Grassy thud | Coolshows101sound | CC BY 3.0 | `impact.dirt` |
| [inaturalist.org/observations/104092219](https://www.inaturalist.org/observations/104092219) | Larus michahellis (ES), sound 342118 | Cristobal Jimenez | CC BY 4.0 | `animal.gull` |
| [freesound.org/s/135873](https://freesound.org/s/135873/) | Vintage Microwave Timer Bell Ring - 26 November 2011, 11:39:00 P.M. | crz1990 | CC BY 3.0 | `home.oven-ping` |
| [freesound.org/s/145124](https://freesound.org/s/145124/) | Bathroom_Tiles-Handled-04.wav | D W | CC BY 3.0 | `impact.stone` |
| [freesound.org/s/145125](https://freesound.org/s/145125/) | Bathroom_Tiles-Handled-03.wav | D W | CC BY 3.0 | `impact.stone` |
| [freesound.org/s/272380](https://freesound.org/s/272380/) | Footsteps On Sidewalk.wav | danhelbling | CC0 1.0 | `step.asphalt` |
| [freesound.org/s/344955](https://freesound.org/s/344955/) | Dogs Barking | darranambler | CC0 1.0 | `animal.dog` |
| [freesound.org/s/254982](https://freesound.org/s/254982/) | Trash Can Lid | dauser | CC0 1.0 | `home.bin` |
| [freesound.org/s/149177](https://freesound.org/s/149177/) | shot and reload | deathnsorrow | CC0 1.0 | `weapon.reload` |
| [freesound.org/s/433697](https://freesound.org/s/433697/) | Barking dog far away | dersuperanton | CC BY 3.0 | `animal.dog-far` |
| [freesound.org/s/394004](https://freesound.org/s/394004/) | Arrows Fly By.mp3 | DigPro120 | CC0 1.0 | `weapon.whizz` |
| [inaturalist.org/observations/193373379](https://www.inaturalist.org/observations/193373379) | Corvus cornix (BG), sound 857439 | Dimitǎr Boevski | CC BY 4.0 | `animal.crow` |
| [freesound.org/s/197166](https://freesound.org/s/197166/) | Truck Reverse Beeper.wav | Disasteradio | CC0 1.0 | `vehicle.reverse-beep` |
| [freesound.org/s/366111](https://freesound.org/s/366111/) | Indoor Footsteps.wav | dkiller2204 | CC0 1.0 | `step.tile` |
| [freesound.org/s/378104](https://freesound.org/s/378104/) | 2006 Escape Hybrid Turn Signal.wav | DomainHunter | CC BY 3.0 | `vehicle.indicator` |
| [freesound.org/s/404436](https://freesound.org/s/404436/) | Bottle_Rocket_1.wav | Duesenbert | CC0 1.0 | `weapon.launcher` |
| [freesound.org/s/341866](https://freesound.org/s/341866/) | ChurchBellKonstanz.wav | edsward | CC0 1.0 | `ambience.church-bell` |
| [archive.org/details/aporee_22882_26577](https://archive.org/details/aporee_22882_26577) | Şişli/Istanbul Province, Turkey - Galatasaray Türk Telekom Arena | emreyucelen@gma... | Public Domain Mark 1.0 | `ambience.football` |
| [freesound.org/s/316580](https://freesound.org/s/316580/) | Water_Paddle_med_018.wav | EpicWizard | CC0 1.0 | `body.swim` |
| [freesound.org/s/316589](https://freesound.org/s/316589/) | Water_Paddle_med_004.wav | EpicWizard | CC0 1.0 | `body.swim` |
| [freesound.org/s/316593](https://freesound.org/s/316593/) | Water_Paddle_med_010.wav | EpicWizard | CC0 1.0 | `body.swim` |
| [freesound.org/s/316594](https://freesound.org/s/316594/) | Water_Paddle_med_007.wav | EpicWizard | CC0 1.0 | `body.swim` |
| [freesound.org/s/316596](https://freesound.org/s/316596/) | Water_Paddle_med_013.wav | EpicWizard | CC0 1.0 | `body.swim` |
| [freesound.org/s/420356](https://freesound.org/s/420356/) | Crash.wav | Eponn | CC0 1.0 | `crash.heavy` |
| [freesound.org/s/394057](https://freesound.org/s/394057/) | spoon in a glass.WAV | Escarielle | CC0 1.0 | `home.tea-spoon`, `people.cafe` |
| [freesound.org/s/370217](https://freesound.org/s/370217/) | SFX_BoilingWater_Loop.wav | Euphrosyyn | CC0 1.0 | `home.boil` |
| [freesound.org/s/393828](https://freesound.org/s/393828/) | Dog bark.wav | fantasma | CC0 1.0 | `animal.dog` |
| [freesound.org/s/166489](https://freesound.org/s/166489/) | Some dogs barking close to a road in Anatolia (Turkey) | felix.blume | CC0 1.0 | `animal.dog-far` |
| [freesound.org/s/411664](https://freesound.org/s/411664/) | Dog barking in the street (Chile) | felix.blume | CC0 1.0 | `animal.dog` |
| [freesound.org/s/397435](https://freesound.org/s/397435/) | Crowd Cheer II | FoolBoyMedia | CC0 1.0 | `ambience.cheer` |
| [freesound.org/s/20791](https://freesound.org/s/20791/) | Crash02.wav | FreqMan | CC BY 3.0 | `crash.medium` |
| [freesound.org/s/367622](https://freesound.org/s/367622/) | Explosion with Debris.wav | FxKid2 | CC0 1.0 | `weapon.explosion` |
| [archive.org/details/GerisiHikayeBolum4](https://archive.org/details/GerisiHikayeBolum4) | Gerisi Hikaye Bölüm 4 – Houdini ve Ruhçuluk | Galip Dursun, Demokan Atasoy, Işın Beril Tetik | CC0 1.0 | `home.tv` |
| [freesound.org/s/417076](https://freesound.org/s/417076/) | Field recording bicycle bell recording with zoom h2n | Garuda1982 | CC0 1.0 | `vehicle.bicycle-bell` |
| [freesound.org/s/386437](https://freesound.org/s/386437/) | Water splash & drops 1 | giddster | CC0 1.0 | `water.drip` |
| [freesound.org/s/386440](https://freesound.org/s/386440/) | Water splash & drops 2 | giddster | CC0 1.0 | `water.drip` |
| [freesound.org/s/401346](https://freesound.org/s/401346/) | SFX_Steps_Gravel_Run.wav | GiocoSound | CC0 1.0 | `step.rail.run` |
| [freesound.org/s/421134](https://freesound.org/s/421134/) | Footstep_Metal_1.wav | GiocoSound | CC0 1.0 | `step.metal` |
| [freesound.org/s/421147](https://freesound.org/s/421147/) | Footstep_Metal_Crouch_1.wav | GiocoSound | CC0 1.0 | `step.metal` |
| [freesound.org/s/276938](https://freesound.org/s/276938/) | breaking_glass_mirror_Rode_NTG3.wav | gladkiy | CC0 1.0 | `crash.glass` |
| [freesound.org/s/322393](https://freesound.org/s/322393/) | Cup Stir Making Tea.wav | Glitchedtones | CC0 1.0 | `people.cafe` |
| [freesound.org/s/278121](https://freesound.org/s/278121/) | Plastic Bag 2 Crunch.wav | gmodeath | CC0 1.0 | `home.garbage-bag` |
| [freesound.org/s/278122](https://freesound.org/s/278122/) | Plastic Bag Crunch.wav | gmodeath | CC0 1.0 | `home.garbage-bag` |
| [freesound.org/s/194806](https://freesound.org/s/194806/) | Frying | Hannebu | CC0 1.0 | `home.fry` |
| [freesound.org/s/411526](https://freesound.org/s/411526/) | Car door open and close.wav | happy_boozer | CC0 1.0 | `vehicle.door-open` |
| [freesound.org/s/101733](https://freesound.org/s/101733/) | chopping_meat.wav | helenacm | CC0 1.0 | `impact.body` |
| [archive.org/details/aporee_63530_73112](https://archive.org/details/aporee_63530_73112) | Datça, Muğla, Türkiye - Mild surf on a concrete bank. | Heleste — ambientfeel.t.me | Public Domain Mark 1.0 | `water.quay` |
| [freesound.org/s/249922](https://freesound.org/s/249922/) | walking fast on stones | hintringer | CC0 1.0 | `impact.stone`, `step.rock` |
| [freesound.org/s/249931](https://freesound.org/s/249931/) | pressing a light toggle switch | hintringer | CC0 1.0 | `home.switch` |
| [freesound.org/s/426021](https://freesound.org/s/426021/) | Car Accident with Squeal and Crash | HoBoTrails | CC0 1.0 | `crash.medium` |
| [freesound.org/s/366205](https://freesound.org/s/366205/) | Spoon and Cup.wav | Holly6674 | CC0 1.0 | `home.tea-spoon`, `people.cafe` |
| [freesound.org/s/198952](https://freesound.org/s/198952/) | Airsoft GBB-r M4 | IlDucci | CC BY 3.0 | `weapon.empty`, `weapon.reload` |
| [freesound.org/s/96471](https://freesound.org/s/96471/) | pine door shut - light.wav | Imitatia Dei | CC0 1.0 | `home.door-close` |
| [freesound.org/s/328168](https://freesound.org/s/328168/) | Footsteps, Puddles, A.wav | InspectorJ | CC BY 3.0 | `step.water` |
| [freesound.org/s/346572](https://freesound.org/s/346572/) | Train Door Beep, B.wav | InspectorJ | CC BY 3.0 | `rail.door-chime` |
| [freesound.org/s/421022](https://freesound.org/s/421022/) | Running, Snow, A.wav | InspectorJ | CC BY 3.0 | `step.snow.run` |
| [inaturalist.org/observations/389264560](https://www.inaturalist.org/observations/389264560) | Spilopelia senegalensis (TR), sound 2109858 | Iyayla N. Gökyüzü | CC0 1.0 | `animal.dove` |
| [freesound.org/s/140727](https://freesound.org/s/140727/) | tinymortar.wav | j1987 | CC0 1.0 | `weapon.launcher` |
| [freesound.org/s/79391](https://freesound.org/s/79391/) | wood_hit.wav | j1987 | CC0 1.0 | `impact.wood` |
| [archive.org/details/aporee_67564_78214](https://archive.org/details/aporee_67564_78214) | Kadıköy Sahil Rıhtım Cad., Zabıta Karşısı, Kadıköy Merkez, Caferağa, 34710 Kadıköy/İstanbul, Türkei - Walk down from the ship into the distr | jakob.roth | Public Domain Mark 1.0 | `people.crowd` |
| [archive.org/details/aporee_67584_78236](https://archive.org/details/aporee_67584_78236) | Beyazıt Mh. Tacirler Sk. No:30 Kapalı Çarşı, Grand Bazaar, Beyazıt, 34126 Fatih/İstanbul, Türkei - Large bazaar, during the day, outside, sl | jakob.roth | Public Domain Mark 1.0 | `people.market` |
| [freesound.org/s/73260](https://freesound.org/s/73260/) | Rain on car roof.wav | jakobhandersen | CC0 1.0 | `weather.rain-roof` |
| [freesound.org/s/52063](https://freesound.org/s/52063/) | Barrelland2.wav | jobro | CC BY 3.0 | `crash.heavy`, `crash.medium` |
| [freesound.org/s/392997](https://freesound.org/s/392997/) | Explosion principal.wav | josecruz98 | CC0 1.0 | `weapon.explosion` |
| [freesound.org/s/361823](https://freesound.org/s/361823/) | Truck Door Open and Close | josepharaoh99 | CC0 1.0 | `vehicle.door-heavy` |
| [freesound.org/s/206007](https://freesound.org/s/206007/) | sw_MalibuOverheadLightSwitch.wav | jppi_Stu | CC BY 3.0 | `home.switch` |
| [freesound.org/s/321139](https://freesound.org/s/321139/) | Breaking glass | jsbarrett | CC0 1.0 | `crash.glass`, `crash.medium` |
| [freesound.org/s/108641](https://freesound.org/s/108641/) | Nearby explosion with debris.wav | juskiddink | CC BY 3.0 | `weapon.explosion` |
| [freesound.org/s/233044](https://freesound.org/s/233044/) | UTS-15 Shotgun with pump action 4takes.wav | klangfabrik | CC0 1.0 | `weapon.reload`, `weapon.shotgun` |
| [freesound.org/s/403643](https://freesound.org/s/403643/) | Wood_Bones_Break_Quick_Dry - 03.wav | LamaMakesMusic | CC0 1.0 | `crash.light` |
| [freesound.org/s/403644](https://freesound.org/s/403644/) | Wood_Bones_Break_Quick_Dry - 02.wav | LamaMakesMusic | CC0 1.0 | `crash.light` |
| [freesound.org/s/403646](https://freesound.org/s/403646/) | Wood_Bones_Break_Slow_Juicy - 02.ogg | LamaMakesMusic | CC0 1.0 | `crash.light` |
| [freesound.org/s/219303](https://freesound.org/s/219303/) | running on metal.wav | laurenmartin236 | CC0 1.0 | `step.metal.run` |
| [freesound.org/s/414848](https://freesound.org/s/414848/) | metal bang.mp3 | Link-Boy | CC0 1.0 | `crash.heavy`, `crash.medium` |
| [freesound.org/s/395918](https://freesound.org/s/395918/) | Cat purring | locontrario23 | CC0 1.0 | `animal.cat-purr` |
| [freesound.org/s/395920](https://freesound.org/s/395920/) | Closing door | locontrario23 | CC0 1.0 | `home.door-close` |
| [freesound.org/s/269004](https://freesound.org/s/269004/) | water splash 1.wav | lwdickens | CC0 1.0 | `body.splash`, `impact.water` |
| [freesound.org/s/269007](https://freesound.org/s/269007/) | water splash 6.wav | lwdickens | CC0 1.0 | `body.splash`, `impact.water` |
| [freesound.org/s/269008](https://freesound.org/s/269008/) | water splash 5.wav | lwdickens | CC0 1.0 | `impact.water` |
| [freesound.org/s/269009](https://freesound.org/s/269009/) | water splash 4.wav | lwdickens | CC0 1.0 | `impact.water` |
| [freesound.org/s/269010](https://freesound.org/s/269010/) | water splash 3.wav | lwdickens | CC0 1.0 | `body.splash`, `impact.water` |
| [freesound.org/s/207824](https://freesound.org/s/207824/) | Thump.wav | Macif | CC0 1.0 | `body.land` |
| [freesound.org/s/156969](https://freesound.org/s/156969/) | fountain | martats | CC0 1.0 | `water.fountain` |
| [inaturalist.org/observations/111177558](https://www.inaturalist.org/observations/111177558) | Gryllus campestris (CH), sound 390969 | Matteo Marcandella | CC BY 4.0 | `animal.crickets` |
| [freesound.org/s/231270](https://freesound.org/s/231270/) | (suddenly) flying pigeons in Istanbul.mp3 | melc91 | CC0 1.0 | `animal.pigeon-wings` |
| [freesound.org/s/243971](https://freesound.org/s/243971/) | Raindrops on asphalt.wav | Metzik | CC BY 3.0 | `weather.rain` |
| [freesound.org/s/340490](https://freesound.org/s/340490/) | Metal_Jar_Banging.wav | mickyman5000 | CC0 1.0 | `impact.metal` |
| [freesound.org/s/340496](https://freesound.org/s/340496/) | Metallic_Barrel_Hits_Various.wav | mickyman5000 | CC0 1.0 | `impact.metal` |
| [freesound.org/s/340533](https://freesound.org/s/340533/) | Metallic_Barrel_Hits_Various_2.wav | mickyman5000 | CC0 1.0 | `crash.light` |
| [freesound.org/s/400587](https://freesound.org/s/400587/) | Medium crowd cheering 01 | misjoc | CC0 1.0 | `ambience.cheer` |
| [freesound.org/s/400590](https://freesound.org/s/400590/) | Small crowd cheering | misjoc | CC0 1.0 | `ambience.cheer` |
| [freesound.org/s/353799](https://freesound.org/s/353799/) | Footsteps_6_Dirt_shoe.wav | monte32 | CC0 1.0 | `step.dirt` |
| [freesound.org/s/405114](https://freesound.org/s/405114/) | WoodType_1_Footstep_Sneakers.wav | monte32 | CC0 1.0 | `step.wood` |
| [freesound.org/s/431825](https://freesound.org/s/431825/) | Medium distance shotgun 1.wav | moosegravy | CC0 1.0 | `weapon.shotgun` |
| [freesound.org/s/369818](https://freesound.org/s/369818/) | Single Pistol Gunshot.wav | morganpurkis | CC0 1.0 | `weapon.pistol` |
| [freesound.org/s/371440](https://freesound.org/s/371440/) | Single Pistol Gunshot 2.wav | morganpurkis | CC0 1.0 | `weapon.pistol`, `weapon.smg` |
| [freesound.org/s/378563](https://freesound.org/s/378563/) | Single Gunshot 5.wav | morganpurkis | CC0 1.0 | `weapon.rifle` |
| [freesound.org/s/386845](https://freesound.org/s/386845/) | Single Gunshot 5.2.wav | morganpurkis | CC0 1.0 | `weapon.rifle`, `weapon.smg` |
| [freesound.org/s/388273](https://freesound.org/s/388273/) | Single Gunshot 6 HP.wav | morganpurkis | CC0 1.0 | `weapon.rifle` |
| [freesound.org/s/391180](https://freesound.org/s/391180/) | Single Gunshot 5.3.wav | morganpurkis | CC0 1.0 | `weapon.rifle` |
| [freesound.org/s/391328](https://freesound.org/s/391328/) | Single Pistol Gunshot 4.wav | morganpurkis | CC0 1.0 | `weapon.pistol`, `weapon.smg` |
| [freesound.org/s/392226](https://freesound.org/s/392226/) | Single Gunshot 6.2 HP.wav | morganpurkis | CC0 1.0 | `weapon.rifle`, `weapon.smg` |
| [freesound.org/s/392229](https://freesound.org/s/392229/) | Single Pistol Gunshot 3.3.wav | morganpurkis | CC0 1.0 | `weapon.pistol`, `weapon.smg` |
| [inaturalist.org/observations/44472130](https://www.inaturalist.org/observations/44472130) | Columba livia (GB), sound 80891 | mousekiro | CC0 1.0 | `animal.pigeon` |
| [freesound.org/s/120569](https://freesound.org/s/120569/) | hand punch.aif | mredig | CC BY 3.0 | `body.punch` |
| [freesound.org/s/426315](https://freesound.org/s/426315/) | Grass.wav | MTJohnson | CC0 1.0 | `step.grass.run` |
| [freesound.org/s/321841](https://freesound.org/s/321841/) | Footsteps_In_Sand 01.wav | n_audioman | CC BY 3.0 | `step.sand` |
| [freesound.org/s/321848](https://freesound.org/s/321848/) | Footsteps_In_Dirt 02.wav | n_audioman | CC BY 3.0 | `step.sand` |
| [freesound.org/s/414042](https://freesound.org/s/414042/) | cat meowing | nekoninja | CC0 1.0 | `animal.cat` |
| [freesound.org/s/200979](https://freesound.org/s/200979/) | Refridgerator hum.wav | NHumphrey | CC0 1.0 | `home.fridge` |
| [freesound.org/s/274471](https://freesound.org/s/274471/) | Dog Barking | nick121087 | CC0 1.0 | `animal.dog` |
| [freesound.org/s/330956](https://freesound.org/s/330956/) | Bicycle_Bell.wav | nikiforov5000 | CC0 1.0 | `vehicle.bicycle-bell` |
| [freesound.org/s/369981](https://freesound.org/s/369981/) | Stone dropping to ground_northern87 | northern87 | CC0 1.0 | `impact.stone` |
| [freesound.org/s/320139](https://freesound.org/s/320139/) | Drink Sip and Swallow | OwlStorm | CC0 1.0 | `home.drink` |
| [freesound.org/s/208689](https://freesound.org/s/208689/) | jacket zipping and rustling | Ownederd | CC0 1.0 | `body.cloth`, `body.jump`, `body.land` |
| [freesound.org/s/346299](https://freesound.org/s/346299/) | Car Crash_EXT.wav | PauliusI | CC0 1.0 | `crash.medium` |
| [freesound.org/s/346300](https://freesound.org/s/346300/) | Car Crash_INT.wav | PauliusI | CC0 1.0 | `crash.medium` |
| [archive.org/details/aporee_58331_66914](https://archive.org/details/aporee_58331_66914) | PUHU Otel, Kadıköy, İstanbul, Turkey - 922 AB sunday morning atmosphere | Piotrek Zyla | Public Domain Mark 1.0 | `ambience.traffic`, `animal.gull`, `animal.gull-laugh` |
| [archive.org/details/aporee_58333_66916](https://archive.org/details/aporee_58333_66916) | Karakolhane, Kadıköy, İstanbul, Turkey - 920b Walk on Kadıköy | Piotrek Zyla | Public Domain Mark 1.0 | `people.crowd` |
| [archive.org/details/aporee_70563_82275](https://archive.org/details/aporee_70563_82275) | On the beach, Antalya, Turkey - 1225 XY Waves at evening on empty beach | Piotrek Zyla | Public Domain Mark 1.0 | `ambience.surf` |
| [archive.org/details/aporee_70593_82323](https://archive.org/details/aporee_70593_82323) | Old Town, Antalya, Turkey - 1229 Soundscape from a terrace restaurant | Piotrek Zyla | Public Domain Mark 1.0 | `people.cafe` |
| [inaturalist.org/observations/221492253](https://www.inaturalist.org/observations/221492253) | Corvus cornix (GR), sound 1084684 | psammead | CC0 1.0 | `animal.crow` |
| [freesound.org/s/60006](https://freesound.org/s/60006/) | Swoosh Metal Rod Swing Sound made with Bamboo Stick | qubodup | CC0 1.0 | `weapon.melee` |
| [freesound.org/s/60007](https://freesound.org/s/60007/) | Swipe Whoosh | qubodup | CC0 1.0 | `weapon.melee` |
| [freesound.org/s/60013](https://freesound.org/s/60013/) | Clean Whoosh Sound | qubodup | CC0 1.0 | `weapon.launcher`, `weapon.melee` |
| [freesound.org/s/60030](https://freesound.org/s/60030/) | Swosh / Whoosh / Air Cut | qubodup | CC0 1.0 | `weapon.melee` |
| [freesound.org/s/273647](https://freesound.org/s/273647/) | Glass Bottle Shatter.wav | qyxs | CC0 1.0 | `crash.glass` |
| [freesound.org/s/382911](https://freesound.org/s/382911/) | Pouring Drink Sound Effect by Rea.mp3 | reasanka | CC0 1.0 | `home.pour` |
| [freesound.org/s/321143](https://freesound.org/s/321143/) | Concrete and Glass breaking in dumpster | rodincoil | CC0 1.0 | `crash.heavy` |
| [inaturalist.org/observations/93034264](https://www.inaturalist.org/observations/93034264) | Columba livia (MX), sound 299294 | Rodolfo Salinas Villarreal | CC BY 4.0 | `animal.pigeon` |
| [freesound.org/s/316922](https://freesound.org/s/316922/) | Footsteps Running Away Fading 2 | Rudmer_Rotteveel | CC0 1.0 | `step.asphalt.run` |
| [freesound.org/s/316924](https://freesound.org/s/316924/) | Footsteps Running Away Fading | Rudmer_Rotteveel | CC0 1.0 | `step.asphalt.run` |
| [freesound.org/s/50698](https://freesound.org/s/50698/) | Car Door Porter Closing Muffled.wav | RutgerMuller | CC0 1.0 | `vehicle.door-heavy` |
| [freesound.org/s/402189](https://freesound.org/s/402189/) | Live Swoosh_07.wav | s-cheremisinov | CC0 1.0 | `weapon.thrown` |
| [freesound.org/s/402236](https://freesound.org/s/402236/) | Live Swoosh_31.wav | s-cheremisinov | CC0 1.0 | `weapon.thrown` |
| [freesound.org/s/402262](https://freesound.org/s/402262/) | Live Swoosh_28.wav | s-cheremisinov | CC0 1.0 | `weapon.thrown` |
| [inaturalist.org/observations/355990441](https://www.inaturalist.org/observations/355990441) | Larus michahellis (IT), sound 1908374 | S.R. | CC BY 4.0 | `animal.gull-laugh` |
| [freesound.org/s/97892](https://freesound.org/s/97892/) | meow_cat.wav | sagetyrtle | CC0 1.0 | `animal.cat` |
| [freesound.org/s/426734](https://freesound.org/s/426734/) | DOOR CLOSING - 1 | SamuelGremaud | CC0 1.0 | `home.door-close` |
| [inaturalist.org/observations/159169559](https://www.inaturalist.org/observations/159169559) | Passer domesticus (GB), sound 677176 | Sarah Adamson | CC0 1.0 | `animal.sparrow` |
| [freesound.org/s/177959](https://freesound.org/s/177959/) | CrashingMetalAndGlass.wav | Sclolex | CC0 1.0 | `crash.heavy` |
| [freesound.org/s/395282](https://freesound.org/s/395282/) | wood knocking | Sejebel | CC0 1.0 | `impact.wood` |
| [freesound.org/s/207387](https://freesound.org/s/207387/) | pigeon_take_off | sinewave1kHz | CC0 1.0 | `animal.pigeon-wings` |
| [freesound.org/s/136629](https://freesound.org/s/136629/) | crashing.wav | smmassuda | CC0 1.0 | `crash.heavy` |
| [freesound.org/s/166703](https://freesound.org/s/166703/) | sea gulls.wav | Snapper4298 | CC0 1.0 | `animal.gull-laugh` |
| [freesound.org/s/150981](https://freesound.org/s/150981/) | caralarm.wav | soundingoffagain | CC0 1.0 | `vehicle.alarm` |
| [freesound.org/s/209742](https://freesound.org/s/209742/) | 20131204_Construction Area II_Zoom_H2nXY.wav | Soundscape_Leuphana | CC0 1.0 | `people.construction` |
| [freesound.org/s/209800](https://freesound.org/s/209800/) | 20131204_Hammering Construction_ZoomH2XY.wav | Soundscape_Leuphana | CC0 1.0 | `people.construction` |
| [freesound.org/s/209801](https://freesound.org/s/209801/) | 20131204_Construction Work_ZoomH2nXY.wav | Soundscape_Leuphana | CC0 1.0 | `people.construction` |
| [freesound.org/s/210270](https://freesound.org/s/210270/) | 20131210_Small bike bell_ZoomH2nXY.wav | Soundscape_Leuphana | CC0 1.0 | `vehicle.bicycle-bell` |
| [freesound.org/s/170505](https://freesound.org/s/170505/) | Footsteps, Tile, Male Sneakers, Fast Pace.wav | SpliceSound | CC0 1.0 | `step.tile.run` |
| [freesound.org/s/404923](https://freesound.org/s/404923/) | breaking glass with feet.wav | squidge316 | CC0 1.0 | `crash.medium` |
| [inaturalist.org/observations/97892664](https://www.inaturalist.org/observations/97892664) | Corvus cornix (GB), sound 315291 | Steve Lawson | CC BY 4.0 | `animal.crow` |
| [freesound.org/s/48248](https://freesound.org/s/48248/) | footstepswetgrass.WAV | stomachache | CC0 1.0 | `step.grass` |
| [freesound.org/s/420867](https://freesound.org/s/420867/) | pouring water in glass cup.wav | swordofkings128 | CC0 1.0 | `home.pour` |
| [freesound.org/s/423493](https://freesound.org/s/423493/) | pouring water 4.wav | swordofkings128 | CC0 1.0 | `home.pour` |
| [archive.org/details/aporee_46349_52651](https://archive.org/details/aporee_46349_52651) | Çıralı, Turkey - Çıralı Thunderstorm | Sylvia Shale | CC BY 3.0 | `weather.thunder` |
| [inaturalist.org/observations/26363815](https://www.inaturalist.org/observations/26363815) | Columba livia (US), sound 40508 | Thomas Koffel | CC BY 4.0 | `animal.pigeon` |
| [freesound.org/s/420716](https://freesound.org/s/420716/) | ship horn very close | tierrafilm@gmail.com | CC0 1.0 | `horn.ferry` |
| [freesound.org/s/170962](https://freesound.org/s/170962/) | Metal Tool Drag1.aif | timgormly | CC BY 3.0 | `crash.scrape` |
| [freesound.org/s/406664](https://freesound.org/s/406664/) | Head dunk into bathtub_deeper water splash.wav | tlcolbe | CC0 1.0 | `body.splash` |
| [freesound.org/s/406665](https://freesound.org/s/406665/) | Head dunk into bathtub_big water splash.wav | tlcolbe | CC0 1.0 | `body.splash` |
| [freesound.org/s/406717](https://freesound.org/s/406717/) | Tea Cups Clinking_medium.wav | tlcolbe | CC0 1.0 | `people.cafe` |
| [freesound.org/s/406722](https://freesound.org/s/406722/) | Tea Cups Clinking_softer.wav | tlcolbe | CC0 1.0 | `people.cafe` |
| [freesound.org/s/361414](https://freesound.org/s/361414/) | 160928_0049 wind.wav | toiletrolltube | CC0 1.0 | `ambience.tower-wind` |
| [freesound.org/s/362433](https://freesound.org/s/362433/) | 161010_0108 hammering.wav | toiletrolltube | CC0 1.0 | `people.construction` |
| [freesound.org/s/432163](https://freesound.org/s/432163/) | June Thunder 180601_1418 (2).wav | toiletrolltube | CC0 1.0 | `weather.thunder` |
| [freesound.org/s/389658](https://freesound.org/s/389658/) | Footsteps; running; wood; sneakers; consistently close.wav | TylerAM | CC0 1.0 | `step.wood.run` |
| [freesound.org/s/266151](https://freesound.org/s/266151/) | dooropenshut.wav | vacuumfan7072 | CC0 1.0 | `home.door-close`, `home.door-open` |
| [freesound.org/s/265623](https://freesound.org/s/265623/) | oil barrel explosion.wav | Veiler | CC0 1.0 | `crash.heavy`, `weapon.explosion` |
| [freesound.org/s/50053](https://freesound.org/s/50053/) | rain_session_thunder1_2006.wav | vibe_crc | CC0 1.0 | `weather.thunder` |
| [freesound.org/s/50059](https://freesound.org/s/50059/) | rain_session_14sec_2006.wav | vibe_crc | CC0 1.0 | `weather.rain` |
| [freesound.org/s/50623](https://freesound.org/s/50623/) | water_splash_10shots.wav | vibe_crc | CC0 1.0 | `water.splash` |
| [freesound.org/s/257700](https://freesound.org/s/257700/) | RUNNING 1.wav | vmgraw | CC0 1.0 | `step.cobble.run` |
| [freesound.org/s/244394](https://freesound.org/s/244394/) | Bang/Explosion Metallic | Werra | CC0 1.0 | `crash.heavy`, `weapon.explosion`, `weapon.launcher` |
| [freesound.org/s/418853](https://freesound.org/s/418853/) | clean wet gulps.wav | Wizage | CC0 1.0 | `home.drink` |
| [freesound.org/s/319225](https://freesound.org/s/319225/) | Running Dirt Tennis Shoes.wav | worthahep88 | CC0 1.0 | `impact.dirt`, `step.dirt.run` |
| [freesound.org/s/406110](https://freesound.org/s/406110/) | Generator.wav | Yin_Yang_Jake007 | CC0 1.0 | `ambience.generator` |
| [freesound.org/s/349137](https://freesound.org/s/349137/) | Tilt Train Door Close 2B | Yoyodaman234 | CC0 1.0 | `vehicle.bus-door` |
| [freesound.org/s/349139](https://freesound.org/s/349139/) | Tilt Train Door Open 3A | Yoyodaman234 | CC0 1.0 | `vehicle.bus-door` |
| [freesound.org/s/349140](https://freesound.org/s/349140/) | Tilt Train Door Open 2B | Yoyodaman234 | CC0 1.0 | `vehicle.bus-door` |
| [freesound.org/s/205749](https://freesound.org/s/205749/) | footsteps staircase carpet | Yuval | CC0 1.0 | `step.carpet` |
| [inaturalist.org/observations/336028827](https://www.inaturalist.org/observations/336028827) | Passer domesticus (TR), sound 1749676 | zm77 | CC BY 4.0 | `animal.sparrow` |

<!-- end of recordings -->
