/** Who writes to the player without being asked: mum, a friend, the job centre, the weather service. */
import type { GameContext, LandmarkEntry, LocalText, Npc, Unsubscribe, WeatherId } from '@contracts';
import '@contracts/ext/environment.ts';
import '@contracts/ext/menus.ts';
import type { Inbox } from './inbox.ts';
import { MUM } from './errands.ts';
import { text } from './kit.ts';
import type { Rumours } from './rumours.ts';

const CITY = text('Şehir Uyarı', 'City Alerts'), JOBS = text('İş Var', 'Odd Jobs'), FRIEND = text('Elif', 'Elif'), NOBODY = text('Numara gizli', 'Hidden number');

export const WARNINGS: Partial<Record<WeatherId, LocalText>> = {
  rain: text('Yağmur geliyor. Şemsiyeni al, trafik birazdan kilitlenir.', 'Rain is coming. Take an umbrella, the traffic is about to lock up.'),
  storm: text('Fırtına uyarısı! Sahilden uzak durun, vapur seferleri aksayabilir.', 'Storm warning! Stay away from the shore, ferries may be delayed.'),
  snow: text('Kar geliyor. Yokuşlarda dikkat, kar lastiği olmayan çıkmasın.', 'Snow is coming. Mind the hills, no driving without winter tyres.'),
  fog: text('Boğaz\'da yoğun sis bekleniyor, gemi trafiği durabilir.', 'Dense fog expected on the Bosphorus, ship traffic may stop.'),
  lodos: text('Lodos kuvvetleniyor. Çatı, tabela, saksı… Başınıza dikkat edin.', 'The lodos is getting stronger. Roof tiles, signs, flower pots: mind your head.'),
};
const LURES: ReadonlyArray<(place: LocalText) => LocalText> = [
  (p) => text(`${p.tr} çok güzel şu an, gelsene! Çaylar benden.`, `${p.en} is beautiful right now, come over! Tea is on me.`),
  (p) => text(`Canım sıkıldı, ${p.tr} tarafındayım. Uğrar mısın?`, `I am bored and near ${p.en}. Will you drop by?`),
  (p) => text(`${p.tr} önünde müthiş bir ışık var, fotoğraf çekelim mi?`, `The light at ${p.en} is amazing, shall we take pictures?`),
];
/** Real seconds between two invitations. */
const LURE_EVERY = 780;
/** Seconds the friend waits, and metres at which you have met. */
const WAITS = 900, MET = 9;

interface Date_ { place: LandmarkEntry; x: number; z: number; left: number; person: Npc | null }

export class Senders {
  readonly #ctx: GameContext;
  readonly #inbox: Inbox;
  readonly #rumours: Rumours;
  readonly #off: Unsubscribe[] = [];
  #lure = LURE_EVERY * 0.35;
  #job = 200;
  #warned = '';
  #date: Date_ | null = null;
  #half = 0;

  constructor(ctx: GameContext, inbox: Inbox, rumours: Rumours) {
    this.#ctx = ctx;
    this.#inbox = inbox;
    this.#rumours = rumours;
    const { events } = ctx;
    this.#off.push(
      events.on('game:started', ({ fresh }) => fresh && setTimeout(() => inbox.add({ id: 'mum-first', from: MUM, text: text('Kuzum vardın mı? Varınca haber et. Atkını da tak, oranın rüzgârı insanı çarpar.', 'Did you arrive, dear? Let me know. And wear your scarf, that wind bites.') }), 25000)),
      events.on('env:hour', () => this.#weather()),
      events.on('mission:ended', ({ result }) => {
        if (result !== 'done') return;
        this.#rumour();
        this.#job = 40;
      }),
      events.on('collectible:found', ({ found }) => found % 2 === 1 && this.#rumour()),
      events.on('cheat:used', ({ code }) => rumours.note(code)),
    );
  }

  #weather(): void {
    const next = this.#ctx.services.tryGet('environment')?.forecast;
    if (!next || next.hours > 2.5 || next.weather === this.#warned) return;
    this.#warned = next.weather;
    const words = WARNINGS[next.weather];
    if (words) this.#inbox.add({ from: CITY, text: words, kind: 'alert' });
  }

  #rumour(): void {
    const code = this.#rumours.hear();
    if (code) this.#inbox.add({ from: NOBODY, text: text(`Bir yere yaz bunu: ${code}. Oynarken klavyede yaz, bak ne oluyor. Benden duymadın.`, `Write this down: ${code}. Type it while you play and see what happens. You did not hear it from me.`) });
  }

