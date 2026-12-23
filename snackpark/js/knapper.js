// Knappene følger tre faste regler, og hver regel har sitt eget utseende:
//   hold   fjær under            virker bare mens noen står på den, og spretter opp igjen
//   las    flat, med hakk        trykkes én gang og blir nede, med en grønn hake
//   felle  rosa, med ondt glis   noe dumt skjer
// Når det en holdeknapp styrer, er åpnet for godt, blir også den stående nede med hake: ingen trenger å stå der lenger.

const TRAPS = ['onBy', 'dropBy', 'flipBy'], HOLDS = ['upBy', 'offBy'];

// Fra spillet: hva slags knapp er dette, og er den ferdig? 
export function buttonRow(s, b) {
  let trap = false, users = 0, left = 0;
  for (const o of s.objects) {
    if (o === b || o.type === 'button') continue;
    if (o.type === 'ride' || o.type === 'stone') continue;
    if (o.f) { if (TRAPS.some((k) => o.f[k] === b.color)) trap = true; else if (HOLDS.some((k) => o.f[k] === b.color)) { users++; left++; } continue; }
    if (o.def?.by === b.color) { users++; left++; continue; }
    if (o.type !== 'gate' || o.color !== b.color) continue;
    if (o.def.mode === 'trap') { if (!o.def.needs) trap = true; continue; } // trinn som teller folk, hører ikke til en knapp
    users++;
    if (!o.latched && !(o.def.freed && s.objects.some((q) => q.type === 'button' && q.color === o.def.freed && q.latched))) left++;
  }
  // alltid de samme feltene: et felt som kommer til, gjør at hele bildet må sendes på nytt (diffRows i net.js)
  return { art: trap ? 'felle' : b.def.latch ? 'las' : 'fjaer', ferdig: b.latched || (!trap && users && !left) ? 1 : 0 };
}

export const RULES = 'Knapp med fjær: stå på den. Flat knapp: trykk én gang. Knapp med glis: felle!';

// Tegner selve knappen. down: 0 oppe, 1 nede.
export function paintButton(c, rr, o, col, down, t, ink) {
  const base = o.y + o.h, cx = o.x + o.w / 2, w = o.w;
  if (o.art === 'las') { // lav og bred kloss i en ramme
    const lift = 9 * (1 - down);
    rr(c, o.x + 1, base - 5 - lift, w - 2, lift + 7, [5, 5, 0, 0], col, 4);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(o.x + 7, base - 2.5 - lift, w - 14, 2.5);
    rr(c, o.x - 6, base - 8, 9, 12, 3, o.ferdig ? '#27A35A' : '#fff', 3.5); rr(c, o.x + w - 3, base - 8, 9, 12, 3, o.ferdig ? '#27A35A' : '#fff', 3.5);
    return;
  }
  const lift = 21 * (1 - down * 0.8), top = base - lift - 6;
  if (o.art !== 'felle') { // fjæra
    c.beginPath(); const n = 4, h = base - 3 - (top + 8); for (let i = 0; i <= n; i++) c[i ? 'lineTo' : 'moveTo'](cx + (i % 2 ? 9 : -9), top + 8 + h * i / n);
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = ink; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.stroke();
    rr(c, o.x + 1, top, w - 2, 10, [8, 8, 4, 4], col, 4);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.roundRect(o.x + 8, top + 2.5, w - 22, 2.6, 1.3); c.fill();
  } else { // gliset
    const h = Math.max(7, base - top - 2); rr(c, o.x + 1, top - 3, w - 2, h + 5, [11, 11, 0, 0], col, 4);
    if (down < 0.6) {
      c.strokeStyle = ink; c.lineCap = 'round'; c.lineWidth = 2.6; const y = top + 3;
      c.beginPath(); c.moveTo(cx - 11, y - 1.5); c.lineTo(cx - 4.5, y + 1.5); c.moveTo(cx + 11, y - 1.5); c.lineTo(cx + 4.5, y + 1.5); c.stroke();
      c.fillStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 9, y + 5); c.quadraticCurveTo(cx, y + 7.5, cx + 9, y + 5); c.quadraticCurveTo(cx, y + 14, cx - 9, y + 5); c.closePath(); c.fill(); c.stroke();
    }
  }
  rr(c, o.x - 3, base - 4, w + 6, 8, 3, o.ferdig ? '#27A35A' : down > 0.5 ? '#FFE08A' : '#fff', 3.5);
}

export function paintCheck(c, x, y, r, ink) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#27A35A'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = ink; c.stroke();
  c.beginPath(); c.moveTo(x - r * 0.45, y + r * 0.02); c.lineTo(x - r * 0.1, y + r * 0.38); c.lineTo(x + r * 0.5, y - r * 0.36); c.lineWidth = r * 0.3; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.stroke();
}
