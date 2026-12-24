import { describe, expect, it } from 'vitest';
import { nameKey, publicPlaceName } from './names.ts';

/** `[type, name in OpenStreetMap, name in the game]`, `null`: the name is dropped. */
const CHANGE: Array<[string, string, string | null]> = [
  ['leisure.stadium', 'Tüpraş Stadyumu', 'Beşiktaş Stadyumu'], ['leisure.stadium', 'Chobani Stadyumu', 'Kadıköy Stadyumu'], ['leisure.stadium', 'RAMS Park', 'Seyrantepe Stadyumu'],
  ['leisure.stadium', 'Recep Tayyip Erdoğan Stadyumu', 'Kasımpaşa Stadyumu'], ['leisure.stadium', 'Başakşehir Fatih Terim Stadyumu', 'Başakşehir Stadyumu'],
  ['leisure.stadium', 'Fenerbahçe Ülker Spor ve Etkinlik Salonu', 'Ataşehir Spor Salonu'], ['leisure.stadium', 'Maltepe Hasan Polat Stadyumu', 'Maltepe Stadyumu'],
  ['leisure.stadium', 'Halit Kıvanç Stadyumu', 'Gaziosmanpaşa Stadyumu'], ['leisure.stadium', 'İBB Bayrampaşa Stadı', 'Bayrampaşa Stadı'], ['building', 'Chobani Stadyumu Fenerbahçe Şükrü Saracoğlu Spor Kompleksi', 'Kadıköy Stadyumu'],
  ['amenity.ferry_terminal', 'İDO Yenikapı Terminali', 'Yenikapı Deniz Otobüsü İskelesi'], ['amenity.ferry_terminal', 'İDO Bakırköy İskelesi', 'Bakırköy Deniz Otobüsü İskelesi'],
  ['amenity.ferry_terminal', 'İDO Sirkeci Araba Vapuru İskelesi', 'Sirkeci Araba Vapuru İskelesi'], ['amenity.ferry_terminal', 'Turyol İskelesi', 'Vapur İskelesi'],
  ['amenity.ferry_terminal', 'Kadıköy Turyol İskelesi', 'Kadıköy Motor İskelesi'], ['amenity.ferry_terminal', 'Beşiktaş Dentur İskelesi', 'Beşiktaş Motor İskelesi'],
  ['amenity.ferry_terminal', 'Eminönü (Turyol)', 'Eminönü'], ['amenity.ferry_terminal', 'BUDO', 'Kabataş Deniz Otobüsü İskelesi'], ['amenity.ferry_terminal', 'Galataport', 'Galata Rıhtımı'],
  ['leisure.marina', 'Setur Kalamış Marina', 'Kalamış Marina'], ['highway.bus_stop', 'Bakırköy İDO İskelesi', 'Bakırköy Deniz Otobüsü İskelesi'], ['building', 'Üsküdar Turyol İskelesi', 'Üsküdar İskelesi'],
  ['tourism.museum', 'Türkiye İş Bankası Müzesi', 'Eminönü Bankacılık Müzesi'], ['tourism.museum', 'Rahmi M. Koç Müzesi', 'Hasköy Sanayi Müzesi'],
  ['tourism.museum', 'Sabancı Üniversitesi Sakıp Sabancı Müzesi', 'Atlı Köşk Müzesi'], ['tourism.museum', 'Illusion Museum', 'İllüzyon Müzesi'], ['tourism.museum', 'Cat Museum', null],
  ['tourism.museum', 'Kapali Carsi', 'Kapalı Çarşı'], ['tourism.museum', 'Borusan Holding', null], ['amenity.theatre', 'Turkcell Vadi', 'Vadi Açık Hava Sahnesi'], ['amenity.theatre', 'BKM Mutfak', null],
  ['amenity.marketplace', 'Özdemir Kuruyemiş', null], ['amenity.marketplace', 'Yusuf Kuruyemiş', null], ['amenity.marketplace', 'CarrefourSA Express', null], ['amenity.marketplace', 'Okyanus Market', null],
  ['amenity.library', 'Remzi Kitabevi', null], ['amenity.library', 'Can Kırtasiye', null], ['amenity.library', 'Şevket Sabancı Kütüphanesi', 'Halk Kütüphanesi'],
  ['amenity.library', 'Göztepe Soyak Kütüphanesi', 'Göztepe Kütüphanesi'], ['tourism.aquarium', 'Albino Akvaryum', null], ['tourism.aquarium', 'Vitasand Akvaryum Kumu ve Güvercin Minerali Sanayi', null],
  ['tourism.viewpoint', 'Last point Bosphorus tours', null], ['tourism.attraction', 'منزل ايهاب أبو عرمانة', null], ['tourism.attraction', 'TAVŞAN ADASI', 'Tavşan Adası'],
  ['amenity.hospital', 'SÜLEYMANİYE KADIN DOĞUM VE ÇOCUK HASTANESİ', 'Süleymaniye Kadın Doğum ve Çocuk Hastanesi'], ['amenity.hospital', 'balıklı rum hastanesi vakfı', 'Balıklı Rum Hastanesi'],
  ['amenity.hospital', 'Koç Üniversitesi Hastanesi', 'Erguvan Üniversitesi Hastanesi'], ['amenity.hospital', 'Op. Dr. Arash Jafari', null], ['amenity.hospital', 'Alpha Hair Central', null],
  ['amenity.hospital', 'İtalyan Hastanesi - Giovanni Alberto Agnelli', 'İtalyan Hastanesi'],
  ['amenity.university', 'T. C. İstanbul Arel Üniversitesi Cevizlibağ Sağlık Yerleşkesi', 'İstanbul Arel Üniversitesi Cevizlibağ Sağlık Yerleşkesi'], ['amenity.university', 'İstanbul üniversitesi', 'İstanbul Üniversitesi'],
  ['amenity.university', 'Kadir Has Üniversitesi', 'Cibali Üniversitesi'], ['amenity.university', 'Medipol University', 'Lale Üniversitesi'],
  ['amenity.school', 'Sakıp Sabancı Anadolu Lisesi', 'Anadolu Lisesi'], ['amenity.school', 'Beyazıt Ford Otosan İlkokulu', 'Beyazıt İlkokulu'], ['amenity.school', 'Uğur Koleji', null],
  ['amenity.police', 'Çengelköy Sabancı Polis Merkezi Amirliği', 'Polis Merkezi Amirliği'], ['amenity.post_office', 'Aras Kargo', null], ['amenity.post_office', 'Soyak PTT', 'PTT'],
  ['leisure.park', 'Turkcell Platinum Park', null], ['leisure.park', 'Kadir Has Parkı', null], ['leisure.sports_hall', 'Eczacıbaşı Spor Salonu', 'Spor Salonu'], ['highway.bus_stop', 'Kamil Koç', null],
  ['building', 'AXA Sigorta', null], ['building', 'Akmerkez', null], ['building', 'Demirören AVM', null],
];

