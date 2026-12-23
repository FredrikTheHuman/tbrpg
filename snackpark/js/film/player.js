// Filmspilleren: drawFilm() tegner ett øyeblikk av en film. Samme inn gir alltid samme bilde.
//
//   drawFilm(ctx, 'intro', 12.4, cast, { w, h, dpr, calm, more })
//     cast   [{ id, char, name, me }], i den rekkefølgen de kom inn i rommet. 1 til 10
//     w, h   bildet i CSS-piksler. calm: prefers-reduced-motion. more: kommer det flere brett etter denne filmen?
//
// En film (js/film/<navn>.js) er { id, name, seconds, sounds, lines, draw(k) }. Alt om det står i overskriften til kit.js og her:
//   lines   [{ from, to, text, by }]. by: 'dora', 'forste', 'siste', 'alle', noe filmen setter med k.mark ('hotell'), eller nummeret i cast gir snakkeboble. Uten by: fortellerlinje nederst
//           less: teksten når det ikke kommer flere brett. lift: løft bobla så mye over den som snakker, når noe annet skal synes der. aside: skyv den så mye til siden. wide: største bredde på bobla i bokstavhøyder (15), så den deler seg i to linjer før den dekker noe viktig
//   draw(k) k er scenen: k.t, k.n, k.cast, k.c (lerretet), k.calm, k.more, og funksjonene under
import { snack, clamp, ramp, ease, ink, fill, fade, FONT, IN, CR, WH } from './kit.js';
import { door } from './door.js';
import { FILMS, more as goesOn } from './filmer.js';

const WIDE = 960, TALL = 540;
const SIDE = 250, TOP = 66; // hjørnet oppe til høyre, der «Hopp over» ligger (CSS-piksler)

