// Døra. Den samme som i enden av hvert brett og i brett 10, bare større, og med mye mer på hjertet.
//
//   door(c, x, y, h, t, opts)     (x, y) er bakken midt mellom beina, h er høyden på selve døra
//     mood    en av HUMOR, eller ['sur', 'glad', 0.4] for å gli fra den ene til den andre
//     face    0..1. 0 er en helt vanlig dør med krans, 1 har øyne, og kransen er blitt en munn
//     look    [-1..1, -1..1] hvor den ser
//     legs    0..1 hvor langt beina er ute
//     gait    'sta' | 'tass' (lister seg) | 'lop'. way: -1 eller 1, hvilken vei den går. ph: egen takt, ellers går den av t
//     open    0..1 hvor åpen den er. inni: 'morkt' | 'lys' | 'natt', det man ser gjennom åpningen
//     star    null, eller hvor mye stjerna inni lyser (0..2). Er døra lukket, skinner det ut av nøkkelhullet
//     talk    true mens den snakker. squash høydefaktor, tilt vinkel, cap hvor høyt snølua letter (minus: ned over øynene)
//     blush, tear   legges oppå humøret. skjerf: 0..1 på halsen (den låsen henger foran), way sier hvor enden blafrer. istapp: 0..1 under nesa. natt: 0..1 nattlue utenpå snøen
import { TAU, IN, TE, YE, RD, PK, clamp, mix, ink, fill, box, disc, line, put, glow, star as drawStar, faded } from './kit.js';

// lid: hvor lukket øynene er. brow: > 0 sinte bryn, < 0 bekymrede. up: hvor høyt brynene sitter. pupil: størrelsen.
// rx, ry, bend: kransen som munn, bend > 0 er smil. shut: øynene smiler igjen (^ ^)
export const HUMOR = {
  sov:    { lid: 1,    brow: -0.14, up: 1,   pupil: 1,    rx: 6,  ry: 4,   bend: 2,   blush: 0.3, tear: 0, tongue: 0, shut: 0 },
  sur:    { lid: 0.34, brow: 0.5,   up: 0,   pupil: 1,    rx: 9,  ry: 3.4, bend: -5,  blush: 0,   tear: 0, tongue: 0, shut: 0 },
  lur:    { lid: 0.46, brow: 0.32,  up: 1,   pupil: 0.95, rx: 11, ry: 3,   bend: 5,   blush: 0,   tear: 0, tongue: 0, shut: 0 },
  redd:   { lid: 0,    brow: -0.42, up: 3,   pupil: 0.6,  rx: 7,  ry: 7.5, bend: -1,  blush: 0,   tear: 0, tongue: 0, shut: 0 },
  lei:    { lid: 0.26, brow: -0.5,  up: 0,   pupil: 1.3,  rx: 8,  ry: 3,   bend: -6,  blush: 0,   tear: 1, tongue: 0, shut: 0 },
  sliten: { lid: 0.6,  brow: -0.3,  up: 0,   pupil: 0.9,  rx: 8,  ry: 5.5, bend: -2,  blush: 0.2, tear: 0, tongue: 1, shut: 0 },
  glad:   { lid: 0,    brow: -0.16, up: 3,   pupil: 1.25, rx: 12, ry: 5,   bend: 7,   blush: 0.7, tear: 0, tongue: 0, shut: 0 },
  rort:   { lid: 0,    brow: -0.4,  up: 2,   pupil: 1.4,  rx: 9,  ry: 3,   bend: 3,   blush: 1,   tear: 1, tongue: 0, shut: 0 },
  salig:  { lid: 0,    brow: -0.2,  up: 4,   pupil: 1.2,  rx: 12, ry: 4,   bend: 8,   blush: 1,   tear: 0, tongue: 0, shut: 1 },
  fryd:   { lid: 0,    brow: -0.2,  up: 5,   pupil: 1.2,  rx: 12, ry: 6.5, bend: 6,   blush: 0.8, tear: 0, tongue: 1, shut: 0 }, // tunga ute i fartsvinden
  stum:   { lid: 0,    brow: -0.05, up: 4,   pupil: 0.8,  rx: 5,  ry: 4.5, bend: 0,   blush: 0,   tear: 0, tongue: 0, shut: 0 },
};
function humor(m) {
  if (!Array.isArray(m)) return HUMOR[m] || HUMOR.sur;
  const a = HUMOR[m[0]], b = HUMOR[m[1]], q = clamp(m[2]), out = {};
  for (const n in a) out[n] = mix(a[n], b[n], q);
  return out;
}

const W = 60, H = 80;

