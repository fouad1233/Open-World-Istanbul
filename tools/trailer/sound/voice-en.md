# Voice, English

Times are seconds of the film and follow `beats.json`. Lay the finished file over the mix with `mix.py --voice voice.wav`.

| Start | End | Text |
| --- | --- | --- |
| 3.9 | 7.4 | This is not a film. It is a browser tab. |
| 8.3 | 12.0 | Twenty-one thousand kilometres of road. |
| 12.5 | 16.0 | Five hundred eighty-four thousand buildings. |
| 17.2 | 20.2 | All of Istanbul. One to one. |
| 21.7 | 25.6 | Modelled by AI. Not by hand: in code. |
| 27.4 | 31.6 | Two hundred and forty-five thousand lines of it. |
| 33.2 | 37.6 | Hagia Sophia, the Maiden's Tower, the bridge, the tram. |
| 38.4 | 42.0 | It even rains. And you stay dry. |
| 44.4 | 48.6 | Drive. Run. Fly. Jump. |
| 52.2 | 55.6 | No traffic fines. For now. |
| 61.4 | 63.9 | Or sit down. Have a tea. |
| 65.0 | 67.2 | We pushed the limits. |
| 67.8 | 70.6 | We compiled it native. |
| 71.2 | 74.4 | We even built the APK. |
| 75.4 | 77.6 | Open World Istanbul. |
| 78.0 | 82.4 | Free. In your browser, on Windows, macOS and Android. |
| 82.8 | 85.1 | The tea is on. |

## ElevenLabs

- The same deep, calm, slightly amused voice as in Turkish; stability 0.55, similarity 0.8, style 0.2, speed 1.0.
- One take per row, laid at its start time, joined into one file that begins with the film.
- Pauses with `<break time="0.4s" />`; in "Drive. Run. Fly. Jump." put `<break time="0.7s" />` between the words.
- "Istanbul" with the stress on "tan" (is-TAN-bool); "APK" letter by letter.
