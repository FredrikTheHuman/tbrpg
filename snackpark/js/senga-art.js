// Brett 25 på skjermen: det som er nytt i senga til sola. Månen med bobla, småboblene, kulene under dyna, foten, gjespet og det siste lyset.
// Lages av sky-art.js, som låner bort pennen sin (pen). Reglene står i js/sky/senga.js. Alt følger st på tingene, og tegnerens egen klokke.
import { maanen } from './film/skyer.js';

const IN = '#2A2A55', STREK = 3.5, GUL = '#FFD15C', T = Math.PI * 2;
const LAPP = ['#C9DDF7', '#FFD3DC', '#FFF1C8', '#DCCBF4'];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };

// pen: { ctx, pic, put, at, see, since, glide, shine, zed, emit, ink, fill, disc, box, line, face, heart }. now(): { v, t, still, W, H, sun, decor }
export function createSenga(pen, now) {
  const { ctx, pic, put, at, see, since, glide, shine, zed, emit, ink, fill, disc, box, line, face, heart } = pen, popped = new Map();
  const find = type => now().v.objects.filter(o => o.type === type && !o.off);

  // ---------- månen og bobla under nesa ----------
  // Bobla er en dråpe med flat topp, for noen skal stå på den. w og h er det tingen sier, så føttene alltid står der de skal
  function bubble(o, big) {
    const { t, still } = now(), u = t - since(o).at, w = o.w, h = o.h, shake = o.st === 2 && !still ? (big ? 4 : 2) * Math.sin(t * (big ? 70 : 50)) : 0;
    if (o.st === 3) { if (popped.get(o.id) !== 1) { popped.set(o.id, 1); if (u < 0.3) burst(o, big); } if (!big) { const k = clamp(1 - (u - 0.45) / 0.3); if (k < 1) see(0.5, () => { ctx.beginPath(); ctx.arc(o.x + w / 2, o.y + 30, 6 + (1 - k) * 22, 0, T); ink(ctx, 2.6, '#fff'); }); return; } } else popped.delete(o.id);
    const calm = still ? 0 : Math.sin(t * 2.2 + o.x) * (big ? 1.5 : 2), x = o.x + shake, y = o.y, r = Math.min(w, h) / 2, grow = big ? 1 : o.st === 2 ? 1 + 0.08 * Math.sin(Math.min(1, u * 5) * Math.PI) : 1;
    at(x + w / 2, y, () => {
      const W2 = w / 2, p = () => { ctx.beginPath(); ctx.moveTo(-W2 * 0.55, 0); ctx.lineTo(W2 * 0.55, 0); ctx.bezierCurveTo(W2 * 0.95, 0, W2 + 4, h * 0.22, W2 + calm, h * 0.52); ctx.bezierCurveTo(W2 - 2, h * 0.86, W2 * 0.55, h, 0, h + (big ? 0 : 3)); ctx.bezierCurveTo(-W2 * 0.55, h, -W2 + 2, h * 0.86, -W2 - calm, h * 0.52); ctx.bezierCurveTo(-W2 - 4, h * 0.22, -W2 * 0.95, 0, -W2 * 0.55, 0); ctx.closePath(); };
      p(); fill(ctx, big ? 'rgba(178,238,232,.66)' : 'rgba(205,236,255,.6)'); ctx.save(); p(); ctx.clip(); see(0.55, () => disc(ctx, 0, h * 1.1, W2 * 1.1, big ? '#7FD6CC' : '#A9C8FF', 0, h * 0.45)); see(0.5, () => { ctx.beginPath(); ctx.ellipse(0, 0, W2 * 0.8, 7, 0, 0, T); fill(ctx, '#fff'); }); ctx.restore(); p(); ink(ctx, STREK);
      see(0.95, () => { ctx.beginPath(); ctx.arc(-W2 + r * 0.72, r * 0.8, r * 0.46, Math.PI * 1.02, Math.PI * 1.42); ink(ctx, Math.max(4, r * 0.13), '#fff'); disc(ctx, W2 - r * 0.5, h - r * 0.62, r * 0.09, '#fff'); });
      if (!big) see(0.75, () => { const s = pic('drom', 30, 24, c => { for (const [f, l] of [[IN, 7], ['#fff', 3.2]]) for (const [a, b, q] of [[3, 12, 8], [17, 4, 6]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(a + q, b); c.lineTo(a, b + q); c.lineTo(a + q, b + q); ink(c, l, f); } }); put(s, -15, h * 0.42 + calm); });
    }, 0, grow, big ? 1 : 2 - grow);
  }
  const burst = (o, big) => { const X = o.x + o.w / 2, Y = o.y + o.h / 2; if (!now().still) emit(big ? 22 : 9, i => { const a = i / (big ? 22 : 9) * T, k = big ? 330 : 190; return { x: X + Math.cos(a) * o.w * 0.5, y: Y + Math.sin(a) * o.h * 0.5, vx: Math.cos(a) * k, vy: Math.sin(a) * k - 90, r: big ? 7 : 5, c: i % 2 ? '#B2EEE8' : '#FFFFFF', o: 1, g: 700, max: 0.7 }; }); };
  function moon(o) { // den har sovnet stående på bakken, med nesa mot senga. Smekker bobla, våkner den bittelitt og sovner igjen
    const { t, still } = now(), S = since(o), u = t - S.at, r = 104, big = o.y + o.h, X = o.x + o.w / 2 - 176, woke = o.st === 3 ? clamp(1.6 - u * 1.2) : 0, Y = big - r * 0.94 + (still ? 0 : Math.sin(t * 1.1) * 2.5) - (woke > 0 && u < 0.3 ? Math.sin(u / 0.3 * Math.PI) * 18 : 0);
    const nx = X + 35, ny = Y + 24; ctx.save(); ctx.translate(X, Y); ctx.scale(0.25, 0.25); maanen({ c: ctx, t }, 0, 0, r * 4, { lokk: woke > 0.1 ? mix(1, 0.15, clamp(woke)) : 1, gjesp: o.st === 1 && !still ? 0.35 + 0.2 * Math.sin(t * 5) : 0, look: [2.1, 0.5], ringer: 1, rot: 0.1 + (still ? 0 : Math.sin(t * 1.1) * 0.02) }); ctx.restore();
    disc(ctx, nx, ny, 13, '#F7DDAF', 3, 11); disc(ctx, nx + 5, ny + 3, 3.4, IN); // nesa
    if (o.st !== 3) { const e = o.x + 3, f = o.y + o.h * 0.5; ctx.beginPath(); ctx.moveTo(nx + 4, ny + 1); ctx.quadraticCurveTo((nx + e) / 2, Math.max(ny, f) + 26, e, f - 7); ctx.lineTo(e + 8, f + 14); ctx.quadraticCurveTo((nx + e) / 2 - 8, Math.max(ny, f) + 44, nx + 2, ny + 9); ctx.closePath(); fill(ctx, 'rgba(178,238,232,.9)', 3); }
    if (o.st !== 3) zed(X - 30, Y - r - 4, 3, 2.2);
  }

  // ---------- nattbordet ----------
  // Det er så langt at det tegnes rett på lerretet. Bakken under det (decor med over) tegnes ikke
  function table(d, x0, x1) {
    const x = d.x - 14, y = d.y, a = Math.max(x, x0 - 60), b = Math.min(d.x + d.w + 1500, x1 + 60); if (b <= a) return; const h = d.h + 300;
    ctx.beginPath(); ctx.rect(d.x + 8, y + 20, b - d.x - 8 + 80, h); fill(ctx, '#C58D8F'); ink(ctx, STREK);
    for (let i = 0, X = d.x + 40; X < b; X += 372, i++) if (X + 340 > a) for (let j = 0; j < 2; j++) { const Y = y + 74 + j * 178; ctx.beginPath(); ctx.roundRect(X, Y, 336, 150, 18); fill(ctx, '#D9A3A0'); ink(ctx, STREK); see(0.45, () => { ctx.beginPath(); ctx.roundRect(X + 13, Y + 12, 310, 126, 12); ink(ctx, 3, '#F3CDC4'); }); heart(ctx, X + 168, Y + 72, 15, '#FFD66B', STREK); }
    ctx.beginPath(); ctx.roundRect(x, y, b - x + 80, 34, [10, 0, 0, 12]); fill(ctx, '#EDC0AE'); ink(ctx, STREK);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 1, b - x + 80, 60); ctx.clip(); ctx.fillStyle = '#FFFBF5'; ctx.beginPath(); ctx.rect(x + 2, y + 1, b - x + 80, 9); const s = Math.max(0, Math.floor((a - d.x) / 34) - 1); for (let X = d.x + s * 34; X < b + 40; X += 34) { ctx.moveTo(X + 30, y + 9); ctx.arc(X + 14, y + 9, 16, 0, Math.PI); } ctx.fill(); ctx.fillStyle = '#EDC0AE'; ctx.beginPath(); for (let X = d.x + s * 34; X < b + 40; X += 34) { ctx.moveTo(X + 17, y + 15); ctx.arc(X + 14, y + 15, 3.4, 0, T); } ctx.fill(); ctx.restore(); line(ctx, STREK, IN, x + 6, y, b + 80, y);
    // tingene til sola: ei bok om sauer, og solbriller
    at(d.x + 40, y, () => put(pic('sauebok', 96, 40, c => { box(c, 0, 20, 96, 20, 4, '#7FC4E8', STREK); box(c, 8, 24, 86, 12, 2, '#FFFEFA', 2.6); box(c, 8, 0, 78, 20, 4, '#F58FA9', STREK); box(c, 14, 4, 71, 12, 2, '#FFFEFA', 2.6); }), 0, -40));
    at(d.x + d.w - 130, y, () => put(pic('solbriller', 110, 44, c => { for (const e of [27, 83]) { c.beginPath(); c.roundRect(e - 23, 6, 46, 36, [8, 8, 18, 18]); fill(c, '#3A2F72', STREK + 1); c.globalAlpha = 0.6; line(c, 5, '#A9C8FF', e - 11, 26, e + 3, 13); c.globalAlpha = 1; } line(c, 6, IN, 50, 13, 60, 13); line(c, 5, IN, 4, 10, -2, 2); line(c, 5, IN, 106, 10, 112, 2); }, 8), 0, -44));
  }

  // ---------- kulene under dyna ----------
  function bump(o) { // en tå på vandring under lappeteppet. Den dirrer inne ved rullen først
    const { t, still } = now(), u = t - since(o).at; if (!o.st) return; const warn = o.st === 1, up = warn ? clamp(u / 0.5) * (0.75 + (still ? 0 : 0.25 * Math.abs(Math.sin(t * 24)))) : 1, w = o.w + 34, h = (o.h + 13) * up, X = o.x + o.w / 2 + (warn && !still ? Math.sin(t * 43) * 5 : 0), Y = o.y + o.h + 3, lean = warn ? 0 : -9;
    const p = () => { ctx.beginPath(); ctx.moveTo(X - w / 2, Y); ctx.bezierCurveTo(X - w * 0.3, Y, X - w * 0.36 + lean, Y - h, X + lean, Y - h); ctx.bezierCurveTo(X + w * 0.36 + lean, Y - h, X + w * 0.3, Y, X + w / 2, Y); };
    p(); ctx.closePath(); fill(ctx, '#F9BFD0'); ctx.save(); p(); ctx.closePath(); ctx.clip(); LAPP.forEach((f, i) => { const s = still ? 0 : -(t * 90) % 26; ctx.fillStyle = f; ctx.fillRect(X - w / 2 + i * 26 + s, Y - h, 24, h); }); ctx.restore(); p(); ink(ctx, STREK);
    see(0.9, () => { for (const e of [-1, 0, 1]) { ctx.beginPath(); ctx.arc(X + lean + e * 13, Y - h + 9 + Math.abs(e) * 4, 5.5, Math.PI * 1.1, Math.PI * 1.9); ink(ctx, 2.6, IN); } });   // det er tær der inne
    if (!warn && !still) for (let i = 0; i < 3; i++) { const q = (t * 3 + i / 3) % 1; see(1 - q, () => { ctx.beginPath(); ctx.moveTo(X + w / 2 + 6 + q * 34, Y - 8 - i * 9); ctx.lineTo(X + w / 2 + 26 + q * 34, Y - 8 - i * 9); ink(ctx, 3.4, '#fff'); }); }
  }

  // ---------- foten ----------
  const toes = o => [36, 28, 20, 0].map((d, i) => ({ x: Math.round(o.x + i * o.w / 4), y: o.y + d, w: Math.round(o.w / 4) }));
  function foot(o) {
    const { v, t, still } = now(), u = t - since(o).at, dy = v.objects.find(q => q.type === 'dyne'), free = !dy || dy.st === 3, gone = free && dy ? clamp((t - since(dy).at) / 0.7) : 0, floor = o.y + o.h;
    if (free) toes(o).forEach((q, i) => { // hver tå er akkurat så høy som den er å stå på
      const big = i === 3, on = v.players.some(p => p.ground && !p.away && Math.abs(p.y + 40 - q.y) < 5 && p.x + 30 > q.x && p.x + 6 < q.x + q.w), h = floor - q.y + 14, k = o.st === 1 ? 0.13 : on ? 0.09 : 0.05, a = still ? 0 : Math.sin(t * (o.st === 1 ? 34 : on ? 22 : 3 + i * 0.4) + i * 1.3) * k, kick = o.st === 2 ? Math.sin(clamp(u / 0.27) * Math.PI) : 0;
      at(q.x + q.w / 2, floor + 14, () => put(pic(`storetaa${i}`, q.w, h, (c, w, H) => {
        const b = 2; box(c, b, 0, w - 2 * b, H + 20, [w * 0.46, w * 0.46, 0, 0], GUL, STREK); c.save(); c.beginPath(); c.roundRect(b, 0, w - 2 * b, H + 20, w * 0.46); c.clip(); c.globalAlpha = 0.35; c.fillStyle = '#E59F33'; c.fillRect(w - 11, 0, 12, H + 20); c.globalAlpha = 1; c.restore();
        c.beginPath(); c.roundRect(w * 0.26, 5, w * 0.48, big ? 21 : 13, [w * 0.24, w * 0.24, 6, 6]); fill(c, '#FFF3C9', 2.8); c.globalAlpha = 0.7; for (const e of [0.24, 0.76]) disc(c, w * e, big ? 38 : 25, 4.6, '#FF9D7A', 0, 3); c.globalAlpha = 1; c.beginPath(); c.moveTo(w * 0.36, H - 20); c.quadraticCurveTo(w / 2, H - 15, w * 0.64, H - 20); ink(c, 2.6, '#E59F33');
      }, 7), -q.w / 2, -h), a + kick * 0.5, 1, 1 + kick * 0.9);
      if (big && o.st !== 2) at(q.x + q.w / 2, q.y + 40, () => put(pic('taafjes' + (o.st || on ? 1 : 0), 40, 30, c => face(c, 20, 12, 0.9, o.st || on ? 'fnis' : 'sov')), -20, -10), a);   // stortåa har et ansikt, for den er kilen
    });
    if (free && o.st === 0 && !still) { const g = clamp(o.k / 3); for (let i = 0; i < 2 + Math.round(g * 3); i++) { const q = (t * (0.7 + g) + i / 4) % 1; see(Math.sin(q * Math.PI) * (0.45 + g * 0.5), () => { const X = o.x + hash(i + 3) * o.w, Y = o.y + 20 - q * 40; ctx.beginPath(); ctx.moveTo(X, Y); ctx.quadraticCurveTo(X + 9, Y - 6, X, Y - 12); ctx.quadraticCurveTo(X - 9, Y - 18, X, Y - 24); ink(ctx, 5.4, IN); ink(ctx, 2.4, '#fff'); }); } }   // det kribler
    if (o.st === 1) for (let i = 0; i < 5 && !still; i++) { const q = (t * 2.2 + i / 5) % 1; see(1 - q, () => at(o.x + o.w / 2 + (hash(i) - 0.5) * (o.w + 60), o.y - 10 - q * 60, () => put(pic('ha', 22, 22, c => { c.beginPath(); c.arc(11, 6, 8, 0.15, Math.PI - 0.15); c.closePath(); ink(c, 7, IN); fill(c, '#B3404F', 3); }), -11, -11), (hash(i + 9) - 0.5) * 1.2)); }
    if (gone < 1) { // dyna ligger over til den dras av, og det rører seg under der
      const X = o.x - 26 - gone * gone * 900, w = o.w + 60, h = o.h + 10, wig = still ? 0 : Math.sin(t * 2.6) * 3, p = () => { ctx.beginPath(); ctx.moveTo(X, floor + 2); ctx.quadraticCurveTo(X + 4, floor - h * 0.62, X + w * 0.24, floor - h * 0.62 + wig); ctx.quadraticCurveTo(X + w * 0.48, floor - h * 0.7, X + w * 0.6, floor - h * 0.95 - wig); ctx.quadraticCurveTo(X + w * 0.84, floor - h * 1.12 - wig, X + w * 0.93, floor - h * 0.5); ctx.quadraticCurveTo(X + w * 0.97, floor - 6, X + w, floor + 2); ctx.closePath(); };
      p(); fill(ctx, '#C9DDF7'); ctx.save(); p(); ctx.clip(); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.roundRect(X + i * 34 + (j % 2) * 10 - 8, floor - h * 1.15 + j * 34, 31, 31, 8); fill(ctx, LAPP[(i + j * 2) % 4]); } ctx.restore(); p(); ink(ctx, STREK);
    }
  }

  // ---------- gjespet: lufta går inn, og så ut igjen ----------
  const yawning = () => { const { v } = now(), k = v.objects.find(o => o.type === 'klokke'), z = v.objects.find(o => o.type === 'sol'); const q = k && since(k); return q && z && !z.st && k.st === 0 && k.u > 0 ? q : null; };
  const gape = () => { const q = yawning(); if (!q) return 0; const u = now().t - q.at; return u < 0.8 ? clamp(u / 0.35) * 0.7 : u < 1.7 ? 1 : clamp(1 - (u - 1.7) / 0.5); };
  function wind() {
    const q = yawning(), { t, sun, still } = now(); if (!q || !sun || still) return; const u = t - q.at, inn = u > 0.15 && u < 1.23, blow = u >= 1.23 && u < 2; if (!inn && !blow) return; const X = sun.x + 6, Y = sun.y + sun.r * 0.42;
    for (let i = 0; i < 18; i++) { const a = Math.PI * (0.02 + i / 17 * 0.96) + (i % 2) * 0.05, d = sun.r * 2.6, f = (t * (blow ? 2.6 : 1.9) + hash(i)) % 1, k = blow ? f : 1 - f, r0 = 40 + k * d, r1 = r0 + 46; see(Math.sin(f * Math.PI) * 0.85, () => { ctx.beginPath(); for (const [r, m] of [[r0, 'moveTo'], [r1, 'lineTo']]) ctx[m](X + Math.cos(a) * r * (i % 3 ? 1 : -1), Y + Math.sin(a) * r * 0.34 - r * 0.1); ink(ctx, 6.4, IN); ink(ctx, 3.2, '#fff'); }); }
  }

  // ---------- det siste lyset: alt blir gull og så hvitt, og der begynner filmen ----------
  function dawn() {
    const z = find('sol')[0], { t } = now(); if (!z || z.st !== 3) return; const u = t - since(z).at, a = clamp((u - 0.7) / 1.9), k = a * a * (3 - 2 * a); if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = k; ctx.fillStyle = '#FFF6DA'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
  }

  return {
    forget() { popped.clear(); },
    behind(x0, x1) { for (const d of now().decor) if (d.kind === 'nattbord') table(d, x0, x1); for (const o of find('boble')) if (!small(o)) moon(o); },
    back() { for (const o of find('boble')) bubble(o, !small(o)); for (const o of find('bule')) bump(o); for (const o of find('fot')) foot(o); },
    front: wind, dawn, gape, hasFoot: () => find('fot').length > 0,
  };
}
const small = o => o.id !== 'boble';
