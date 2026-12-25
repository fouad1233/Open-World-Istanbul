import type { CheatDef } from '@contracts';
import type { VehicleWish } from '@contracts/ext/cheats.ts';
import { cheats } from './tools.ts';

const car = (code: string, alias: string, tr: string, en: string, wish: VehicleWish): CheatDef => ({
  code, aliases: [alias], category: 'vehicle', name: { tr, en }, needs: ['player', 'vehicles'], run: (ctx) => cheats(ctx).bring(wish),
});

/** Ids first for the vehicles that exist, classes and tags for those that will come. */
export default [
  car('TAKSIGEL', 'YELLOWCAB', 'Sarı taksi', 'Yellow taxi', { ids: ['taxi'], classes: ['taxi'] }),
  car('DOLMUSGEL', 'FULLHOUSE', 'Dolmuş', 'Dolmuş', { ids: ['dolmus'], classes: ['minibus'] }),
  car('OTOBUSGEL', 'DOUBLEDECKER', 'Belediye otobüsü', 'City bus', { ids: ['city-bus'], classes: ['bus'] }),
  car('SUPERARABA', 'FLYINGHORSE', 'Süper spor araba', 'Super car', { classes: ['super'] }),
  car('SPORARABA', 'COUPEDETAT', 'Spor araba', 'Sports car', { classes: ['sports', 'coupe'] }),
  car('YERLIARABA', 'HOMEGROWN', 'Toga T10: yerli, elektrikli', 'Toga T10: home-grown and electric', { ids: ['toga-t10'] }),
  car('ELEKTRIKLI', 'SILENTRUNNING', 'Voltra S: elektrikli, çok hızlı', 'Voltra S: electric and very fast', { ids: ['voltra-s'] }),
  car('CELIKKAMYONET', 'STEELWEDGE', 'Voltra Truck: çelik kamyonet', 'Voltra Truck: the steel pickup', { ids: ['voltra-truck'] }),
  car('YARISARABASI', 'VROCKPOKEY', 'Yarış arabası', 'Race car', { classes: ['race'] }),
  car('RALLICI', 'JQNTDMH', 'Ralli arabası', 'Rally car', { classes: ['rally'] }),
  car('POLISARABASI', 'COPCAR', 'Polis arabası', 'Police car', { classes: ['police'] }),
  car('AMBULANSGEL', 'WHEREISTHEDOCTOR', 'Ambulans', 'Ambulance', { tags: ['ambulance'] }),
  car('ITFAIYEGEL', 'HOTHOTHOT', 'İtfaiye aracı', 'Fire engine', { tags: ['fire'] }),
  car('TRAKTORGEL', 'FARMERSMARKET', 'Traktör', 'Tractor', { ids: ['tractor'], tags: ['tractor', 'farm'] }),
  car('KAMYONGEL', 'EIGHTEENWHEELS', 'Kamyon', 'Lorry', { classes: ['truck'] }),
  car('KAMYONETGEL', 'PICKMEUP', 'Kamyonet', 'Pickup', { classes: ['pickup', 'van'] }),
  car('COPKAMYONU', 'TRUEGRIME', 'Çöp kamyonu', 'Garbage lorry', { tags: ['garbage'] }),
  car('KLASIKARABA', 'OLDTIMER', 'Klasik araba', 'Classic car', { classes: ['classic'] }),
  car('USTUACIK', 'TOPLESSRIDE', 'Üstü açık araba', 'Convertible', { classes: ['cabrio'] }),
  car('ARAZIYEVUR', 'MONSTERMASH', 'Arazi aracı', 'Off-roader', { classes: ['offroad', 'suv'] }),
  car('LIMUZINGEL', 'CELEBRITYSTATUS', 'Limuzin', 'Limousine', { tags: ['limousine'] }),
  car('AILEARABASI', 'FAMILYMAN', 'Aile arabası', 'Family car', { classes: ['sedan', 'hatchback', 'wagon'] }),
  car('KURYEGEL', 'HOTDELIVERY', 'Kurye motoru', 'Courier scooter', { ids: ['scooter-courier'], classes: ['scooter'] }),
  car('MOTORGEL', 'WHEELIEKING', 'Motosiklet', 'Motorcycle', { classes: ['motorcycle'] }),
  car('BISIKLETGEL', 'TWOFEETDRIVE', 'Bisiklet', 'Bicycle', { kinds: ['bicycle'] }),
  car('TANKGEL', 'AIWPRTON', 'Paletli dev', 'Tracked monster', { kinds: ['tracked'] }),
  car('LUNAPARK', 'RZHSUEW', 'Lunapark arabası', 'Funfair car', { classes: ['fun'] }),
  car('VAPURGEL', 'STEAMBOATWILLIE', 'Şehir hatları vapuru', 'City ferry', { ids: ['ferry-classic'], classes: ['ferry'] }),
  car('SURATTEKNESI', 'MIAMINICE', 'Sürat teknesi', 'Speedboat', { classes: ['speedboat'] }),
  car('BALIKCITEKNESI', 'OLDMANANDTHESEA', 'Balıkçı teknesi', 'Fishing boat', { classes: ['fishing'] }),
  car('JETSKI', 'WATERSCOOTER', 'Jet ski', 'Jet ski', { classes: ['jetski'] }),
  car('YATGEL', 'RICHANDFAMOUS', 'Yat', 'Yacht', { classes: ['yacht'] }),
  car('GEMIGEL', 'BIGSHIPPING', 'Gemi', 'Ship', { classes: ['ship'] }),
  car('UCAKGEL', 'FLYINGTOSTUNT', 'Pervaneli uçak, havada', 'Propeller plane, in the air', { classes: ['propeller'] }),
  car('JETUCAGI', 'JUMPJET', 'Jet uçağı, havada', 'Jet, in the air', { classes: ['jet'] }),
  car('YOLCUUCAGI', 'FASTENSEATBELTS', 'Yolcu uçağı, havada', 'Airliner, in the air', { classes: ['airliner'] }),
  car('DENIZUCAGI', 'SPRUCEGOOSE', 'Deniz uçağı, havada', 'Seaplane, in the air', { classes: ['seaplane'] }),
  car('HELIKOPTER', 'OHDUDE', 'Helikopter', 'Helicopter', { kinds: ['helicopter'] }),
  car('TRAMVAYGEL', 'DINGDINGDING', 'Tramvay', 'Tram', { ids: ['tram-city'], classes: ['tram'] }),
  car('NOSTALJIKTRAM', 'STREETCARNAMEDDESIRE', 'Nostaljik tramvay', 'Nostalgic tram', { ids: ['tram-nostalgic'], tags: ['istiklal'] }),
] satisfies CheatDef[];