export function door(c, x, y, h, t, { mood = 'sur', face = 1, look = [0, 0], legs = 1, gait = 'sta', way = 1, ph, open = 0, inni = 'morkt', star = null, skjerf = 0, istapp = 0, natt = 0, talk = false, squash = 1, tilt = 0, cap = 0, blush = 0, tear = 0 } = {}) {
  const M = humor(mood), u = h / H, run = gait === 'lop', sneak = gait === 'tass', p = ph ?? t * (run ? 21 : 6.5), s = Math.sin(p);
  const reach = legs * (sneak ? 17 : 12), bob = legs * (run ? Math.abs(Math.cos(p)) * 7 : sneak ? Math.abs(s) * 5 : 0);
  put(c, x, y, () => {
    // beina, med de røde skoene
    if (legs > 0.02) for (const f of [-1, 1]) {
      const swing = run ? f * s * 17 : sneak ? f * Math.cos(p) * 13 : f * 2, up = run ? Math.max(0, f * Math.cos(p) * way) * 11 : sneak ? Math.max(0, f * s * way) * 15 : 0;
      const hx = f * 13, hy = -reach - bob - 1, fx = hx + swing * legs, fy = -4 - up * legs;
      c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo((hx + fx) / 2 + way * (4 + up * 0.7), (hy + fy) / 2 - up * 0.3, fx, fy); ink(c, 7);
      put(c, fx + way * 4 * (gait === 'sta' ? f * 0.8 * way : 1), fy + 1, () => { c.beginPath(); c.ellipse(0, 0, 10.5, 5.8, 0, 0, TAU); fill(c, RD, 3.6); faded(c, 0.6, () => line(c, 2.4, '#FF9A8E', -4, -2, 1, -3)); }, up * 0.02 * way);
    }
    c.translate(0, -reach - bob); c.rotate(tilt + (run ? way * 0.12 + s * 0.035 : sneak ? way * 0.05 + s * 0.03 : 0)); c.scale(2 - squash, squash);
    // karmen og det man ser gjennom den
    box(c, -W / 2 - 7, -H - 4, W + 14, H + 5, [W / 2, W / 2, 3, 3], '#8A4A20', 4.5);
    if (open > 0.01) {
      const hole = () => { c.beginPath(); c.roundRect(-W / 2 + 1, -H + 4, W - 2, H - 4, [W / 2, W / 2, 0, 0]); };
      hole(); fill(c, { lys: '#FFDE7A', natt: '#2A2C5E' }[inni] || '#2B1A33', 3.5); c.save(); hole(); c.clip();
      if (inni === 'lys') disc(c, 0, 0, W * 0.42, '#FFF3C4', 0, H * 0.72);
      if (inni === 'natt') { c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(-26 + (i * 23) % 53, -H + 8 + ((i * 31 + t * 16) % 74), 1.7, 0, TAU); c.fill(); } }
      if (star !== null) drawStar(c, 0, -H * 0.42, 15, t, { lit: star });
      c.restore();
    }
    // dørbladet, med ansiktet på. Det svinger om hengslene til venstre.
    c.save(); if (open > 0.01) { c.translate(-W / 2 + 1, 0); c.transform(1 - 0.76 * clamp(open), -0.1 * open, 0, 1, 0, 0); c.translate(W / 2 - 1, 0); }
    leaf(c, M, t, face, look, talk, star !== null && open < 0.15 ? clamp(star) : 0);
    c.restore();
    // øynene sitter over kransen, og snølua over der igjen
    if (istapp > 0.02) { const l = 17 * istapp; c.beginPath(); c.moveTo(-5, -51); c.quadraticCurveTo(-2.4, -51 + l * 0.5, 0, -51 + l); c.quadraticCurveTo(2.4, -51 + l * 0.5, 5, -51); c.closePath(); fill(c, '#C9ECFA', 3); }
    snowcap(c, cap, t, run);
    if (natt > 0.02) nightcap(c, cap, t, natt);
    if (M.blush * face + blush > 0.02 && open < 0.5) { const b = Math.sqrt(clamp(M.blush * face + blush)); faded(c, 0.9, () => { disc(c, -22, -43, 6.4 * b, PK, 0, 4.3 * b); disc(c, 22, -43, 6.4 * b, PK, 0, 4.3 * b); }); } // vokser i stedet for å bli gjennomsiktig: rosa over grønt blir grått
  }, 0, u);

  function leaf(q, m, time, f, [lx, ly], says, shine) {
    box(q, -W / 2 + 1, -H + 4, W - 2, H - 4, [W / 2, W / 2, 0, 0], TE, 3.5);
    line(q, 2.5, 'rgba(29,26,43,.35)', -W * 0.17, -H + 12, -W * 0.17, -2); line(q, 2.5, 'rgba(29,26,43,.35)', W * 0.17, -H + 12, W * 0.17, -2);
    if (skjerf > 0.01) scarf(q, skjerf, time);
    // kransen: en rund krans når den er dør, og leppene når den er seg selv
    const talkY = says ? 2.5 + Math.abs(Math.sin(time * 11)) * 5 : 0, rx = mix(12.5, m.rx, f), ry = mix(12.5, Math.max(m.ry, says ? talkY : 0), f), bend = mix(0, m.bend, f), y0 = mix(-51, -36.5, f);
    const lip = (a) => { const cx = Math.cos(a) * rx, low = Math.sin(a) * ry; return [cx, y0 + low + bend * (0.5 - (cx / rx) ** 2)]; };
    const ring = () => { q.beginPath(); for (let i = 0; i <= 24; i++) { const [a, b] = lip(i / 24 * TAU); q[i ? 'lineTo' : 'moveTo'](a, b); } q.closePath(); };
    const thick = mix(7.4, 5.2, f); ring(); if (f > 0.4) { q.fillStyle = '#5A1630'; q.fill(); }
    if (m.tongue * f > 0.3) { q.beginPath(); q.roundRect(-4, y0 + 1, 11, 15, [0, 0, 6, 6]); fill(q, '#FF7F95', 3); }
    ring(); ink(q, thick + 5); ring(); ink(q, thick, '#3FB56B');
    for (let i = 0; i < 6; i++) { const [a, b] = lip(i * TAU / 6 + 0.3); disc(q, a, b, mix(2, 1.7, f), RD); }
    if (f > 0.6 && ry < 4.6) { q.beginPath(); q.moveTo(-rx * 0.9, y0 + bend * -0.3); q.quadraticCurveTo(0, y0 + bend * 1.3, rx * 0.9, y0 + bend * -0.3); ink(q, 2.6); }
    // låsen
    const ly0 = mix(-H * 0.36, -16.5, f), hole = shine > 0.2 ? '#FFF6C9' : IN;
    if (shine > 0.02) glow(q, 0, ly0 + 1, 25, '255,222,110', 0.9 * shine);
    box(q, -8, ly0 - 9, 16, 21, 4, YE, 3); q.fillStyle = hole; q.beginPath(); q.arc(0, ly0 - 1.5, 3, 0, TAU); q.fill(); q.fillRect(-1.5, ly0, 3, 7);
    if (shine > 0.02) faded(q, 0.55 * shine, () => { q.beginPath(); q.moveTo(-2, ly0); q.lineTo(-17, ly0 + 40); q.lineTo(17, ly0 + 40); q.lineTo(2, ly0); q.closePath(); const g = q.createLinearGradient(0, ly0, 0, ly0 + 40); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,240,170,0)'); q.fillStyle = g; q.fill(); });
    if (f > 0.02) eyes(q, m, time, f, lx, ly);
  }
  function eyes(q, m, time, f, lx, ly) {
    const r = 9.6 * Math.min(1, f * 1.15), blink = m.shut < 0.5 && (time + 0.8) % 3.1 < 0.13 ? 1 : 0, lid = Math.max(clamp(m.lid), blink), y = -57.5;
    for (const d of [-1, 1]) {
      const ex = d * 10.8;
      if (m.shut > 0.5) { q.beginPath(); q.arc(ex, y + 3, r * 0.8, Math.PI * 1.1, Math.PI * 1.9); ink(q, 4.2); }
      else if (m.lid > 0.97) { disc(q, ex, y, r, '#17807C', 3.7); q.beginPath(); q.arc(ex, y - 3, r * 0.72, Math.PI * 0.12, Math.PI * 0.88); ink(q, 3.8); } // sover
      else {
        disc(q, ex, y, r, '#fff', 3.7);
        q.save(); q.beginPath(); q.arc(ex, y, r, 0, TAU); q.clip();
        const px = ex + lx * 4.4, py = y + 1 + ly * 4, pr = 3.9 * m.pupil * Math.min(1, f);
        disc(q, px, py, pr, IN); if (m.pupil > 1.1) disc(q, px + pr * 0.35, py - pr * 0.4, pr * 0.34, '#fff');
        if (lid > 0.02) { const down = y - r + 2 * r * lid; put(q, ex, down, () => { q.fillStyle = '#17807C'; q.fillRect(-r * 1.6, -r * 3, r * 3.2, r * 3); line(q, 3, IN, -r * 1.5, 0, r * 1.5, 0); }, d * m.brow * -0.55); }
        q.restore(); q.beginPath(); q.arc(ex, y, r, 0, TAU); ink(q, 3.7);
      }
      const by = y - r - 2.5 - m.up; line(q, 4.6, IN, ex + d * 7.5 * f, by - m.brow * 7, ex - d * 6.5 * f, by + m.brow * 7);
      const wet = Math.max(m.tear, tear); if (wet > 0.05) { const drop = (time * 0.55 + (d > 0 ? 0 : 0.45)) % 1, ty = y + r + drop * 26; faded(q, wet * Math.sin(Math.min(1, drop * 1.5) * Math.PI * 0.5) * (1 - drop ** 4), () => { q.beginPath(); q.moveTo(ex + d * 3, ty - 6); q.quadraticCurveTo(ex + d * 3 + 5.5, ty + 2, ex + d * 3, ty + 4); q.quadraticCurveTo(ex + d * 3 - 5.5, ty + 2, ex + d * 3, ty - 6); q.closePath(); fill(q, '#8FDCF2', 2.6); }); }
    }
  }
  function scarf(q, on, time) { // rundt hele bladet, under kransen. Låsen henger foran som en nål
    const w = (W + 8) * clamp(on), l = -W / 2 - 4, blow = run ? 1 : sneak ? 0.35 : 0.12, tail = [0, 1, 2, 3].map((i) => [(way > 0 ? -W / 2 + 6 : W / 2 - 6) - way * i * (2 + 9 * blow), -21 + i * 7 * (1 - blow * 0.9) + Math.sin(time * (run ? 16 : 3) - i * 1.4) * (1 + 3 * blow) * i * 0.3]);
    if (on > 0.95) { const go = () => { q.beginPath(); tail.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](a, b)); }; go(); ink(q, 14); go(); ink(q, 8, '#E5322D'); disc(q, ...tail[2], 2, '#FFF1D6'); disc(q, ...tail[3], 2, '#FFF1D6'); }
    q.beginPath(); q.moveTo(l, -31); q.quadraticCurveTo(l + w / 2, -25, l + w, -31); q.lineTo(l + w + 1, -20); q.quadraticCurveTo(l + w / 2, -13, l - 1, -20); q.closePath(); fill(q, RD, 3.6); for (let i = 0; i < 6; i++) { const s = (i + 0.5) / 6; if (s < on) line(q, 3, '#FFF1D6', l + w * s - 1.5, -28.5 + 5 * Math.sin(s * 3.14), l + w * s + 1.5, -19.5 + 5 * Math.sin(s * 3.14)); }
  }
  function nightcap(q, lift, time, on) { // skjev, med dusk som dingler på siden
    put(q, 0, -H - lift * 32 - 2, () => { const s = Math.sin(time * 2.4) * 3; q.beginPath(); q.moveTo(-29, -3); q.bezierCurveTo(-27, -34, 8, -40, 26, -27); q.bezierCurveTo(40, -20, 47, -6, 45, 10 + s); q.quadraticCurveTo(37, -6, 28, 0); q.closePath(); fill(q, '#8FA8E8', 3.6); q.fillStyle = '#FFF1B8'; for (const [a, b] of [[-14, -13], [0, -24], [9, -11], [26, -15]]) { q.beginPath(); q.arc(a, b, 2.2, 0, TAU); q.fill(); } disc(q, 45, 13 + s, 5.6, '#FFFEFA', 3.4); box(q, -34, -8, 66, 11, 5.5, '#FFFEFA', 3.5); }, -0.05 + Math.sin(time * 9) * 0.05 * Math.min(1, Math.max(0, lift)), clamp(on, 0.02, 1.2));
  }
  function snowcap(q, lift, time, moving) {
    const w = W, wob = moving ? Math.sin(time * 24) * 1.2 : 0;
    put(q, -w / 2, -H - lift * 26 + wob, () => {
      q.beginPath(); q.moveTo(-13, H * 0.2); q.bezierCurveTo(-10, -30, w + 10, -30, w + 13, H * 0.2); q.quadraticCurveTo(w + 7, H * 0.3, w + 2, H * 0.17); q.quadraticCurveTo(w * 0.8, -2, w / 2, 1); q.quadraticCurveTo(w * 0.2, -2, -2, H * 0.17); q.quadraticCurveTo(-7, H * 0.3, -13, H * 0.2); q.closePath(); fill(q, '#FFFEFA', 3.5);
    }, lift > 0.05 ? Math.sin(time * 9) * 0.05 * Math.min(1, lift) : 0);
  }
}
