# Katkıda bulunmak

English: [`CONTRIBUTING.md`](CONTRIBUTING.md). İkisi ayrılırsa İngilizcesi geçerli. Issue'yu Türkçe yazabilirsin; kod, belgeler ve pull request İngilizce.

```mermaid
flowchart LR
  P[Bir yeri biliyorsun] -->|video ve konum| I[Issue]
  F[Bir hata buldun] -->|resim| I
  I -->|"I take this"| B[Kendi kopyanda bir dal<br/>sen ya da ajanın]
  B -->|npm run report| R[develop'a pull request]
  R --> G[GitHub aynı denetimleri yapar] --> L[Bakan kişi önce resimlere,<br/>sonra koda bakar] --> M[Birleşir<br/>sonraki sürümde oyunda]
```

| İstediğin | Yapacağın | Gereken |
| --- | --- | --- |
| eksik ya da yanlış bir yeri göstermek | [1. Bir yer göster](#1-bir-yer-göster) | telefon |
| bozuk bir şeyi haber vermek | [2. Hata bildir](#2-hata-bildir) | bir resim |
| kendin yapmak | [3. Kendin yap](#3-kendin-yap) | Node 22 ya da kod yazan bir ajan |

**Bir ajanla mı çalışıyorsun?** Depoyu ajanında aç ve ne istediğini kendi sözlerinle yaz. Örneğin: *"AGENTS.md'yi oku. Okulum oyunda olsun istiyorum, ne yapmam gerekiyor?"* ya da *"123 numaralı issue'yu al ve yap."*
Ajanın uyacağı kurallar [`AGENTS.md`](AGENTS.md) dosyasının 10. bölümünde: her adımı sana açıklamak zorunda ve sen görmeden senin adına hiçbir şey yayınlayamaz.

## 1. Bir yer göster

Sen çekersin, başkası yapar. Gebze Teknik Üniversitesi kampüsü oyuna böyle girdi: telefonla 14 dakikalık bir yürüyüş, çoğu yer yarım metreye kadar doğru.

1. **Çek.**
   - Yavaş yürü, telefonu göğsünün önünde dik tut, yakınlaştırma yapma. Dönerken de yavaş dön. Bir ile üç dakikalık birkaç video, on beş dakikalık tek videodan iyidir.
   - Haritada kolay bulunan bir yerden başla: bir kapı, bir kavşak, bir binanın köşesi. Binaların boyunu en az bir kez tam göster.
   - Serbestse çevresini tam dolaş. Sonunda orayı orası yapan şeyleri çek: tabelalar, renkler, yer döşemesi, ağaçlar. İçeriyi yalnız izin varsa çek.
   - Gündüz, yağmursuz. Özgün dosyayı ver; mesajlaşma uygulamasından geçen video ölçmek için fazla küçülür.
   - **Çekme:** yakından yüzler, plakalar, evler ve bahçeler, çocuklar, askeri bölgeler ve güvenlik bölgeleri.
   - **Okulsa:** önce okuldan izin al ve içeride öğrenci yokken çek. Öğrencilerin göründüğü bir video paylaşılmaz; yeniden çek.
2. **Bir sürücüye koy** (Google Drive, OneDrive, ...) ve şöyle paylaş: *bağlantıya sahip herkes görüntüleyebilir*. **Issue herkese açıktır, bu bağlantıyı herkes açabilir.** Yalnız herkese gösterebileceğin bir videoyu paylaş. Değilse forma *bağlantı istek üzerine* yaz ve onu yalnız işi üstlenen kişiye ver.
3. **Konumu yaz.** [openstreetmap.org](https://www.openstreetmap.org) sitesinde videonun başladığı noktaya sağ tıkla, *Adresi göster*: `40.80908, 29.36520` gibi iki sayı. Bittiği nokta için de aynısı.
4. **Issue aç** (ücretsiz bir GitHub hesabı gerekir), form [*Bir yer*](https://github.com/fouad1233/Open-World-Istanbul/issues/new?template=place.yml). Konumu, bağlantıyı, yürüyüş yolunu ve kimin yapacağını soruyor:
   - *Ben yapacağım ya da ajanım yapacak*: [3. Kendin yap](#3-kendin-yap) ile devam et.
   - *Başkası yapabilir*: issue `help wanted` etiketini alır ve onu üstlenecek birini bekler. Bunun ne zaman olacağına kimse söz veremez.
5. **Yanlışı söyle.** Pull request resimlerini gösterince hatırladığınla karşılaştır. Bunu senin kadar iyi yapabilecek kimse yok. Türkçe yazabilirsin.

Video senin kalır. Yalnız izlenir ve ölçülür; hiçbir karesi oyuna, depoya ya da pull request'e girmez. Yer oyuna girince paylaşımı kapat.

## 2. Hata bildir

Form [*Bir hata*](https://github.com/fouad1233/Open-World-Istanbul/issues/new?template=fault.yml): ne gördün, nerede (oyunda `F3` konumu ve ekran kartının ne yaptığını gösterir), ne olmalıydı, hatanın işaretli olduğu bir resim, cihaz ve tarayıcı. Her hata için ayrı issue. Önce ara: biri çoktan yazmış olabilir.

## 3. Kendin yap

### İlk satırdan önce

1. **Issue olmadan iş yok.** [`help wanted`](https://github.com/fouad1233/Open-World-Istanbul/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) etiketli birini al ya da kendin aç.
2. **Üstlen:** altına `I take this` yaz; issue sana atanır. Aynı anda bir issue; 14 gün boyunca ne dal ne de söz gelirse issue yeniden boşta sayılır.
3. **Oku:** [`AGENTS.md`](AGENTS.md) (kod kuralları, on dakika) ve değiştireceğin klasörün README'si. Bir yer için ayrıca [`docs/district-guide.md`](docs/district-guide.md), videon varsa [`docs/from-film-to-model.md`](docs/from-film-to-model.md).

```bash
# önce GitHub'da depoyu çatalla (Fork), sonra
git clone https://github.com/<sen>/Open-World-Istanbul.git && cd Open-World-Istanbul
git remote add upstream https://github.com/fouad1233/Open-World-Istanbul.git
git fetch upstream develop
git switch -c feature/123-kisa-ad upstream/develop         # hata için fix/123-kisa-ad
npm install && npm run dev                                 # http://localhost:5173
npm install -g playwright && npx playwright install chromium      # bir kez, resimler için; projenin paketi değil, bilgisayarının aracı
```

### Her zaman geri çevrilenler

| | Nedeni |
| --- | --- |
| depoda video, video karesi, fotoğraf, başka haritaların ekran görüntüsü | gizlilik ve başkalarının hakkı |
| hazır modeller (`.glb`, `.fbx`, ...) | her şey kodla modellenir: [`src/kit/model`](src/kit/model/README.md) |
| NC, ND, SA lisanslı ya da yazarı, lisansı, kaynağı [`docs/LICENSES.md`](docs/LICENSES.md) içinde olmayan her şey | oyun bir gün satılabilir |
| gerçek markalar, logolar, amblemler, gerçek kişiler | oyunun her yerindeki gibi uydurma adlar |
| Google Haritalar'dan ya da Street View'dan ölçü veya model | koşulları yasaklıyor. Kendi videon, OpenStreetMap, belediye ve ansiklopedi kaynakları olur |
| yeni npm paketleri | var olan üçü yeter |
| atlanan, silinen ya da gevşetilen testler | kırmızı test bir bulgudur |
| elle değiştirilen harita dosyaları | onları yalnız [`tools/geo`](tools/geo/README.md), `worlds/` içindekilerden yazar |
| birbirini çağıran modül ya da içerik klasörleri | servisler ve olaylarla konuşurlar |

`src/contracts` içindeki var olan bir satırı değiştirmek için **önce** issue'da bir bakıcının onayı gerekir.

### Denetimler

Değişikliğin neye ihtiyacı olduğunu tek komut bilir, koşturur ve raporu yazar:

```bash
git commit ...                                             # açık dosyalara değil, commit'lere bakar
npm run -s report -- --base upstream/develop               # sonuç: shots/report.md
```

| Değiştirdiğin | Koşan |
| --- | --- |
| herhangi bir şey | sınırlar (yukarıdaki tablo), tip denetimi, mimari kuralları |
| bir semt | kendi testleri, yapı, sokak ve geçit testleri, `landmark lint` |
| bir modül | klasörünün testleri |
| `contracts`, `core`, `kit`, harita, derleme | bütün testler, beş ile on dakika |
| yalnız belgeler | test yok |

`FAIL` yazıyorsa: düzelt, commit at, yeniden koştur. Senden önce var olan bir hata ayrı bir issue'ya değer; bunu pull request'te de yaz.

**Komutun göremediğine sen bakacaksın.** Resimler depoya değil, pull request'in yazısına girer. Onları github.com'daki yazı kutusuna bir insanın sürüklemesi gerekir; bunu yapan bir komut yok:

| Değiştirdiğin | Göstereceğin |
| --- | --- |
| bir yer | aynı noktadan, göz hizasından önce ve sonra, en az iki nokta; lambası varsa bir de gece |
| bir araç | modelin dört yanı ve sokaktaki hâli |
| gökyüzü, su, ışık, sokak, bitki | birbirinden farklı üç yerde önce ve sonra, `npm run -s profile` sayıları |
| arayüz | Türkçe ve İngilizce, bilgisayar ve telefon |
| davranış: sürüş, insanlar, polis | `npm run -s play` ne dedi ya da oyundan kısa bir videonun bağlantısı |
| ses | nerede duyulur; kaynağı ve lisansı |

```bash
npm run -s shot -- game --at 40.80908,29.36520 --heading 272 --height 1.6 --draft       # aynı satır önce develop'ta, sonra senin dalında: önce ve sonra
npm run -s shot -- model src/content/districts/<id>/landmarks/<ad>.ts --views front-right,back-left,eye-front
```

### Pull request

- **`develop`** dalına, asla `main`'e değil. Bir issue, bir pull request. Parçalar hâlinde durabiliyorsa parça parça gönder.

  ```bash
  git push -u origin feature/123-kisa-ad
  gh pr create --repo fouad1233/Open-World-Istanbul --base develop --title "..." --body-file pr.md       # ya da github.com'daki düğme
  ```
- Başlık, oyuncu için ne değiştiğini söyler: *The underpass of the campus is where it belongs*; *update district.json* değil.
- Formu eksiksiz doldur: neden, issue, resimler, rapor, denemediklerin. Raporu yazıldığı gibi yapıştır. GitHub kodu da yazıyı da denetler.
- **Not tried** dürüstlük bölümüdür: *gece kimse önünden geçmedi*, *arkası tahmin, videoda görünmüyor*. Adı konmuş eksik sorun değil, sonradan çıkan eksik sorundur.
- İlk incelemeden sonra yeni commit gönder, eskileri yeniden yazma; raporu yeniden koştur.

Sonra ne olur: ilk pull request'inde denetimleri bir kez bakıcının başlatması gerekir. Yeşil olunca biri önce resimlere, sonra koda bakar ve pull request'te cevap yazar. Birleştirmeyi bakıcılar yapar; issue, onu anan sonraki sürümle kapanır.

## Emeğin ve lisansı

Gönderdiğin şey ya kendi emeğindir ya da kaynağı `docs/LICENSES.md` içinde yazar. Hakların sende kalır. Pull request ile bu projenin sahibine onu kullanma, değiştirme ve Open World Istanbul'un parçası olarak dağıtma izni verirsin; ücretsiz, süresiz, satılan bir sürümde de. Bunu kabul edemiyorsan lütfen gönderme.

## Nasıl konuşuruz

Dostça, kısa, konunun kendisi hakkında. Issue açan da inceleyen de bize zamanını veriyor.
