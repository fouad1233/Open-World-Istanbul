import type { ItemDef } from '@contracts';

/** What is left over. Belongs in a bin; worth nothing, except for the fine. */
export default [
  { id: 'garbage-bag', name: { tr: 'Çöp poşeti', en: 'Rubbish bag' }, icon: 'plastic-bag', kind: 'trash', price: 0, about: { tr: 'Ağzı bağlı. Konteynere kadar taşı.', en: 'Tied up. Carry it to the container.' } },
  { id: 'paper-wrap', name: { tr: 'Yağlı kâğıt', en: 'Greasy paper' }, icon: 'paper-wrap', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'İçindekini sen yedin.', en: 'You ate what was inside.' } },
  { id: 'paper-cone', name: { tr: 'Boş külah', en: 'Empty paper cone' }, icon: 'paper-cone', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Dibinde biraz tuz kalmış.', en: 'A little salt at the bottom.' } },
  { id: 'paper-bag', name: { tr: 'Kesekâğıdı', en: 'Paper bag' }, icon: 'paper-bag', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Üstünde dünün gazetesi yazıyor.', en: 'Made of yesterday’s newspaper.' } },
  { id: 'paper-cup', name: { tr: 'Karton bardak', en: 'Paper cup' }, icon: 'paper-cup', kind: 'trash', price: 0, prop: 'paper-cup', about: { tr: 'Boş. Sallama, damlıyor.', en: 'Empty, nearly. It drips.' } },
  { id: 'plastic-cup', name: { tr: 'Plastik bardak', en: 'Plastic cup' }, icon: 'plastic-cup', kind: 'trash', price: 0, prop: 'plastic-cup', about: { tr: 'Denize değil, kutuya.', en: 'In the bin, not in the sea.' } },
  { id: 'plastic-bottle', name: { tr: 'Pet şişe', en: 'Plastic bottle' }, icon: 'plastic-bottle', kind: 'trash', price: 0, prop: 'water-bottle', about: { tr: 'Ez, kapağını kapat, at.', en: 'Crush it, cap it, bin it.' } },
  { id: 'glass-bottle', name: { tr: 'Boş cam şişe', en: 'Empty glass bottle' }, icon: 'glass-bottle', kind: 'trash', price: 0, prop: 'soda-bottle', about: { tr: 'Eskiden depozitosu vardı.', en: 'There used to be a deposit on it.' } },
  { id: 'can', name: { tr: 'Boş kutu', en: 'Empty can' }, icon: 'can', kind: 'trash', price: 0, prop: 'can', about: { tr: 'Tekmelemek serbest, bırakmak değil.', en: 'You may kick it, but not leave it.' } },
  { id: 'foil', name: { tr: 'Alüminyum folyo', en: 'Tin foil' }, icon: 'foil', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Dürümden geriye kalan.', en: 'All that is left of the wrap.' } },
  { id: 'food-tray', name: { tr: 'Boş kap', en: 'Empty food tray' }, icon: 'food-tray', kind: 'trash', price: 0, prop: 'food-tray', about: { tr: 'Çatalı da içinde.', en: 'With the fork still in it.' } },
  { id: 'pizza-box', name: { tr: 'Pide kutusu', en: 'Pide box' }, icon: 'pizza-box', kind: 'trash', price: 0, prop: 'cardboard-box', about: { tr: 'Kediler hâlâ umutlu.', en: 'The cats have not given up hope.' } },
  { id: 'napkin', name: { tr: 'Kirli peçete', en: 'Used napkin' }, icon: 'napkin', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Üzerinde esnafın teşekkürü yazılı.', en: 'It says thank you in small letters.' } },
  { id: 'skewer', name: { tr: 'Tahta çubuk', en: 'Wooden stick' }, icon: 'skewer', kind: 'trash', price: 0, prop: 'skewer', about: { tr: 'Ucu sivri, cebe koyma.', en: 'Pointed. Not for your pocket.' } },
  { id: 'mussel-shells', name: { tr: 'Midye kabukları', en: 'Mussel shells' }, icon: 'mussel-shells', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Saydık: on iki tane.', en: 'We counted: twelve.' } },
  { id: 'corn-cob', name: { tr: 'Mısır koçanı', en: 'Corn cob' }, icon: 'corn-cob', kind: 'trash', price: 0, prop: 'corn-cob', about: { tr: 'Bir tane bile kalmamış.', en: 'Not a grain left.' } },
  { id: 'apple-core', name: { tr: 'Elma eşeleği', en: 'Apple core' }, icon: 'apple-core', kind: 'trash', price: 0, prop: 'apple-core', about: { tr: 'Eşelek: Türkçenin en güzel kelimesi.', en: 'Turkish has its own word for it: eşelek.' } },
  { id: 'banana-peel', name: { tr: 'Muz kabuğu', en: 'Banana peel' }, icon: 'banana-peel', kind: 'trash', price: 0, prop: 'banana-peel', about: { tr: 'Yere atma. Olacakları biliyorsun.', en: 'Not on the ground. You know how that ends.' } },
  { id: 'orange-peel', name: { tr: 'Mandalina kabuğu', en: 'Mandarin peel' }, icon: 'orange-peel', kind: 'trash', price: 0, prop: 'orange-peel', about: { tr: 'Elin hâlâ kokuyor.', en: 'Your hands still smell of it.' } },
  { id: 'watermelon-rind', name: { tr: 'Karpuz kabuğu', en: 'Watermelon rind' }, icon: 'watermelon-rind', kind: 'trash', price: 0, prop: 'watermelon-rind', about: { tr: 'Denize düşmeden yüzme mevsimi açılmaz.', en: 'Swimming season opens when one floats in the sea.' } },
  { id: 'seed-shells', name: { tr: 'Çekirdek kabuğu', en: 'Sunflower husks' }, icon: 'seed-shells', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Bankın altına değil.', en: 'Not under the bench.' } },
  { id: 'plastic-bag', name: { tr: 'Poşet', en: 'Plastic bag' }, icon: 'plastic-bag', kind: 'trash', price: 0, prop: 'plastic-bag', about: { tr: 'Mutfakta poşet dolu poşete gider.', en: 'Every kitchen has a bag full of these.' } },
  { id: 'crisp-bag', name: { tr: 'Boş cips paketi', en: 'Empty crisp packet' }, icon: 'crisp-bag', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Artık tamamı hava.', en: 'All air now.' } },
  { id: 'candy-wrapper', name: { tr: 'Çikolata kâğıdı', en: 'Sweet wrapper' }, icon: 'candy-wrapper', kind: 'trash', price: 0, prop: 'crumpled-paper', about: { tr: 'Cebinde hışırdıyor.', en: 'It rustles in your pocket.' } },
] satisfies ItemDef[];
