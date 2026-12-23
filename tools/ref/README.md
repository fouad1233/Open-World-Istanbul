# tools/ref — bakılacak fotoğraf bulucu

Bir yerin fotoğraflarını Wikimedia Commons'ta arar, tek sayfada toplar. Modelci önce gerçeğine bakar, sonra yazar.

```mermaid
flowchart LR
  Q["'Ortaköy Camii' ya da --near enlem,boylam"] --> R[ref.py] --> C[Wikimedia Commons] --> S[(geçici klasörde sheet.jpg)] --> G[modelcinin gözü]
  S -. depoya girmez .-x D[(git)]
```

```bash
python tools/ref/ref.py "Ortaköy Mosque exterior" -n 6
python tools/ref/ref.py --near 41.0473,29.0269 --radius 120
```

`pillow` gerekir. İstekler sıraya girer ve sonuçlar önbellekte kalır; aynı aramayı tekrarlamak bedavadır.
