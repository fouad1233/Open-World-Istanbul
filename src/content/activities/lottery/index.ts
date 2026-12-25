import type { GameContext, LocalText } from '@contracts';
import '@contracts/ext/phone.ts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { CARD, prizeOf, scratchCard, TICKET, type Ticket } from './draw.ts';

const HOUR = 20, NAME: LocalText = { tr: 'Yedi Tepe Piyangosu', en: 'Seven Hills Lottery' };
const five = (n: number): string => String(n).padStart(5, '0');
/** Squares of the silver over one field. */
const FINE = 9;

function tell(ctx: GameContext, text: LocalText): void {
  const phone = ctx.services.tryGet('phone');
  if (phone) phone.message({ from: NAME, text });
  else ctx.events.emit('ui:toast', { text, seconds: 6 });
}

export default {
  id: 'lottery',
  title: { tr: 'Piyango', en: 'Lottery' },
  prompt: { tr: 'Biletçiye uğra', en: 'See the ticket seller' },
  hint: { tr: 'Üç eş rakam kazandırır: sürterek kazı. Bilet alırsan çekiliş her akşam sekizde.', en: 'Three of a kind win: rub to scratch. Tickets are drawn every evening at eight.' },
  mode: 'board',
  hours: [8, 23],
  places: [
    { at: [41.01705, 28.97260], headingDeg: 300, name: { tr: 'Piyangocu, Eminönü', en: 'Ticket seller, Eminönü' } },
    { at: [41.03615, 28.98392], headingDeg: 60, name: { tr: 'Piyangocu, Taksim', en: 'Ticket seller, Taksim' } },
    { at: [41.04240, 29.00704], headingDeg: 180, name: { tr: 'Piyangocu, Beşiktaş', en: 'Ticket seller, Beşiktaş' } },
  ],
  host: { archetype: 'elder-man', at: [0, 0, -1.1], yaw: Math.PI, activity: 'sell' },
  live(ctx, memory) {
    return ctx.events.on('env:hour', ({ hour, day }) => {
      const tickets = (memory.tickets ?? []) as Ticket[];
      if (Math.floor(hour) !== HOUR || !tickets.length) return;
      const drawn = ctx.rng(`lottery/${day}`).int(0, 99999), sum = tickets.reduce((n, t) => n + prizeOf(t.number, drawn), 0);
      memory.tickets = [];
      if (sum) ctx.services.tryGet('economy')?.earn(sum, 'activity:lottery');
      tell(ctx, sum ? { tr: `Çıkan numara ${five(drawn)}. Biletine ${sum} ₺ vurdu, hayırlı olsun!`, en: `Tonight’s number is ${five(drawn)}. Your ticket wins ₺${sum}. Congratulations!` } : { tr: `Çıkan numara ${five(drawn)}. Bu akşam olmadı, umut bizde satılır.`, en: `Tonight’s number is ${five(drawn)}. Not this time; hope is what we sell.` });
    });
  },
  async play(s) {
    const { keys, rng } = s;
    s.pose('idle');
    s.look({ from: [1.8, 1.7, 0.9], to: [-0.1, 1.2, -0.8], fov: 44, cut: true });
    s.say({ tr: 'Bu akşam çekiliyor! Büyük ikramiye bir milyon!', en: 'Drawn tonight! The big prize is one million!' });
    for (;;) {
      const tickets = (s.memory.tickets ??= []) as Ticket[];
      const what = await s.ask({ speaker: { tr: 'Piyangocu Hulusi', en: 'Hulusi, tickets' }, text: tickets.length ? { tr: `Elinde ${tickets.map((t) => five(t.number)).join(', ')} var. Çekiliş sekizde.`, en: `You hold ${tickets.map((t) => five(t.number)).join(', ')}. The draw is at eight.` } : { tr: 'Şans kapıyı bir kere çalar, bende zil var.', en: 'Luck knocks once. I have a doorbell.' }, options: [{ text: { tr: `Kazı kazan (${CARD} ₺)`, en: `Scratch card (₺${CARD})` } }, { text: { tr: `Akşam bileti (${TICKET} ₺)`, en: `Evening ticket (₺${TICKET})` }, disabled: tickets.length > 4 }, { text: { tr: 'Şansım yok benim', en: 'I have no luck' } }] });
      if (what === 1) {
        if (!s.pay(TICKET, 'activity:lottery')) return;
        const number = rng.int(0, 99999);
        tickets.push({ number, day: s.game.services.tryGet('environment')?.day ?? 0 });
        s.toast({ tr: `Numaran ${five(number)}`, en: `Your number: ${five(number)}` });
        await s.wait(1.5);
        continue;
      }
      if (what !== 0 || !s.pay(CARD, 'activity:lottery')) return;
      const { cells, win } = scratchCard(rng), silver = Array.from({ length: 9 }, () => new Uint8Array(FINE * FINE).fill(1)), coin = { x: 0.5, y: 0.1 };
      let box = { x: 0, y: 0, u: 1 }, crumbs = 0;
      const bare = (i: number): number => 1 - silver[i]!.reduce((a, b) => a + b, 0) / (FINE * FINE);
      s.button({ tr: 'Hepsini kazı', en: 'Scratch it all' });
      s.draw((f) => {
        const { g } = f, u = Math.min(f.free.w / 3.9, f.free.h / 4.7), w = u * 3.7, x = f.w / 2 - w / 2, y = f.free.y + (f.free.h - u * 4.6) / 2;
        box = { x: x + u * 0.35, y: y + u * 1.3, u };
        const paper = g.createLinearGradient(x, y, x + w, y + u * 4.6);
        paper.addColorStop(0, '#17468c');
        paper.addColorStop(1, '#ec6aa8');
        g.shadowColor = 'rgb(0 0 0 / .5)';
        g.shadowBlur = 24;
        g.fillStyle = paper;
        g.beginPath();
        g.roundRect(x, y, w, u * 4.6, u * 0.14);
        g.fill();
        g.shadowBlur = 0;
        g.shadowColor = 'transparent';
        // Seven hills with domes as a frieze.
        g.fillStyle = 'rgb(255 255 255 / .16)';
        g.beginPath();
        g.moveTo(x, y + u * 1.12);
        for (let i = 0; i < 7; i++) {
          const hx = x + ((i + 0.5) * w) / 7;
          g.quadraticCurveTo(hx - u * 0.2, y + u * (0.72 - (i % 2) * 0.12), hx, y + u * (0.66 - (i % 2) * 0.12));
          g.quadraticCurveTo(hx + u * 0.2, y + u * (0.72 - (i % 2) * 0.12), x + ((i + 1) * w) / 7, y + u * 1.12);
        }
        g.fill();
        f.text(NAME, f.w / 2, y + u * 0.38, { size: u * 0.26, weight: 800 });
        f.text({ tr: 'Üç eş rakam kazandırır', en: 'Three of a kind win' }, f.w / 2, y + u * 0.78, { size: u * 0.15, weight: 560 });
        for (let i = 0; i < 9; i++) {
          const cx = box.x + (i % 3) * u, cy = box.y + Math.floor(i / 3) * u, cs = u * 0.9, open = bare(i) > 0.55, hit = open && win === cells[i] && cells.every((c, k) => c !== win || bare(k) > 0.55);
          f.plate(cx + u * 0.05, cy + u * 0.05, cs, cs, hit ? '#f3d06b' : '#fffaf0', u * 0.08);
          f.text(`${cells[i]! >= 1000 ? `${cells[i]! / 1000} bin` : cells[i]} ₺`, cx + u * 0.5, cy + u * 0.5, { size: u * 0.22, weight: 800, color: '#151d27' });
          const q = cs / FINE;
          for (let k = 0; k < FINE * FINE; k++) {
            if (!silver[i]![k]) continue;
            const sx = k % FINE, sy = Math.floor(k / FINE), shade = 176 + ((sx * 7 + sy * 13) % 5) * 9;
            g.fillStyle = `rgb(${shade} ${shade + 4} ${shade + 8})`;
            g.fillRect(cx + u * 0.05 + sx * q, cy + u * 0.05 + sy * q, q + 0.6, q + 0.6);
          }
        }
        const px = box.x + coin.x * u * 3, py = box.y + coin.y * u * 3;
        g.fillStyle = '#c9973a';
        g.beginPath();
        g.arc(px, py, u * 0.17, 0, 7);
        g.fill();
        g.strokeStyle = '#fbe9b0';
        g.lineWidth = 2;
        g.stroke();
        f.text('₺', px, py, { size: u * 0.2, weight: 800, color: '#6b4a12' });
      });
      while (cells.some((_, i) => bare(i) < 0.55)) {
        const dt = await s.frame(), p = keys.pointer;
        if (p?.down) Object.assign(coin, { x: (p.x - box.x) / (box.u * 3), y: (p.y - box.y) / (box.u * 3) });
        else {
          coin.x = Math.max(0, Math.min(1, coin.x + keys.x * dt * 1.5));
          coin.y = Math.max(0, Math.min(1, coin.y - keys.y * dt * 1.5));
        }
        const rub = p?.down || keys.x !== 0 || keys.y !== 0;
        let gone = 0;
        // The button does the work for impatient people.
        const all = keys.down('main') && !p?.down;
        for (let i = 0; i < 9; i++) for (let k = 0; k < FINE * FINE; k++) {
          if (!silver[i]![k]) continue;
          const gx = ((i % 3) + ((k % FINE) + 0.5) / FINE) / 3, gy = (Math.floor(i / 3) + (Math.floor(k / FINE) + 0.5) / FINE) / 3;
          if ((rub && Math.hypot(gx - coin.x, gy - coin.y) < 0.07) || (all && rng.chance(dt * 2.5))) {
            silver[i]![k] = 0;
            gone++;
          }
        }
        if (gone && (crumbs -= dt) < 0) {
          crumbs = 0.09;
          s.sound('activity.brush', { rate: rng.range(1.7, 2.2), volume: 0.35 });
        }
      }
      s.button(null);
      s.toast(win ? { tr: `${win} ₺ kazandın!`, en: `You win ₺${win}!` } : { tr: 'Bu sefer boş', en: 'Nothing this time' });
      if (win) {
        s.sound('activity.ding');
        s.earn(win, 'activity:lottery');
        s.record(win);
      }
      await s.wait(2.4);
      s.draw(null);
    }
  },
} satisfies ActivityDef;
