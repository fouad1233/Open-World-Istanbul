# Voice, Turkish

Times are seconds of the film and follow `beats.json`. Lay the finished file over the mix with `mix.py --voice voice.wav`.

| Start | End | Text |
| --- | --- | --- |
| 3.9 | 7.4 | Bu bir film değil. Bir tarayıcı oyunu. |
| 8.3 | 12.0 | Yirmi bir bin beş yüz seksen iki kilometre yol. |
| 12.5 | 16.0 | Beş yüz seksen dört bin bina. |
| 17.2 | 20.2 | Bütün İstanbul. Bire bir. |
| 21.7 | 25.6 | Binaları yapay zekâ modelledi. Elle değil, kodla. |
| 27.4 | 31.6 | İki yüz kırk beş bin satır. Saymaktan yorulduk. |
| 33.2 | 37.6 | Ayasofya, Kız Kulesi, Köprü, tramvay... Hepsi yerinde. |
| 37.9 | 41.6 | Yağmuru bile var. Üstelik ıslanmıyorsun. |
| 43.9 | 44.9 | Sür. |
| 46.8 | 47.8 | Kaç. |
| 49.7 | 50.7 | Uç. |
| 52.5 | 53.5 | Atla. |
| 55.4 | 59.2 | Trafiği de ekledik. Özür dileriz. |
| 61.4 | 63.9 | Ya da otur, bir çay iç. |
| 65.0 | 67.2 | Sınırları zorladık. |
| 67.8 | 70.6 | Native derledik. |
| 71.2 | 74.4 | APK'sını bile derledik. |
| 75.9 | 77.5 | Open World İstanbul. |
| 77.6 | 78.7 | Ücretsiz. |
| 79.5 | 82.5 | Tarayıcıda, Windows'ta, Mac'te, Android'de. |
| 82.8 | 85.1 | Çayı biz koyduk. |

## ElevenLabs

- A deep, calm male voice that is slightly amused; a multilingual model (v2), language Turkish.
- Stability 0.55, similarity 0.8, style 0.2, speed 0.97. Lower stability (0.4) for the two jokes (traffic, tea) if they sound flat.
- Make one take per row and lay it at its start time; then nothing drifts. Join them into one file that begins with the film (silence before the first word).
- Pauses: a full stop is enough; for a longer one write `<break time="0.4s" />` ("Trafiği de ekledik. <break time="0.4s" /> Özür dileriz.").
- "Sür.", "Kaç.", "Uç.", "Atla.": four takes of one word each, every one exactly on its cut; louder than the rest, the music is at its strongest there.
- "İstanbul": keep the dotted capital İ; the stress is on "tan" (is-TAN-bul). In "Open World İstanbul" say the first two words in English.
- "bir tarayıcı oyunu": ta-ra-yı-cı o-yu-nu, with a small pause before it and no rush: it is the punch line of the hook.
- If "Native" or "APK" come out wrong, type "neytiv" and "a pe ka'sını". "Mac'te" may be typed "Mek'te".
- Numbers are already written out; never type digits.
