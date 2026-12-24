import type { Vec3 } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { clamp } from '@core';
import { coinTelescope } from '@kit/waterfront/index.ts';
import { SIGHTS, type Sight } from './sights.ts';

const EYE = 1.72, ZOOM = [22, 11, 5.5];

export default {
  id: 'binoculars',
  title: { tr: 'Dürbün', en: 'Binoculars' },
  prompt: { tr: 'Dürbünle bak', en: 'Look through the binoculars' },
  hint: { tr: 'Etrafa bak, düğme yaklaştırır. Ortaya aldığın yapı adını söyler; hepsini bul.', en: 'Look around, the button zooms. Whatever you centre tells you its name; find them all.' },
  mode: 'stage',
  tool: { item: 'binoculars' },
  places: [
    { at: [41.01411, 28.98440], headingDeg: 20, name: { tr: 'Dürbün, Topkapı terası', en: 'Telescope, Topkapı terrace' } },
    { at: [41.01974, 29.00796], headingDeg: 285, name: { tr: 'Dürbün, Salacak', en: 'Telescope, Salacak' } },
    { at: [41.02740, 29.06830], headingDeg: 270, name: { tr: 'Dürbün, Çamlıca', en: 'Telescope, Çamlıca' } },
    { at: [41.01838, 28.96432], headingDeg: 50, name: { tr: 'Dürbün, Süleymaniye', en: 'Telescope, Süleymaniye' } },
    { at: [41.03554, 28.98848], headingDeg: 130, name: { tr: 'Dürbün, Gümüşsuyu', en: 'Telescope, Gümüşsuyu' } },
  ],
  setup: (b) => void b.at({ z: -0.65 }, coinTelescope),
  async play(s) {
    const { keys, place } = s, world = s.game.services.tryGet('world'), found = (s.memory.found ??= []) as string[], reach = s.game.services.tryGet('environment')?.visibility ?? 40000;
    s.pose('phone', { hold: 'binoculars' });
    const c = Math.cos(place.yaw), n = Math.sin(place.yaw);
    // World to local: the inverse of what `s.world` does.
    const marks = SIGHTS.flatMap((sight): Array<{ sight: Sight; at: Vec3; far: number }> => {
      if (!world) return [];
      const p = world.toLocal(sight.at), dx = p.x - place.x, dz = p.z - place.z, far = Math.hypot(dx, dz);
      return far < 60 || far > reach ? [] : [{ sight, at: [dx * c - dz * n, sight.y - place.y, dx * n + dz * c], far }];
    });
    let yaw = 0, pitch = 0.02, zoom = 0, held: string | null = null, seen = 0, card: (typeof marks)[number] | null = null;
    s.button({ tr: 'Yaklaştır', en: 'Zoom' });
    s.draw((f) => {
      const { g } = f, cx = f.w / 2, cy = f.h / 2, r = Math.min(f.h * 0.4, f.w * 0.46), gap = f.w > f.h ? r * 0.55 : 0;
      g.fillStyle = '#05080b';
      g.beginPath();
      g.rect(0, 0, f.w, f.h);
      // Two tubes that overlap; the outline is drawn as one shape so that the middle stays open.
      const open = gap ? Math.acos(gap / r) : 0;
      if (gap) {
        g.moveTo(cx - gap + r * Math.cos(open), cy - r * Math.sin(open));
        g.arc(cx - gap, cy, r, -open, open, true);
        g.arc(cx + gap, cy, r, Math.PI - open, Math.PI + open, true);
      } else {
        g.moveTo(cx + r, cy);
        g.arc(cx, cy, r, 0, 7, true);
      }
      g.closePath();
      g.fill('evenodd');
      g.strokeStyle = 'rgb(247 241 230 / .5)';
      g.lineWidth = 1.5;
      g.beginPath();
      for (let i = -4; i <= 4; i++) {
        g.moveTo(cx + i * r * 0.1, cy - (i ? 5 : 12));
        g.lineTo(cx + i * r * 0.1, cy + (i ? 5 : 12));
      }
      g.stroke();
      for (const m of marks) {
        const p = s.project(m.at);
        if (!p || Math.hypot((p.x - cx) / (r + gap), (p.y - cy) / r) > 0.9) continue;
        const on = m === card;
        g.strokeStyle = on ? '#f3d06b' : 'rgb(247 241 230 / .85)';
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x, p.y - 30);
        g.stroke();
        const known = found.includes(m.sight.id) || on;
        f.plate(p.x - 5, p.y - 5, 10, 10, on ? '#f3d06b' : '#ec6aa8', 5);
        if (!known) f.text('?', p.x, p.y - 42, { size: 19, weight: 800 });
        else if (!on) {
          g.shadowColor = '#05080b';
          g.shadowBlur = 6;
          f.text(m.sight.name, p.x, p.y - 42, { size: 14 });
          g.shadowBlur = 0;
        }
      }
      if (!card) return;
      const w = Math.min(470, f.w - 24), y = f.free.y + f.free.h - 100;
      f.plate(cx - w / 2, y, w, 96, 'rgb(12 18 25 / .9)', 10);
      f.text(card.sight.name, cx, y + 22, { size: 21, weight: 800, color: '#f3d06b' });
      f.text(card.sight.about, cx, y + 53, { size: 14.5, weight: 480, max: w - 30 });
      f.text(card.far > 1500 ? `${(card.far / 1000).toFixed(1)} km` : `${Math.round(card.far)} m`, cx, y + 83, { size: 13, color: '#b9bcbd' });
    });
    for (;;) {
      const dt = await s.frame(), fov = ZOOM[zoom]!, slow = fov / 40;
      yaw += (keys.x * dt * 1.5 + keys.look.x) * slow;
      pitch = clamp(pitch + (keys.y * dt * 1.0 + keys.look.y) * slow, -0.5, 0.7);
      if (keys.hit('main') && !keys.pointer?.hit) {
        zoom = (zoom + 1) % ZOOM.length;
        s.sound('ui.click', { bus: 'ui' });
      }
      const dir: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
      s.look({ from: [dir[0] * 0.95, EYE, dir[2] * 0.95 - 0.0], to: [dir[0] * 51, EYE + dir[1] * 50, dir[2] * 51], fov, cut: true });
      let best = 0.09 * (fov / 22) + 0.012;
      card = null;
      for (const m of marks) {
        const l = Math.hypot(...m.at), a = Math.acos(clamp((m.at[0] * dir[0] + (m.at[1] - EYE) * dir[1] + m.at[2] * dir[2]) / l, -1, 1));
        if (a < best) [best, card] = [a, m];
      }
      seen = card && card.sight.id === held ? seen + dt : 0;
      held = card?.sight.id ?? null;
      if (card && seen > 0.6 && !found.includes(card.sight.id)) {
        found.push(card.sight.id);
        s.sound('activity.ding');
        if (found.length === SIGHTS.length) {
          s.earn(2500, 'activity:binoculars');
          s.toast({ tr: 'Bütün ufuk defterinde! 2.500 ₺', en: 'The whole skyline! ₺2,500' });
        }
      }
      s.line({ tr: `Tanıdıkların: ${found.length} / ${SIGHTS.length}`, en: `Sights you know: ${found.length} of ${SIGHTS.length}` });
    }
  },
} satisfies ActivityDef;
