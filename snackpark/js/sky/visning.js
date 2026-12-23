// Verden 5: visningen uten ord. Hvilken av demonstrasjonene på brettet passer for den som trykker på spørsmålstegnet, og veien dit.
// En stjernesnack flyr først fra den som spurte og bort til det første stedet i visningen (starten), så den alltid begynner der noen ser den.
// Verten velger (pick), og tegneren regner ut det samme (lead) av det som står i bildet: demo: [nummer, tikk, x, y]
//   from, to   framgangen den hører til
//   der        [x0, y0, x1, y1] i ruter: står den som spør her, er det denne som gjelder. Med from 99 uansett hvor langt de andre er kommet, ellers bare i sin egen framgang
const NEAR = 17, HIGH = 7, FAR = 90;

const gap = (d, x, y) => Math.max(Math.abs(d.keys[0][1] - x), 1.6 * Math.abs(d.keys[0][2] - y));
// x og y er føttene til den som spør, i ruter
export function pick(list, v, x, y) {
  const spot = list.findIndex(d => d.der && (d.from === 99 || (v >= d.from && v <= d.to)) && x > d.der[0] && y > d.der[1] && x < d.der[2] && y < d.der[3]); if (spot >= 0) return spot;
  const i = list.findIndex(d => !d.der && v >= d.from && v <= d.to), near = d => Math.abs(d.keys[0][1] - x) < NEAR && Math.abs(d.keys[0][2] - y) < HIGH;
  if (i < 0 || near(list[i])) return i;
  // Langt unna de andre: den nærmeste av dem gruppa alt har vært gjennom
  let best = i; list.forEach((d, k) => { if (!d.der && d.from <= v && gap(d, x, y) < gap(list[best], x, y)) best = k; });
  return best;
}
// Så mange tikk flyr den før visningen begynner. Under et par ruter: ingenting
export function lead(d, x, y) {
  const far = Math.hypot(d.keys[0][1] - x, d.keys[0][2] - y); return !x && !y || far < 2 ? 0 : Math.min(FAR, Math.round(24 + far * 5));
}
