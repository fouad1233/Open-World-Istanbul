# music — real recordings for the radio

Every piece is CC0 or carries the Public Domain Mark on its own page; the 1916-1921 records are also past the 100 years of US protection. The files are streamed while a station plays them, never loaded at the start. `bank.bin` holds single notes of real instruments (see `tools/music`).

```mermaid
flowchart LR
  P[tools/music/pieces.json] --> B[tools/music/build.py<br/>licence, cut, -16 LUFS] --> M[*.mp3] --> S[station player<br/>one audio element]
  B --> R[content/radio/id/records.ts] --> S
```

| File | Title | Artist | Year | Source | Licence | Accessed |
| --- | --- | --- | --- | --- | --- | --- |
| `carolina-shout.mp3` | Carolina Shout | James P. Johnson | 1921 | https://archive.org/details/JV-230-1921-QmXkoUs7tLhNTWr8orLGymit2Ht6Y3Jf677hsrgvNEoEVM.mp3 | CC0 1.0 | 2026-12-25 |
| `harlem-strut.mp3` | The Harlem Strut | James P. Johnson | 1921 | https://archive.org/details/JV-161-1921-QmP7N9PxNXHP7yYLp8dBhhGnthGD9UfCxxvLPWPreG2V4M.mp3 | CC0 1.0 | 2026-12-25 |
| `jazz-slower.mp3` | Jazz, Slower | Pro Sensory | - | https://opengameart.org/content/jazz-slower | CC0 1.0 | 2026-12-25 |
| `one-step-at-a-time.mp3` | One Step at a Time | Pro Sensory | - | https://opengameart.org/content/one-step-at-a-time | CC0 1.0 | 2026-12-25 |
| `red-moon.mp3` | Red Moon | Pro Sensory | - | https://opengameart.org/content/red-moon | CC0 1.0 | 2026-12-25 |
| `midnight-cruiser.mp3` | Midnight Cruiser | Zane Little Music | - | https://opengameart.org/content/midnight-cruiser | CC0 1.0 | 2026-12-25 |
| `drowning.mp3` | Drowning in your smile | Loyalty Freak Music | - | https://archive.org/details/loyalty-freak-music-lofi-ambient-songs | CC0 1.0 | 2026-12-25 |
| `dancing.mp3` | Dancing in the street | Loyalty Freak Music | - | https://archive.org/details/loyalty-freak-music-lofi-ambient-songs | CC0 1.0 | 2026-12-25 |
| `hope-you-are-happy.mp3` | I Hope You're Happy | Loyalty Freak Music | - | https://archive.org/details/loyalty-freak-music-lofi-ambient-songs | CC0 1.0 | 2026-12-25 |
| `floating-temple.mp3` | Floating Temple | Monplaisir | - | https://archive.org/details/Monplaisir-RelaxingUkulele | CC0 1.0 | 2026-12-25 |
| `roller-fever.mp3` | Roller Fever | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-ROLLERDISCODANCEDANCE | CC0 1.0 | 2026-12-25 |
| `dance-robot.mp3` | Dance Robot Activate | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-ROLLERDISCODANCEDANCE | CC0 1.0 | 2026-12-25 |
| `on-fire.mp3` | I'm on Fire | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-ROLLERDISCODANCEDANCE | CC0 1.0 | 2026-12-25 |
| `cant-stop-my-feet.mp3` | Can't Stop My Feet | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-ROLLERDISCODANCEDANCE | CC0 1.0 | 2026-12-25 |
| `sunglasses.mp3` | Sunglasses | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON | CC0 1.0 | 2026-12-25 |
| `dirty-shoes-blues.mp3` | Dirty Shoes Blues | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON | CC0 1.0 | 2026-12-25 |
| `talk-to-me.mp3` | Talk to Me | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON | CC0 1.0 | 2026-12-25 |
| `walking-shoes.mp3` | Walking Shoes | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON | CC0 1.0 | 2026-12-25 |
| `summer-pride.mp3` | Summer Pride | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON | CC0 1.0 | 2026-12-25 |
| `grab-a-partner.mp3` | Grab a Partner | Loyalty Freak Music | - | https://archive.org/details/LoyaltyFreakMusic-ROLLERDISCODANCEDANCE | CC0 1.0 | 2026-12-25 |
| `huseyni-uzeri-saba.mp3` | Hüseynî Üzeri Sabâ | Udî Cemal Bey | 1919 | https://archive.org/details/loc-jukebox-191460-husseiny-uzery-saba | Public Domain Mark 1.0 | 2026-12-25 |
| `rast-gazel.mp3` | Rast Gazel | Udî Cemal Bey | 1919 | https://archive.org/details/loc-jukebox-34204-rast-gazel | Public Domain Mark 1.0 | 2026-12-25 |
| `iptila-yi-derd-i-ask.mp3` | İptilâ-yı Derd-i Aşkın | Karekin Proodian ve arkadaşları | 1916 | https://archive.org/details/loc-jukebox-20792-iftilahy-derdi-ashkin | Public Domain Mark 1.0 | 2026-12-25 |
| `felek-bana.mp3` | Felek Bana | Karekin Proodian ve arkadaşları | 1916 | https://archive.org/details/loc-jukebox-20790-felek-bana | Public Domain Mark 1.0 | 2026-12-25 |
| `yeni-kesik-kerem.mp3` | Yeni Kesik Kerem | Udî Cemal Bey | 1919 | https://archive.org/details/loc-jukebox-34207-yeny-kessik-kerem | Public Domain Mark 1.0 | 2026-12-25 |
| `memo.mp3` | Memo | Kemanî Minas | 1916 | https://archive.org/details/loc-jukebox-20794-memo | Public Domain Mark 1.0 | 2026-12-25 |
| `kuzu.mp3` | Kuzu | Kemanî Minas | 1916 | https://archive.org/details/loc-jukebox-20797-koozy | Public Domain Mark 1.0 | 2026-12-25 |
| `ciftetelli-gazel.mp3` | Çiftetelli Gazel | Kemanî Minas | 1916 | https://archive.org/details/loc-jukebox-20795-chifta-telly-gazel | Public Domain Mark 1.0 | 2026-12-25 |
| `turkish-melodies.mp3` | Türk Havaları Potpurisi | Max Yussim, Joseph Moskowitz | 1916 | https://archive.org/details/loc-jukebox-17072-medley-of-turkish-melodies | Public Domain Mark 1.0 | 2026-12-25 |
