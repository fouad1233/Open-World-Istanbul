import type { LocalText, Rng } from '@contracts';

const l = (tr: string, en: string): LocalText => ({ tr, en });

/** Five chapters of twenty lines; one of each makes a fortune: 3.2 million of them. */
export const CHAPTERS: ReadonlyArray<{ title: LocalText; lines: readonly LocalText[] }> = [
  { title: l('Fincanın ağzı', 'At the rim'), lines: [
    l('Ooo, içine ne atmışsın böyle, taş gibi oturmuş.', 'Goodness, what did you swallow? It sits there like a stone.'), l('Fincan tabağa yapışmış, dileğin tutmuş haberin yok.', 'The cup sticks to the saucer: your wish came true and nobody told you.'),
    l('İçin kabarmış, akşam yine mantı yedin sen.', 'You are puffed up inside. Dumplings again last night?'), l('Burada koca bir balık var, kısmet; ama kılçıklı.', 'I see a big fish. Luck, but with bones in it.'),
    l('Şu telveye bak, trafiğe takılmış gibi duruyor.', 'Look at these grounds, stuck like the evening traffic.'), l('Bir kuş var, ağzında kâğıt: ya mektup ya park cezası.', 'A bird with a paper in its beak: a letter, or a parking ticket.'),
    l('Üç vakte kadar bir ferahlık var. Vakit dediysem vapur saati.', 'Relief in three times. By times I mean ferries.'), l('Dibin açık, yüreğin temiz; çorapların ayrı konu.', 'The bottom is clear, so is your heart. Your socks are another matter.'),
    l('Bir göz görüyorum, sana bakıyor. Kedi gözü olabilir.', 'An eye is watching you. It may be a cat’s.'), l('Sırtında bir yük var. Çantayı bıraksan geçecek.', 'You carry a burden. Try putting the backpack down.'),
    l('Fincanın yarısı dolu; olsun, kahveyi bitirmemişsin.', 'Your cup is half full. Well, you did not finish the coffee.'), l('Kalbinin üstünde bir düğüm var, kravatı gevşet.', 'There is a knot over your heart. Loosen your tie.'),
    l('Burada bir köprü çıkmış, sabahtan geçersen açık.', 'A bridge. Cross it early and it is free.'), l('Senin yıldızın yüksek ama asansör bozuk.', 'Your star stands high, but the lift is broken.'),
    l('Nazar var, hem de mavi değil, yeşil gözden.', 'The evil eye, and from green eyes, not blue ones.'), l('Telven koyu, demek ki konuşacak çok şey var.', 'Dark grounds: there is a lot to talk about.'),
    l('Bir dağ görüyorum. Ya engel ya Uludağ.', 'I see a mountain: an obstacle, or a ski trip.'), l('Fincan çatlak çıktı, bunu dükkâna yazıyorum.', 'The cup is cracked. That goes on the shop’s bill.'),
    l('Şurada bir martı var, simidine sahip çık.', 'There is a gull here. Mind your simit.'), l('Aman, fincan ter içinde: biri seni çok anıyor.', 'The cup is sweating: somebody talks about you a lot.')] },
  { title: l('Yol', 'The road'), lines: [
    l('Sana bir yol görünüyor, ucu denize çıkıyor.', 'I see a road that ends at the sea.'), l('Uzun yol var, ama metrobüste oturacak yer de var.', 'A long journey, and for once a free seat on the bus.'),
    l('Yolun ikiye ayrılmış; navigasyona inanma, bakkala sor.', 'Your road forks. Don’t trust the phone, ask the grocer.'), l('Karşıya geçeceksin. Hangi karşıya, onu fincan bilmez.', 'You will cross to the other side. Which one, the cup does not say.'),
    l('Bir vapur görüyorum, kaçırıyorsun; bir sonrakinde kısmet var.', 'A ferry. You miss it, and luck sits on the next one.'), l('Yolunda taş var, o taş belediyenin.', 'There is a stone in your way. It belongs to the council.'),
    l('Üç ayaklı bir yolculuk: tramvay, füniküler, yokuş.', 'A journey in three parts: tram, funicular, hill.'), l('Biri sana gelecek, ama Kadıköy’den; iki saat say.', 'Someone is on the way to you, from Kadıköy; allow two hours.'),
    l('Kanatlı bir şey var: uçak ya da tavuk dürüm.', 'Something with wings: a plane, or a chicken wrap.'), l('Yolculuk uzun, valiz küçük; annen yine börek koymuş.', 'A long trip and a small case, and your mother packed pastry again.'),
    l('Merdiven çıkıyorsun, sonunda manzara var. Galata bu.', 'You climb stairs and there is a view at the end. That is Galata.'), l('Geri dönüyorsun. Şemsiyeyi unutmuşsun.', 'You turn back. You forgot the umbrella.'),
    l('Bir limanda bekliyorsun, biri el sallıyor; sana değil, simitçiye.', 'You wait on a pier. Someone waves; not at you, at the simit man.'), l('Dolmuşta para uzatacaksın, kader de seninle uzanacak.', 'You will pass money along in the minibus, and fate will travel with it.'),
    l('Kapıda üç kişi var. İkisi komşu, biri aidat.', 'Three at your door: two neighbours and the service charge.'), l('Dönel bir yol çıkmış; yine Mecidiyeköy’de çıkışı kaçırmışsın.', 'A road in circles: you missed the exit again.'),
    l('Bu yıl bir ada görünüyor. Bisiklet kirala, eşeğe binme.', 'An island this year. Rent a bicycle.'), l('Kısa bir yol, uzun bir sohbet: berber.', 'A short way and a long talk: the barber.'),
    l('Yürüyeceksin, yürüyeceksin, börekçiye varacaksın.', 'You will walk and walk and arrive at a pastry shop.'), l('Sana sabah ezanında bir kapı açılıyor: fırın.', 'A door opens for you at dawn: the bakery.')] },
  { title: l('Gönül', 'The heart'), lines: [
    l('Baş harfi A. Ya da E. Ya da herhangi bir harf.', 'The name starts with an A. Or an E. Or any letter.'), l('Biri seni seviyor ama söyleyemiyor; kedi çünkü.', 'Somebody loves you and cannot say so, being a cat.'),
    l('Uzun boylu biri var. Yaklaştım baktım, minare.', 'Someone tall. I looked closer: a minaret.'), l('Kalpler yan yana, arada bir masa: tavla masası.', 'Two hearts and a table between them, with a backgammon board on it.'),
    l('Eski bir sevda ses verecek. Açma.', 'An old love will call. Do not pick up.'), l('Bir yüzük çıkmış; ya nişan ya kola kapağı.', 'A ring: an engagement, or a bottle top.'),
    l('Biri fotoğrafına bakmış, beğenmeden geçmiş. Kaydet bunu.', 'Someone looked at your picture and did not like it. Remember that.'), l('Gönlün Boğaz gibi: üstü başka akar, altı başka.', 'Your heart is like the Bosphorus: one current above, another below.'),
    l('Sana gelen kişi çay içiyor, şekersiz. Dikkat et.', 'The one who is coming drinks tea without sugar. Be careful.'), l('Kavuşma var, üç vakte kadar; kargo da olabilir.', 'A reunion soon. It could be a parcel.'),
    l('Kalbin meşgul, sonra tekrar deneyiniz.', 'Your heart is busy, please try again later.'), l('Bir düğün görüyorum. Halayın başında sensin, vah halaya.', 'A wedding. You lead the dance. Poor dance.'),
    l('Gözün yolda, yolun gözü sende.', 'Your eyes are on the road, and the road looks back.'), l('Aşk var ama önce kira.', 'There is love, but first there is the rent.'),
    l('Biri arkandan konuşuyor: “Ne güzel yürüyor.”', 'Somebody talks behind your back: “What a walk!”'), l('Kısmetin kapıda, zil bozuk; ara sıra dışarı bak.', 'Luck is at the door and the bell is broken. Look out now and then.'),
    l('Senin sevdiğin seni seviyor, ama takımını sevmiyor.', 'The one you love loves you, but not your team.'), l('İki kuş aynı dalda; biri sensin, biri komşunun güvercini.', 'Two birds on a branch: one is you, one is the neighbour’s pigeon.'),
    l('Bu ay kalbin çarpacak; ya aşk ya yokuş.', 'Your heart will pound this month: love, or the hill.'), l('Bir mesaj bekliyorsun. Gelir. Bankadan.', 'You are waiting for a message. It comes. From the bank.')] },
  { title: l('Para', 'Money'), lines: [
    l('Para görüyorum, geliyor… geçti gitti.', 'I see money coming… and there it goes.'), l('Cebin delik, dikişin var. Terzi Üsküdar’da.', 'There is a hole in your pocket. The tailor is in Üsküdar.'),
    l('Toprak altında bir şey var: hazine değil, metro.', 'Something under the ground: not treasure, the metro.'), l('Piyangoya yaklaşmışsın; biletçiye yani, ikramiyeye değil.', 'You are close to the lottery: to the seller, not the prize.'),
    l('Bir zarf var. Kalın. Fatura.', 'An envelope. A thick one. A bill.'), l('Bu hafta bereket var, hesabı başkası ödüyor.', 'A blessed week: somebody else pays.'),
    l('Ev alacaksın, küçük bir şey; kuş evi.', 'You will buy a house, a small one. For birds.'), l('Balık tut, para tutamıyorsun.', 'Hold fish, since you cannot hold money.'),
    l('Eski ceketin cebinde bir yirmilik seni bekliyor.', 'In an old jacket a twenty is waiting for you.'), l('Bir ortaklık çıkıyor: sen, ben, bu fal kaç para konuşalım.', 'A partnership: you, me, and the price of this reading.'),
    l('Altın görünüyor; ya düğün takısı ya diş.', 'Gold: a wedding present, or a tooth.'), l('Kazancın balon gibi, ipini sıkı tut.', 'Your earnings are like a balloon. Hold the string.'),
    l('Pazarlıkta yıldızın parlak, etiketin yarısını söyle.', 'Your star shines when you haggle. Offer half.'), l('Bir borcun var, bakkal unutmadı, defter de unutmadı.', 'You owe someone. The grocer has not forgotten, nor has his book.'),
    l('Paran bereketli, çünkü hep başkasında çoğalıyor.', 'Your money multiplies, always in other people’s hands.'), l('Zengin olacaksın, ruhen.', 'You will be rich. In spirit.'),
    l('Masada bir çanta var, içinde peynir ekmek.', 'A briefcase on the table, with a cheese sandwich inside.'), l('Yatırım yap: iyi bir ayakkabı, bu şehir yokuş.', 'Invest in good shoes. This city is all hills.'),
    l('Eline para geçiyor, elin de çarşıdan geçiyor.', 'Money passes through your hand, and your hand passes the bazaar.'), l('Hesapta görünmeyen bir gelir: kargocuya fazla vermişsin, iade.', 'Unexpected income: you overpaid the courier.')] },
  { title: l('Son söz', 'Last word'), lines: [
    l('Neyse halin, çıksın falin.', 'Whatever you are, let the cup say so.'), l('Fala inanma, falsız da kalma.', 'Don’t believe in fortunes, but don’t live without them.'),
    l('Bu fincanı yıkama, yarın devamı var.', 'Don’t wash this cup, it continues tomorrow.'), l('Dileğini söyleme, duyarım.', 'Keep your wish to yourself. I can hear it.'),
    l('Cuma günü limon al, sebebini sorma.', 'Buy lemons on Friday. Don’t ask why.'), l('Üç gün sabret, dördüncü gün de sabret.', 'Be patient for three days. Then be patient for a fourth.'),
    l('Kediye selam ver, hatırın olsun.', 'Greet the cat; it is good to have friends.'), l('Kahve bahane, sen yine gel.', 'The coffee is an excuse. Come again.'),
    l('Söylemedim say, gazeteye de verme.', 'I never said it, and don’t tell the papers.'), l('Bir bardak su iç, telve dişine yapışmış.', 'Drink some water, there are grounds on your teeth.'),
    l('İçin rahat olsun, bizimki daha beter.', 'Take comfort: mine is worse.'), l('Bu akşam erken yat, rüyanda anlatırım.', 'Go to bed early, I will explain in your dream.'),
    l('Hayırlısı neyse o; hayırsızı zaten gelir.', 'May it be for the best. The rest comes by itself.'), l('Yarın aynı yerde, aynı fincanda.', 'Same place, same cup, tomorrow.'),
    l('Kapıyı sağ ayakla çık, sol ayak kaldırıma takılıyor.', 'Leave with the right foot. The left one always trips.'), l('Fincanı ters koydun, hayatın düz gider artık.', 'You turned the cup over, so your life will go straight.'),
    l('Annene telefon et, onu fincan değil ben söylüyorum.', 'Call your mother. That is not the cup, that is me.'), l('Vapurda sol tarafa otur, manzara orada.', 'Sit on the left of the ferry; that is where the view is.'),
    l('Gülersen çıkar, gülmezsen zaten çıkmaz.', 'If you laugh it comes true. If not, it never will.'), l('Hadi bakalım, bir kahve daha söyle, ikinci cilt var.', 'Now order another coffee, there is a second volume.')] },
];

/** One line of each chapter, none that was heard in the last visits. */
export function tell(rng: Rng, heard: readonly number[]): number[] {
  return CHAPTERS.map(({ lines }, c) => {
    const fresh = lines.map((_, i) => c * 100 + i).filter((id) => !heard.includes(id));
    return rng.pick(fresh);
  });
}

export function lineOf(id: number): LocalText {
  return CHAPTERS[Math.floor(id / 100)]!.lines[id % 100]!;
}