export function drawFilm(ctx, name, t, cast, { w, h, dpr = 1, calm = false, more = goesOn(name) } = {}) {
  const film = FILMS[name], who = cast?.length ? cast.slice(0, 10) : [{ id: 'p1', char: 8 }], n = who.length;
  t = clamp(t, 0, film.seconds);
  const px = Math.min(w / WIDE, h / TALL); // CSS-piksler per enhet i scenen: hele scenen er alltid med, og resten er luft rundt
  const anchors = {}; let cam = [0, 0, 1, 0], sx = 0, sy = 0;
  const toScreen = (x, y) => { const [cx, cy, z, r] = cam, dx = (x - cx) * z, dy = (y - cy) * z, c = Math.cos(r), s = Math.sin(r); return [w / 2 + (dx * c - dy * s + sx) * px, h / 2 + (dx * s + dy * c + sy) * px]; };

  const k = {
    c: ctx, t, n, cast: who, calm, more, px, seconds: film.seconds,
    size: n <= 3 ? 92 : n <= 6 ? 80 : n <= 8 ? 70 : 64, // høyden på en snack, mindre når det er mange
    view: { l: 0, r: 0, t: 0, b: 0, w: 0, h: 0 },       // det synlige utsnittet av scenen akkurat nå. Mal bakgrunner helt ut hit
    toScreen,
    // Kameraet: se på (x, y), z ganger så nært. Kall det igjen for et nytt lag med annen parallakse.
    cam(x = 0, y = 0, z = 1, rot = 0) {
      cam = [x, y, z, rot];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.translate(w / 2 + sx * px, h / 2 + sy * px); if (rot) ctx.rotate(rot); ctx.scale(px * z, px * z); ctx.translate(-x, -y);
      const grow = 1 + Math.abs(rot) * 1.6, vw = w / px / z * grow + 24, vh = h / px / z * grow + 24;
      Object.assign(k.view, { l: x - vw / 2, r: x + vw / 2, t: y - vh / 2, b: y + vh / 2, w: vw, h: vh });
    },
    // Tegn i skjermen i stedet for i scenen, i CSS-piksler: paint(c, w, h)
    screen(paint) { ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); paint(ctx, w, h); ctx.restore(); },
    // Rist fra sekund a. Kalles før k.cam. Står stille for dem som har bedt om mindre bevegelse.
    shake(a, long = 0.4, amp = 9) { const u = (t - a) / long; if (calm || u <= 0 || u >= 1) return; const q = amp * (1 - u) ** 2; sx += Math.sin(t * 71) * q; sy += Math.cos(t * 83) * q; },
    // Ett mykt lysglimt fra sekund a. Aldri brått, og svakere for dem som har bedt om det.
    flash(a, long = 0.9, color = '#FFF3C4', strong = 0.55) { fade(k, (calm ? 0.35 : 1) * strong * ramp(t, a, a + 0.16) * (1 - ramp(t, a + 0.16, a + long)), color); },
    // Plassene i en rad: n x-verdier med midten i x. gap: luft, der 1 er skulder ved skulder. max: største bredde
    row(x = 0, { gap = 1.12, max = 760, count = n } = {}) { const s = count > 1 ? Math.min(k.size * gap, max / (count - 1)) : 0; return Array.from({ length: count }, (_, i) => x + (i - (count - 1) / 2) * s); },
    // Snack nummer i fra lista, med føttene i (x, y). opts: se kit.js. anchor: false når det ikke er den ordentlige (i en tenkeboble)
    snack(i, x, y, { size = k.size, anchor = true, ...opts } = {}) {
      snack(ctx, who[i].char, x, y, size, t + i * 0.37, opts);
      if (anchor) k.mark(i, x, y - size * 1.18);
    },
    door(x, y, { size = 168, anchor = true, time = t, ...opts } = {}) { door(ctx, x, y, size, time, opts); if (anchor) k.mark('dora', x, y - size * 1.3); },
    // Hvor bobla til en som snakker, skal peke. Skjer av seg selv i k.snack og k.door.
    mark(id, x, y) { const p = toScreen(x, y); anchors[id] = p; if (id === 0) anchors.forste = p; if (id === n - 1) anchors.siste = p; },
  };

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = IN; ctx.fillRect(0, 0, Math.ceil(w * dpr), Math.ceil(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  k.cam();
  film.draw(k);
  sx = sy = 0;
  if (!film.raw) fade(k, Math.max(1 - ramp(t, 0, 0.5, ease.jevn), ramp(t, film.seconds - 0.4, film.seconds, ease.jevn))); // raw: filmen ordner begynnelse og slutt selv
  for (const q of film.lines || []) if (t >= q.from && t < q.to) speak(k, q, (!more && q.less) || q.text, anchors, w, h);
  ctx.restore();
  return anchors; // hvor de som er med, er på skjermen (til testene)
}

// ---------- teksten. Alltid i skjermens egne mål, så den er like lett å lese på en liten telefon ----------
export const textSize = (w, h) => clamp(Math.min(w / WIDE, h / TALL) * 36, 20, 42);
function speak(k, q, text, anchors, w, h) {
  const size = textSize(w, h), born = k.calm ? ramp(k.t, q.from, q.from + 0.2) : ramp(k.t, q.from, q.from + 0.3, ease.sprett), gone = ramp(k.t, q.to - 0.18, q.to, ease.jevn);
  const points = q.by === undefined ? [] : q.by === 'alle' ? [...new Set([0, k.n >> 1, k.n - 1])].map((i) => anchors[i]).filter(Boolean) : [anchors[q.by]].filter(Boolean);
  k.screen((c) => {
    c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const rows = wrap(c, text, Math.min(w - 48, points.length ? size * (q.wide || 15) : size * 24)), bw = Math.max(...rows.map((r) => c.measureText(r).width)) + size * 1.5, bh = rows.length * size * 1.2 + size * 0.75, edge = 10;
    const floor = Math.min(h - edge, h / 2 + (TALL / 2) * k.px + bh * 0.6); // på høykant: rett under scenen, ikke helt nederst
    let x = w / 2, y = floor - bh;
    if (points.length) {
      x = clamp(points.reduce((s, p) => s + p[0], 0) / points.length + (q.aside || 0) * k.px, bw / 2 + edge, w - bw / 2 - edge);
      y = clamp(Math.min(...points.map((p) => p[1])) - bh - size * 0.75 - (q.lift || 0) * k.px, edge, floor - bh);
      if (y < TOP && x + bw / 2 > w - SIDE) { if (w - SIDE - bw > edge) x = w - SIDE - bw / 2; else y = TOP; }
    }
    c.globalAlpha = Math.min(1, born) * (1 - gone);
    c.translate(x, y + bh / 2); c.scale(0.8 + 0.2 * born, 0.8 + 0.2 * born); c.translate(-x, -y - bh / 2);
    const lw = Math.max(3, size * 0.14);
    const tails = points.map(([px, py]) => { const from = clamp(px, x - bw / 2 + size * 1.1, x + bw / 2 - size * 1.1); return [from, clamp(px + (from - px) * 0.25, from - size * 1.8, from + size * 1.8), Math.max(y + bh + size * 0.35, Math.min(py, y + bh + size * 1.1 + (q.lift || 0) * k.px))]; });
    const tail = ([from, tx, ty], up) => { c.beginPath(); c.moveTo(from - size * 0.38, y + bh - up); c.lineTo(tx, ty); c.lineTo(from + size * 0.38, y + bh - up); c.closePath(); };
    for (const p of tails) { tail(p, lw); ink(c, lw * 2); }
    c.beginPath(); c.roundRect(x - bw / 2, y, bw, bh, points.length ? Math.min(bh / 2, size * 0.9) : size * 0.55); fill(c, points.length ? WH : CR, lw);
    for (const p of tails) { tail(p, lw); c.fillStyle = WH; c.fill(); }
    c.fillStyle = IN; rows.forEach((r, i) => c.fillText(r, x, y + bh / 2 + (i - (rows.length - 1) / 2) * size * 1.2 + size * 0.05));
  });
}
function wrap(c, text, max) { // deler jevnt, så ikke ett ord blir hengende alene, og aldri i flere linjer enn det trengs
  const all = c.measureText(text).width; if (all <= max) return [text];
  const words = text.split(' '), least = Math.ceil(all / max); let rows = [];
  for (let limit = Math.max(max * 0.55, all / least * 1.12); ; limit *= 1.1) {
    rows = ['']; for (const q of words) { const now = rows[rows.length - 1]; if (now && c.measureText(`${now} ${q}`).width > Math.min(max, limit)) rows.push(q); else rows[rows.length - 1] = now ? `${now} ${q}` : q; }
    if (rows.length <= least || limit >= max) return rows;
  }
}