const STAY: Array<[string, string]> = [
  ['man_made.tower', 'Galata Kulesi'], ['amenity.hospital', 'Yedikule Göğüs Hastalıkları ve Göğüs Cerrahisi Eğitim ve Araştırma Hastanesi'], ['amenity.hospital', 'Zeynep Kamil Kadın Doğum ve Çocuk Hastanesi'],
  ['amenity.hospital', 'Bakırköy Prof. Dr. Mazhar Osman Ruh Sağlığı ve Sinir Hastalıkları Eğitim ve Araştırma Hastanesi'], ['amenity.hospital', 'Surp Pırgiç Ermeni Hastanesi'],
  ['amenity.hospital', 'Amerikan Hastanesi'], ['amenity.hospital', 'Kağıthane Kızılay Hastanesi'], ['amenity.university', 'İstanbul Üniversitesi'], ['amenity.university', 'İstanbul Teknik Üniversitesi'],
  ['amenity.university', 'MSGSÜ Bomonti Kampüsü'], ['amenity.university', 'Galatasaray Üniversitesi'], ['amenity.ferry_terminal', 'Beşiktaş İskelesi'], ['amenity.ferry_terminal', 'Şehir Hatları Kadıköy İskelesi'],
  ['leisure.stadium', 'Atatürk Olimpiyat Stadyumu'], ['leisure.stadium', 'İTÜ Stadyumu'], ['amenity.place_of_worship', 'Süleymaniye Camii'], ['amenity.place_of_worship', 'Soyak Camii'], ['building', 'Asım Ülker Camii'],
  ['amenity.place_of_worship', 'Aya Triada Rum Ortodoks Kilisesi'], ['amenity.place_of_worship', 'Neve Şalom Sinagogu'], ['leisure.park', 'Şehit Yılmaz Özdemir Parkı'], ['leisure.park', 'Gülhane Parkı'],
  ['amenity.library', 'Beyazıt Devlet Kütüphanesi'], ['amenity.library', 'İBB Atatürk Kitaplığı'], ['amenity.marketplace', 'Mısır Çarşısı'], ['amenity.marketplace', 'Salı Pazarı'], ['amenity.marketplace', 'Büyük Safran Han'],
  ['tourism.museum', 'İstanbul Arkeoloji Müzeleri'], ['tourism.museum', 'Barış Manço Evi'], ['tourism.museum', 'PTT Müzesi'], ['tourism.attraction', 'Yerebatan Sarnıcı'], ['tourism.attraction', 'TBMM'],
  ['railway.station', 'Acıbadem'], ['highway.bus_stop', 'Acıbadem Caddesi'], ['amenity.police', 'Acıbadem Polis Merkezi'], ['amenity.school', 'Galatasaray Lisesi'], ['amenity.townhall', 'Kadıköy Belediye Başkanlığı'],
  ['amenity.theatre', 'Harbiye Muhsin Ertuğrul Tiyatrosu'], ['leisure.marina', 'Ataköy Marina'], ['railway.station', 'Ayrılık Çeşmesi'],
];

describe('publicPlaceName', () => {
  it.each(CHANGE)('%s "%s" -> %s', (type, name, shown) => expect(publicPlaceName(name, type)).toBe(shown ?? undefined));
  it.each(STAY)('%s keeps "%s"', (type, name) => expect(publicPlaceName(name, type)).toBe(name));

  it('gives a private hospital an invented name that stays the same', () => {
    const name = publicPlaceName('Acıbadem Taksim Hastanesi', 'amenity.hospital')!;
    expect(name).toMatch(/^Taksim \S+ Hastanesi$/);
    expect(publicPlaceName('Acıbadem Taksim Hastanesi', 'building')).toBe(name);
    expect(publicPlaceName('Medicana', 'amenity.hospital')).toMatch(/Hastanesi$/);
    expect(publicPlaceName('Dünyagöz', 'amenity.hospital')).toMatch(/Tıp Merkezi$/);
  });

  it('compares names by their plain words', () => expect(nameKey('  İSTANBUL  Üniversitesi. ')).toBe(nameKey('istanbul universitesi')));

  it('covers more than 80 real names', () => expect(CHANGE.length + STAY.length).toBeGreaterThan(80));
});