  #offerJob(): void {
    const { services } = this.#ctx, missions = services.tryGet('missions'), world = services.tryGet('world');
    if (!missions || !world || missions.active) return;
    const open = [...missions.all.values()].filter((m) => m.start && ['job', 'race', 'challenge'].includes(m.kind) && !missions.isDone(m.id) && (m.requires ?? []).every((r) => missions.isDone(r)) && (!m.universe || m.universe === missions.universe));
    const m = open.find((x) => !this.#inbox.list.some((k) => k.id === `job-${x.id}`));
    if (!m?.start) return;
    const at = world.toLocal(m.start.at);
    this.#inbox.add({
      id: `job-${m.id}`, from: JOBS, kind: 'job', text: text(`Eleman aranıyor: ${m.name.tr}.${m.about ? ` ${m.about.tr}` : ''}`, `Help wanted: ${m.name.en}.${m.about ? ` ${m.about.en}` : ''}`),
      actions: [{ label: text('Haritada göster', 'Show on the map'), run: () => services.tryGet('map')?.setWaypoint(at) }],
    });
  }

  /** A friend is at a sight nearby and really stands there. */
  invite(): boolean {
    const { services } = this.#ctx, world = services.tryGet('world'), player = services.tryGet('player');
    if (!world || !player || this.#date) return false;
    const { x, z } = player.position, near = [...world.districts.values()].flatMap((d) => d.landmarks).map((place) => ({ place, ...world.toLocal(place.at) })).filter((l) => {
      const d = Math.hypot(l.x - x, l.z - z);
      return d > 350 && d < 3200 && !['bridge', 'wall', 'pier'].includes(l.place.kind);
    });
    if (!near.length) return false;
    const rng = this.#ctx.rng(`elif/${this.#inbox.list.length}/${services.tryGet('environment')?.day ?? 0}`), { place, x: px, z: pz } = rng.pick(near);
    // On the street in front of it, not inside of it.
    const kerb = services.tryGet('roads')?.nearest(px, pz, { mode: 'foot', maxDistance: place.radius + 120 }), at = kerb ? { x: kerb.point[0], z: kerb.point[2] } : { x: px, z: pz };
    this.#inbox.add({
      from: FRIEND, text: rng.pick(LURES)(place.name),
      actions: [
        { label: text('Geliyorum', 'On my way'), run: () => {
          this.#date = { place, ...at, left: WAITS, person: null };
          services.tryGet('map')?.setWaypoint(at);
          this.#inbox.add({ from: FRIEND, text: text('Geliyorum, bekle beni!', 'On my way, wait for me!') }, true);
        } },
        { label: text('Başka sefere', 'Another time'), run: () => void this.#inbox.add({ from: FRIEND, text: text('Bugün olmaz, başka sefere.', 'Not today, another time.') }, true) },
      ],
    });
    return true;
  }

  update(dt: number): void {
    if ((this.#lure -= dt) < 0) {
      this.#lure = LURE_EVERY;
      this.invite();
    }
    if ((this.#job -= dt) < 0) {
      this.#job = 560;
      this.#offerJob();
    }
    if (this.#date && (this.#half += dt) > 0.5) {
      this.#meet(this.#date, this.#half);
      this.#half = 0;
    }
  }

  #meet(d: Date_, dt: number): void {
    const { services } = this.#ctx, player = services.tryGet('player'), world = services.tryGet('world');
    if (!player || !world) return;
    const far = Math.hypot(player.position.x - d.x, player.position.z - d.z);
    if (!d.person && far < 110 && world.isReady(d.x, d.z, 10)) d.person = services.tryGet('npcs')?.spawn({ archetype: 'student', position: [d.x, world.surfaceHeight(d.x, d.z, player.position.y + 6), d.z], activity: 'wait', persistent: true, tags: ['friend'] }) ?? null;
    const p = d.person?.position ?? d;
    if (Math.hypot(player.position.x - p.x, player.position.z - p.z) < MET && player.mode === 'foot') {
      d.person?.command({ type: 'animate', animation: 'wave', seconds: 4 });
      d.person?.say(text('Geldin ya, çok sevindim!', 'You came, I am so glad!'), 4);
      services.tryGet('inventory')?.add('simit', 2);
      services.tryGet('inventory')?.add('tea');
      this.#ctx.events.emit('ui:toast', { text: text('Elif çay ve iki simit ısmarladı.', 'Elif treats you to tea and two simits.'), icon: 'food' });
      this.#rumour();
      this.#over(d, 60000);
    } else if ((d.left -= dt) < 0) {
      this.#inbox.add({ from: FRIEND, text: text('Çok bekledim, eve döndüm. Bir çay borçlusun!', 'I waited so long that I went home. You owe me a tea!') });
      this.#over(d, 0);
    }
  }

  #over(d: Date_, after: number): void {
    this.#date = null;
    const { person } = d;
    if (person) setTimeout(() => {
      const npcs = this.#ctx.services.tryGet('npcs');
      if (npcs?.all.has(person)) npcs.despawn(person);
    }, after);
  }

  dispose(): void {
    for (const undo of this.#off) undo();
  }
}
