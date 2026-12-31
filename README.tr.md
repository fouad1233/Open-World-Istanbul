# Open World Istanbul

Gerçek İstanbul, bire bir ölçekte: tarayıcıda açılan, yürüyerek, arabayla, tekneyle, helikopterle gezilen bir açık dünya.

### [▶ Tarayıcıda oyna](https://fouad1233.github.io/Open-World-Istanbul/)

[English](README.md)

![Akşamüstü Galata Köprüsü: korkulukta balıkçılar, kaldırımda insanlar, Haliç'in üstünde Süleymaniye](docs/pictures/golden-horn.jpg)

Bu sayfadaki her görüntü oyunun içinden. Binalar, araçlar ve hayvanlar kodla modellendi; harita, insanların bedenleri, dokular ve bazı ses kayıtları özgür kaynaklardan (en altta).

| | |
| --- | --- |
| ![Denize yansıyan Ortaköy Camii ve Boğaz Köprüsü](docs/pictures/ortakoy.jpg) | ![Gün batımında Salacak basamaklarında oturanlar, arkada Kız Kulesi](docs/pictures/maidens-tower.jpg) |
| Denizden Ortaköy | Gün batımında Kız Kulesi |
| ![Eski şehrin üstünde helikopter: Sultanahmet Camii, Ayasofya, Topkapı Sarayı, ufukta Levent kuleleri](docs/pictures/helicopter.jpg) | ![Boğaz'da sürat teknesi, ileride köprü](docs/pictures/speedboat.jpg) |
| Helikopterle eski şehrin üstünde | Boğaz'da dümen sende |
| ![Havadan Galata Kulesi, Haliç'in karşı yanında eski şehir](docs/pictures/galata-from-the-air.jpg) | ![Gece ışıklı Boğaz Köprüsü, renkleri suda](docs/pictures/bridge-at-night.jpg) |
| Galata Kulesi ve Haliç | Akşam dokuz buçukta köprü |
| ![Karaköy'de sarı bir taksinin direksiyonunda: solda tramvay, sağda açık dükkânlar, ekranda hız ve harita](docs/pictures/karakoy-taxi.jpg) | ![Vapur hatları, yapılar, dükkânlar ve işlerle oyunun haritası](docs/pictures/map.jpg) |
| Taksiyle Karaköy'den geçerken | Harita: şehir gibi bire bir |
| ![Ağaçların arasında Gebze Teknik Üniversitesi kampüsü, arkada İzmit Körfezi](docs/pictures/gebze-campus.jpg) | ![Pendik'te D-100: taksiler, minibüsler, otobüsler](docs/pictures/d100-pendik.jpg) |
| Gebze Teknik Üniversitesi kampüsü | Pendik'te D-100 |
| ![Yol ve mavi bisiklet yolu, istiflenmiş kütük duvarların arasından demiryolunun altına iniyor; üstte üniversitenin adı](docs/pictures/gebze-underpass.jpg) | ![Bilgisayar Mühendisliği'nin beyaz cephesi ve kiremit rengi kutusu, önünde koyu ve açık taşlardan meydan](docs/pictures/gebze-computer-engineering.jpg) |
| Kampüsün alt geçidi, telefonla yapılan bir yürüyüşten ölçüldü | Bilgisayar Mühendisliği: içeri girilebiliyor |

## Oyunda neler var

- **Nereye istersen git.** Gerçek haritadan 584.659 bina ve 21.580 km yol; iki yaka da var, Adalar da, doğuda Gebze'ye kadar gidiyor. 423 yapı kendi yerinde ve kendi biçiminde duruyor.
- **Hangi araca istersen bin.** 123 çeşit: sürülen ya da çalınan arabalar, dolmuş, otobüs, motosiklet, tekne, vapur, helikopter, uçak. Tramvay, metro ve trenler gerçek 16 hatta çalışıyor.
- **İçinde yaşa.** 43 çeşit dükkân, yemek, banklar, sevilmek isteyen kediler, mutfağı çalışan bir ev, balık tutmaktan tavlaya 23 uğraş.
- **Çalış.** Taksi, dolmuş, kurye, çekici, ambulans, düğün konvoyu; karada, denizde ve havada yarışlar.
- **Başını belaya sok.** Polis beş yıldıza kadar çıkar, yolu keser, helikopter kaldırır. İzini kaybettirmek yine de mümkün.
- **Radyoyu aç.** Müziği, sunucusu ve haberleri kendine ait 12 istasyon.
- **Hile yap.** Oynarken yazılan 154 şifre: `PARABABASI` para verir, `UCANARABA` arabaları uçurur, `KEDIISTILASI` sokağı kediyle doldurur.

Gece gündüz, yağmur, sis, kar ve lodos kendiliğinden gelir gider. Oyun Türkçe açılır, istersen İngilizceye geçersin.

## Görüntü nasıl oluşuyor

Her şeyi three.js canlı çiziyor: WebGPU ile, tarayıcıda WebGPU yoksa WebGL2 ile. Aynı yer, aşağıdaki teknikler olmadan ve onlarla:

![Denizden Ortaköy, listedeki teknikler olmadan ve onlarla](docs/pictures/without-with.jpg)

| Teknik | Burada ne işe yarıyor |
| --- | --- |
| Prosedürel gürültü | duvar, çim, asfalt ve dalga kendini tekrar etmesin diye |
| Normal ve pürüzlülük haritaları | taşın, sıvanın, kaldırımın kabartması ve parlaklığı |
| Ortam kapanması | köşeler, saçak altları ve arabaların altı kararıyor |
| HDR gökyüzü ışığı | o dakikanın göğü şehri aydınlatıyor, gölgede kalan yerleri de |
| Yumuşak gölgeler | dibinde keskin, uzaklaştıkça yumuşak |
| Düzlemsel yansıma | deniz ve ıslak sokak için şehir bir kez de baş aşağı çiziliyor |
| Yapraktan ve tenden geçen ışık | güneşe karşı yapraklar parlıyor, tenin gölgeye döndüğü yer sıcak kalıyor |
| Parçacıklar | yağmur, kar, serpinti, duman, toz, kıvılcım |
| Işık huzmeleri | ağaçların arasından güneş, sisin içinde sokak lambası |
| Hareket bulanıklığı | 50 km/sa'ten sonra; kendi aracın net kalıyor |
| Renk havası | renkler güneşin yüksekliğine, saate ve havaya göre değişiyor |

## Tuşlar

| Tuş | | Tuş | |
| --- | --- | --- | --- |
| `W` `A` `S` `D` | yürü, sür | `E` | kullan, konuş, otur, satın al, sev |
| `Shift` | koş | `F` | bin, in |
| `Boşluk` | zıpla, el freni | `M` | harita |
| Fare | bak; sol tuş vurur, sağ tuş nişan alır | `Tab` | telefon |
| `V` | kamera | `I` | çanta |
| `R` `T` | radyo | `P` | fotoğraf |
| `H` `L` | korna, farlar | `Esc` | menü, bütün tuşlar, ayarlar |

Oyun kolu da olur. Teknede, helikopterde ve uçakta tuşları oyun gösterir. En iyisi güncel Chrome ya da Edge ve ekran kartı olan bir bilgisayar. İlk açılışta yaklaşık 50 MB iner.

## Telefonda

Bağlantıyı Chrome'da aç, telefonu yan çevir, *Yeni oyun*'a dokun. Her şeyin başparmağın altında bir düğmesi var; hileler duraklatma menüsündeki listeden seçiliyor. Son birkaç yılın güçlü bir telefonu gerekiyor. iPhone'da tam ekran için *Paylaş → Ana Ekrana Ekle*.

## Kendin çalıştır

```bash
npm install
npm run dev        # http://localhost:5173
```

| Komut | Ne yapar |
| --- | --- |
| `npm run build` | yayın sürümünü `dist/` içine derler |
| `npm test` | birim testleri |
| `npm run typecheck` | tip denetimi |
| `npm run check` | mimari kuralları |
| `npm run atlas -- help` | ilçe, bina, yol, modül, servis bulur |
| `npm run shot -- model <dosya.ts>` | tek bir modelin resmi |
| `npm run shot -- game --at 41.0201,28.9731` | oyunda bir yerin resmi |
| `npm run play` | oyunu gerçek tuşlarla, `--phone` ile gerçek parmaklarla oynar ve çalışmayanı söyler |

Node 22.13 ya da üstü gerekir. Hazır harita depoda (`public/worlds/istanbul`); harita derleyicisi yalnızca haritayı değiştirmek için: [`tools/geo`](tools/geo/README.md).

Aynı oyunun Windows ve Mac için program hâli de var: [`desktop`](desktop/README.md) (İngilizce). İkincisinin içinde tarayıcı yok; Apple çipli Mac'ler ve Android 10 ya da üstü telefonlar için bir deneme: [`native`](native/README.md) (İngilizce). Dosyalar [Releases](https://github.com/fouad1233/Open-World-Istanbul/releases) sayfasında.

## Büyük resim

```mermaid
flowchart TB
  OSM[(OpenStreetMap + yükseklik verisi)] -->|"tools/geo: indir, ayıkla, arazi,<br/>yüzeyler, binalar, paketle, denetle"| TILES[(public/worlds/istanbul<br/>512 m'lik karolar, uzak şehir, yol ağı)]
  TILES --> ENGINE
  subgraph GAME[src]
    CONTRACTS[contracts<br/>tipler: tek ortak dil]
    CORE[core<br/>çekirdek, matematik]
    KIT[kit<br/>modelleme dili, malzemeler]
    ENGINE[modules/engine<br/>dünya, çizim, su, fizik, ses]
    PLAY[modules/gameplay<br/>oyuncu, trafik, insanlar, polis, dükkânlar]
    UI[modules/ui<br/>harita, telefon, menüler]
    CONTENT[content<br/>semtler, araçlar, insanlar, dükkânlar,<br/>radyo, görevler, hileler]
  end
  CORE --> ENGINE & PLAY & UI
  KIT --> CONTENT
  CONTENT --> ENGINE & PLAY
  CONTRACTS -.-> CORE & KIT & ENGINE & PLAY & UI & CONTENT
```

- **Tak çıkar:** klasörü ekle, özellik gelsin; klasörü sil, gitsin. Modüller birbirini hiç içe aktarmaz.
- **Hata yayılmaz:** bozulan modül bildirilir ve kapatılır, oyun sürer.

## Sen de katıl

Bir yeri telefonunla çek, issue aç: başkası ya da başkasının ajanı modeller. İstersen kendin yap. Nasıl yapılır, hangi denetimler gerekir: [`CONTRIBUTING.tr.md`](CONTRIBUTING.tr.md).
Kod kuralları [`AGENTS.md`](AGENTS.md), plan [`docs/PLAN.md`](docs/PLAN.md) içinde (ikisi de İngilizce).

## Ne durumda

Sürüm 0.11: oynanıyor, yapımı sürüyor. 109 parçadan 67'si sokak sokak elden geçti, kalanı haritanın verdiği gibi duruyor. Hikâye bilerek sona bırakıldı: görev motoru hazır, bölümler sonra gelecek.

## Veri ve lisanslar

Harita verisi © OpenStreetMap katkıda bulunanları (ODbL). Yükseklik: Copernicus DEM GLO-30. Diğer bütün kaynaklar ve lisansları: [`docs/LICENSES.md`](docs/LICENSES.md).
