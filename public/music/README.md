# music: recordings for the radio

Only recordings: nothing here is composed by code. Every piece is CC0, in the public domain (work and recording) or CC BY 3.0/4.0, read on its own page on the day in the table; the artists stand in [`docs/LICENSES.md`](../../docs/LICENSES.md) and on the page "Künye" of the game.
MP3, 44.1 kHz, joint stereo 96 kbit/s (shellac: mono, 64 kbit/s), -16 LUFS, true peak below -1.5 dB. All were cut, some faded out early, wide orchestral pieces pressed a little. The files are streamed while a station plays them; at the start of the game nothing of this is loaded.

`sign-<station>.mp3`: the twelve seconds between two songs, under the presenter. `on`: `<station>`, `<station>:sign`, `<station>:night` (special hours), `place:<name>` (music outside the radio).

```mermaid
flowchart LR
  P[tools/music/pieces.json] --> B[tools/music/build.py<br/>licence, cut, -16 LUFS] --> M[*.mp3] --> S[station player<br/>one audio element]
  B --> R[content/radio/id/records.ts<br/>kit/music/place-records.ts] --> S
  B --> L[docs/LICENSES.md] --> K[Künye]
```

<!-- pieces: written by tools/music/build.py -->

| File | Title | Artist | Plays on | Source | Licence | Looked at |
| --- | --- | --- | --- | --- | --- | --- |
| `desert-wind.mp3` | Desert Wind | Mr Smith | anatolian-rock | https://freemusicarchive.org/music/mr-smith/guitarista/desert-wind/ | CC BY 4.0 | 2026-12-28 |
| `western-showdown.mp3` | Western ShowDown | HoliznaCC0 | anatolian-rock | https://freemusicarchive.org/music/holiznacc0/left-overs/western-showdown/ | CC0 1.0 | 2026-12-28 |
| `eleven-mph.mp3` | 11 MPH | Beat Mekanik (JMHBM) | anatolian-rock | https://freemusicarchive.org/music/beat-mekanik/single/11-mph/ | CC BY 4.0 | 2026-12-28 |
| `bathed-in-fine-dust.mp3` | Bathed in Fine Dust | Andy G. Cohen | anatolian-rock, night-ferry | https://freemusicarchive.org/music/Andy_G_Cohen/MUL__DIV_1198/Andy_G_Cohen_-_MULDIV_-_07_-_Bathed_in_Fine_Dust/ | CC BY 4.0 | 2026-12-28 |
| `sundown-in-twang-town.mp3` | Sundown In Twang Town | Mr Smith | anatolian-rock | https://freemusicarchive.org/music/mr-smith/guitarista/sundown-in-twang-town/ | CC BY 4.0 | 2026-12-28 |
| `only-our-footsteps.mp3` | Only Our Footsteps in the Sand | Mid-Air Machine | anatolian-rock | https://freemusicarchive.org/music/Ask%20Again/everywhere-outside-world-fusion-1/only-our-footsteps-in-the-sand/ | CC BY 4.0 | 2026-12-28 |
| `storia-di-archi.mp3` | Storia di Archi | Beat Mekanik (JMHBM) | arabesque-heart | https://freemusicarchive.org/music/beat-mekanik/single/storia-di-archi/ | CC BY 4.0 | 2026-12-28 |
| `aases-death.mp3` | Åse’nin Ölümü (Peer Gynt) | Edvard Grieg (Musopen) | arabesque-heart, classical-istanbul | https://archive.org/details/MusopenCollectionAsFlac | Public Domain Mark 1.0 | 2026-12-28 |
| `borodin-nocturne.mp3` | Noktürn (Yaylı Dörtlü No. 2) | Aleksandr Borodin (Musopen) | arabesque-heart, classical-istanbul | https://archive.org/details/MusopenCollectionAsFlac | Public Domain Mark 1.0 | 2026-12-28 |
| `saza-niye-gelmedin.mp3` | Saza Niye Gelmedin | Turku, Nomads of the Silk Road | arabesque-heart, place:fasil | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/07_-Saza_Niye_Glemedin/ | CC BY 4.0 | 2026-12-28 |
| `eastern-thought.mp3` | Eastern Thought | Kevin MacLeod | arabesque-heart | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100682 | CC BY 4.0 | 2026-12-28 |
| `macka-yollari.mp3` | Maçka Yolları | Turku, Nomads of the Silk Road | black-sea-storm | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/15_-Macka_Yollari/ | CC BY 4.0 | 2026-12-28 |
| `galway.mp3` | Galway | Kevin MacLeod | black-sea-storm | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700016 | CC BY 4.0 | 2026-12-28 |
| `as-the-crow-flies.mp3` | As The Crow Flies | Axletree | black-sea-storm | https://freemusicarchive.org/music/Axletree/Seed_EP/Axletree_-_03_-_As_The_Crow_Flies/ | CC BY 4.0 | 2026-12-28 |
| `andy-and-kira.mp3` | Andy and Kira 5 | Kira Daly | black-sea-storm | https://freemusicarchive.org/music/kira-daly/single/andy-and-kira-5mp3/ | CC BY 4.0 | 2026-12-28 |
| `celtic-heart.mp3` | Celtic Heart | Kira Daly | black-sea-storm | https://freemusicarchive.org/music/kira-daly/single/celtic-heart/ | CC BY 4.0 | 2026-12-28 |
| `enthusiast.mp3` | Enthusiast | Tours | bosphorus-pop | https://freemusicarchive.org/music/Tours/Enthusiast/Tours_-_Enthusiast/ | CC BY 3.0 | 2026-12-28 |
| `something-elated.mp3` | Something Elated | Broke For Free | bosphorus-pop, rap-kule | https://freemusicarchive.org/music/Broke_For_Free/Something_EP/Broke_For_Free_-_Something_EP_-_05_Something_Elated/ | CC BY 3.0 | 2026-12-28 |
| `flashy.mp3` | Flashy | Beat Mekanik (JMHBM) | bosphorus-pop, club-karakoy | https://freemusicarchive.org/music/beat-mekanik/single/flashy/ | CC BY 4.0 | 2026-12-28 |
| `do-the-pump.mp3` | Do the Pump | MrJuan | bosphorus-pop | https://freemusicarchive.org/music/MrJuan/12_O_Clock/04_-_MrJuan_-_Do_the_Pump_1854/ | CC BY 3.0 | 2026-12-28 |
| `escapada.mp3` | Escapada | Beat Mekanik (JMHBM) | bosphorus-pop | https://freemusicarchive.org/music/beat-mekanik/single/escapada/ | CC BY 4.0 | 2026-12-28 |
| `cumbia-chicana.mp3` | Cumbia Chicana | MrJuan | bosphorus-pop | https://freemusicarchive.org/music/MrJuan/King_Kong_Man/MrJuan_-_King_Kong_Man_-_04_-_Cumbia_Chicana/ | CC BY 3.0 | 2026-12-28 |
| `uskudara-gider-iken.mp3` | Üsküdar’a Gider İken | Turku, Nomads of the Silk Road | classical-istanbul, place:fasil | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/01_-Uskudara_Gideriken/ | CC BY 4.0 | 2026-12-28 |
| `steppes-of-central-asia.mp3` | Orta Asya Bozkırlarında | Aleksandr Borodin (Musopen) | classical-istanbul | https://archive.org/details/MusopenCollectionAsFlac | Public Domain Mark 1.0 | 2026-12-28 |
| `anitras-dance.mp3` | Anitra’nın Dansı (Peer Gynt) | Edvard Grieg (Musopen) | classical-istanbul | https://archive.org/details/MusopenCollectionAsFlac | Public Domain Mark 1.0 | 2026-12-28 |
| `mountain-king.mp3` | Dağ Kralının Sarayında (Peer Gynt) | Edvard Grieg (Musopen) | classical-istanbul | https://archive.org/details/MusopenCollectionAsFlac | Public Domain Mark 1.0 | 2026-12-28 |
| `morning-mood.mp3` | Sabah (Peer Gynt) | Edvard Grieg (Musopen) | classical-istanbul | https://archive.org/details/MusopenCollectionAsFlac | Public Domain Mark 1.0 | 2026-12-28 |
| `disco-high.mp3` | Disco High | UltraCat | club-karakoy | https://freemusicarchive.org/music/UltraCat/Disco_High/ultracat_-_01_-_disco_high/ | CC BY 3.0 | 2026-12-28 |
| `new-touch.mp3` | New Touch | Airglow | club-karakoy | https://freemusicarchive.org/music/Airglow/Memory_Bank/AIRGLOW_-_Memory_Bank_-_07_New_Touch/ | CC BY 4.0 | 2026-12-28 |
| `retro-synths.mp3` | Retro Synths | HoliznaCC0 | club-karakoy | https://freemusicarchive.org/music/holiznacc0/power-pop/retro-synths/ | CC0 1.0 | 2026-12-28 |
| `drive-fast.mp3` | Drive Fast | Three Chain Links | club-karakoy | https://freemusicarchive.org/music/Three_Chain_Links/The_Happiest_Days_Of_Our_Lives/Three_Chain_Links_-_02_-_Drive_Fast/ | CC BY 4.0 | 2026-12-28 |
| `misket.mp3` | Misket | Turku, Nomads of the Silk Road | folk-road, place:street-band | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/06_-Misket/ | CC BY 4.0 | 2026-12-28 |
| `agri-dagindan-uctum.mp3` | Ağrı Dağından Uçtum | Turku, Nomads of the Silk Road | folk-road, arabesque-heart | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/02_-Agri_Dagindan_Uctum/ | CC BY 4.0 | 2026-12-28 |
| `fidayda.mp3` | Fidayda | Turku, Nomads of the Silk Road | folk-road | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Nomads_of_the_Silk_Road/02_Fidayda/ | CC BY 4.0 | 2026-12-28 |
| `sut-ictim-dilim-yandi.mp3` | Süt İçtim Dilim Yandı | Turku, Nomads of the Silk Road | folk-road | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Nomads_of_the_Silk_Road/11_-Sut_Ictim_Dilim_Yandi/ | CC BY 4.0 | 2026-12-28 |
| `harmandali.mp3` | Harmandalı | Turku, Nomads of the Silk Road | folk-road, place:street-band | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/12_-Harman_Dali/ | CC BY 4.0 | 2026-12-28 |
| `aman-avci-vurma-beni.mp3` | Aman Avcı Vurma Beni | Turku, Nomads of the Silk Road | folk-road | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/13_-Aman_Avci_Vurma_Mani/ | CC BY 4.0 | 2026-12-28 |
| `sailing-away.mp3` | Sailing Away | HoliznaCC0 | jazz-galata | https://freemusicarchive.org/music/holiznacc0/orphaned-media-pt-2/sailing-away/ | CC0 1.0 | 2026-12-28 |
| `swing-party.mp3` | Swing Party | Beat Mekanik (JMHBM) | jazz-galata | https://freemusicarchive.org/music/beat-mekanik/single/swing-party-1/ | CC BY 4.0 | 2026-12-28 |
| `the-urban-gentry.mp3` | The Urban Gentry | Beat Mekanik (JMHBM) | jazz-galata | https://freemusicarchive.org/music/beat-mekanik/single/the-urban-gentry/ | CC BY 4.0 | 2026-12-28 |
| `swingin-richards.mp3` | Swingin' Richards | HoliznaCC0 | jazz-galata | https://freemusicarchive.org/music/holiznacc0/orphaned-media/swingin-richards/ | CC0 1.0 | 2026-12-28 |
| `night-on-the-docks.mp3` | Night on the Docks - Sax | Kevin MacLeod | jazz-galata | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100137 | CC BY 4.0 | 2026-12-28 |
| `oriental-bossa.mp3` | Oriental Bossa | John Bartmann | jazz-galata, bosphorus-pop | https://freemusicarchive.org/music/John_Bartmann/chinese-valentine/oriental-bossa/ | CC0 1.0 | 2026-12-28 |
| `someone-elses-memories.mp3` | Someone Else's Memories | Revolution Void | jazz-galata, rap-kule | https://freemusicarchive.org/music/Revolution_Void/The_Politics_of_Desire/revolution_void_-_03_-_someone_elses_memories/ | CC BY 3.0 | 2026-12-28 |
| `night-owl.mp3` | Night Owl | Broke For Free | night-ferry | https://freemusicarchive.org/music/Broke_For_Free/Directionless_EP/Broke_For_Free_-_Directionless_EP_-_01_Night_Owl/ | CC BY 3.0 | 2026-12-28 |
| `one-night-in-france.mp3` | One Night In France | HoliznaCC0 | night-ferry | https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/one-night-in-france-lofi-nostalgic-chill/ | CC0 1.0 | 2026-12-28 |
| `when-time-called-me-darling.mp3` | When Time Called Me Darling | HoliznaCC0 | night-ferry, rap-kule | https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/when-time-called-me-darling-lofi-relaxing-chill/ | CC0 1.0 | 2026-12-28 |
| `tokyo-sunset.mp3` | Tokyo Sunset | HoliznaCC0 | night-ferry, news-34 | https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/tokyo-sunset-lofi-peaceful-soft/ | CC0 1.0 | 2026-12-28 |
| `warmer.mp3` | Warmer | Andy G. Cohen | night-ferry, news-34 | https://freemusicarchive.org/music/Andy_G_Cohen/MUL__DIV_1198/Andy_G_Cohen_-_MULDIV_-_10_-_Warmer/ | CC BY 4.0 | 2026-12-28 |
| `land-legs.mp3` | Land Legs | Andy G. Cohen | night-ferry, news-34 | https://freemusicarchive.org/music/Andy_G_Cohen/MUL__DIV_1198/Andy_G_Cohen_-_MULDIV_-_02_-_Land_Legs/ | CC BY 4.0 | 2026-12-28 |
| `fater-lee.mp3` | Fater Lee | Black Ant | rap-kule | https://freemusicarchive.org/music/Black_Ant/Free_Beats_Sel_3/Fater_Lee/ | CC BY 3.0 | 2026-12-28 |
| `city-line.mp3` | City Line | Beat Mekanik (JMHBM) | rap-kule | https://freemusicarchive.org/music/beat-mekanik/single/city-line/ | CC BY 4.0 | 2026-12-28 |
| `heavyweights.mp3` | Heavyweights | Beat Mekanik (JMHBM) | rap-kule | https://freemusicarchive.org/music/beat-mekanik/single/heavyweights/ | CC BY 4.0 | 2026-12-28 |
| `living-in-reverse.mp3` | Living In Reverse | Broke For Free | rap-kule | https://freemusicarchive.org/music/Broke_For_Free/Slam_Funk/Broke_For_Free_-_Slam_Funk_-_08_Living_In_Reverse/ | CC BY 3.0 | 2026-12-28 |
| `how-exciting.mp3` | How Exciting | Revolution Void | rap-kule, club-karakoy | https://freemusicarchive.org/music/Revolution_Void/The_Politics_of_Desire/revolution_void_-_07_-_how_exciting/ | CC BY 3.0 | 2026-12-28 |
| `balkan-gypsy-party.mp3` | Balkan Gypsy Party | John Bartmann | roman-party | https://freemusicarchive.org/music/John_Bartmann/Public_Domain_Soundtrack_Music_Album_One/balkan-gypsy-party/ | CC0 1.0 | 2026-12-28 |
| `bouncy-gypsy-beats.mp3` | Bouncy Gypsy Beats | John Bartmann | roman-party | https://freemusicarchive.org/music/John_Bartmann/Public_Domain_Soundtrack_Music_Album_One/bouncy-gypsy-beats/ | CC0 1.0 | 2026-12-28 |
| `rampi-rampi.mp3` | Rampi Rampi | Turku, Nomads of the Silk Road | roman-party, place:wedding | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/05_-Rampi_Rampi/ | CC BY 4.0 | 2026-12-28 |
| `ah-bir-atas-ver.mp3` | Ah Bir Ataş Ver | Turku, Nomads of the Silk Road | roman-party, place:fasil | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/11_-Ah_Bir_Atas_Ver/ | CC BY 4.0 | 2026-12-28 |
| `lachaim.mp3` | Lachaim | Kevin MacLeod | roman-party, black-sea-storm | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100412 | CC BY 4.0 | 2026-12-28 |
| `drum-solo.mp3` | Drum Solo | Turku, Nomads of the Silk Road | roman-party, place:wedding | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/09_-Drum_Solo/ | CC BY 4.0 | 2026-12-28 |
| `slow-lights.mp3` | Slow Lights | Lee Rosevere | news-34 | https://freemusicarchive.org/music/lee-rosevere/music-for-podcasts-ambient/slow-lights/ | CC BY 4.0 | 2026-12-28 |
| `walkup.mp3` | 4th Ave. Walkup | Lee Rosevere | news-34 | https://freemusicarchive.org/music/lee-rosevere/music-for-podcasts-playful/4th-ave-walkup/ | CC BY 4.0 | 2026-12-28 |
| `variations-on-a-kurdish-theme.mp3` | Variations On A Kurdish Theme | Turku, Nomads of the Silk Road | place:oud | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Nomads_of_the_Silk_Road/09_Variations_On_A_Kurdish_Theme/ | CC BY 4.0 | 2026-12-28 |
| `iptila-yi-derd-i-ask.mp3` | İptilâ-yı Derd-i Aşkın | Karekin Proodian ve arkadaşları | classical-istanbul:night, place:gramophone | https://archive.org/details/loc-jukebox-20792-iftilahy-derdi-ashkin | Public Domain Mark 1.0 | 2026-12-25 |
| `ciftetelli-gazel.mp3` | Çiftetelli Gazel | Kemanî Minas | classical-istanbul:night, place:gramophone | https://archive.org/details/loc-jukebox-20795-chifta-telly-gazel | Public Domain Mark 1.0 | 2026-12-25 |
| `memo.mp3` | Memo | Kemanî Minas | classical-istanbul:night, place:gramophone | https://archive.org/details/loc-jukebox-20794-memo | Public Domain Mark 1.0 | 2026-12-25 |
| `sign-anatolian-rock.mp3` | High Noon I | Mr Smith | anatolian-rock:sign | https://freemusicarchive.org/music/mr-smith/fever-dreams-1/high-noon-i/ | CC BY 4.0 | 2026-12-28 |
| `sign-arabesque-heart.mp3` | Wounded | Kevin MacLeod | arabesque-heart:sign | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100586 | CC BY 4.0 | 2026-12-28 |
| `sign-black-sea-storm.mp3` | The Newfie | Mr Smith | black-sea-storm:sign | https://freemusicarchive.org/music/mr-smith/a-new-roar/the-newfie/ | CC BY 4.0 | 2026-12-28 |
| `sign-bosphorus-pop.mp3` | Happy Whistle Beatbox Rhythms | John Bartmann | bosphorus-pop:sign | https://freemusicarchive.org/music/John_Bartmann/beachy-beatbox-ukulele-music/happy-whistle-beatbox-rhythms/ | CC0 1.0 | 2026-12-28 |
| `sign-classical-istanbul.mp3` | Figaro’nun Düğünü, Uvertür | Wolfgang Amadeus Mozart (Musopen) | classical-istanbul:sign | https://archive.org/details/MusopenCollectionAsFlac | Public Domain Mark 1.0 | 2026-12-28 |
| `sign-club-karakoy.mp3` | Delorean Takes Flight | John Bartmann | club-karakoy:sign | https://freemusicarchive.org/music/John_Bartmann/retro-boogie/delorean-takes-flight/ | CC BY 4.0 | 2026-12-28 |
| `sign-folk-road.mp3` | Harmandalı | Turku, Nomads of the Silk Road | folk-road:sign | https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/12_-Harman_Dali/ | CC BY 4.0 | 2026-12-28 |
| `sign-jazz-galata.mp3` | George Street Shuffle | Kevin MacLeod | jazz-galata:sign | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300035 | CC BY 4.0 | 2026-12-28 |
| `sign-night-ferry.mp3` | Still Life | HoliznaCC0 | night-ferry:sign | https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/still-life-lofi-chill-nostalgic/ | CC0 1.0 | 2026-12-28 |
| `sign-rap-kule.mp3` | Homies | Beat Mekanik (JMHBM) | rap-kule:sign | https://freemusicarchive.org/music/beat-mekanik/single/homies-1/ | CC BY 4.0 | 2026-12-28 |
| `sign-roman-party.mp3` | Robot Gypsy Jazz | John Bartmann | roman-party:sign | https://freemusicarchive.org/music/John_Bartmann/Public_Domain_Soundtrack_Music_Album_One/robot-gypsy-jazz/ | CC0 1.0 | 2026-12-28 |
| `sign-news-34.mp3` | News Theme | Kevin MacLeod | news-34:sign | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100544 | CC BY 4.0 | 2026-12-28 |

<!-- end of pieces -->
