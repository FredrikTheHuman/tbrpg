// Verden 5: hva hver enkelt gjorde mest av over skyene, til den siste premieutdelingen. Ren logikk, ingen DOM.
// Verten kaller watchSky for hvert tikk og teller i p.did5. Titlene deles ut som i verden 3 (kindTitles i deeds.js), så ti spillere får ti ulike.
import { kindTitles } from './deeds.js';
import { FLICKER } from './sky/band.js';
import { root } from './hotel/verktoy.js';

export const DEEDS5 = {
  dor: ['Dør oftest', 'Alltid på gløtt'],
  hull: ['Den tetteste i gjengen', 'Satt godt hele veien'],
  feil: ['Alltid i feil hull', 'Høyre, nei, venstre'],
  smitte: ['Smittet flest', 'Deler alt med venner'],
  bro: ['Bygde flest broer', 'Lyste opp veien'],
  tidlig: ['Hoppet litt for tidlig', 'Hopp først, tenk etterpå'],
  flat: ['Slumreknappen', 'Flat som en pannekake'],
  dytt: ['Vekkerklokka', 'Dyttet hele natta'],
  takk: ['Sa takk først'],
};
const KIND5 = ['Morgenfugl', 'Lett som en sky', 'Hodet over skyene', 'Smilte til sola', 'Våken til siste slutt', 'Siste ut av dyna', 'Med stjerner i øynene', 'Klar for en ny dag', 'Høyt oppe hele veien', 'Sov godt, våknet glad'];
const LEAST5 = { hull: 2, feil: 2, smitte: 2, tidlig: 1, flat: 1, takk: 1 }, SOME5 = 10, EVERY = 6;   // resten telles i tidels sekunder

const add = (p, what) => { if (p) { p.did5 ||= {}; p.did5[what] = (p.did5[what] || 0) + 1; } };

// find: id -> personen hos verten
export function watchSky(state, find) {
  const by = seat => { const p = state.players.find(q => q.seat === seat); return p && find(p.id); }, now = state.tick % EVERY === 0;
  for (const e of state.events) {
    if (e.type === 'takk' && e.i === 0) add(find(e.who), 'takk');
    else if (e.type === 'flat') add(find(e.who), 'flat');
    else if (e.type === 'plopp' && e.who) { add(find(e.who), 'hull'); if (wrong(state, e.who)) add(find(e.who), 'feil'); }
    else if (e.type === 'smitte') { const p = state.players.find(q => q.id === e.who), k = state.objects.find(o => o.type === 'hikk' && p && o.m.who === p.seat && o.m.from >= 0 && o.m.from !== p.seat); if (k) add(by(k.m.from), 'smitte'); }
  }
  for (const o of state.objects) {
    if (o.type === 'dress') { if (now && o.st === 1) add(by(o.m.who), 'dor'); }
    else if (o.type === 'klokke') { if (now && o.m.push) for (const p of state.players) if (o.m.hands >> p.seat & 1) add(find(p.id), 'dytt'); }
    else if (o.type === 'band' && o.st >= 2) {
      const seat = +o.id.slice(1) >> 1, gone = o.st === 3 && o.m.t === FLICKER; if (!now && !gone) continue;
      if (state.players.some(p => p.seat !== seat && o.steps.includes(root(p)))) { if (gone) add(by(seat), 'tidlig'); else if (o.st === 2) add(by(seat), 'bro'); }
    }
  }
}
// Satte den seg på den siden de skulle bort fra?
function wrong(state, id) {
  const p = state.players.find(q => q.id === id), h = p && state.objects.find(o => o.id === p.ride), o = state.objects.find(q => q.type === 'hus'), g = o && o.q.gates[o.m.i];
  return !!g && !!h && Math.abs(g.x - o.m.hx) > 2 && h.def.side === -Math.sign(g.x - o.m.hx);
}
export const skyTitles = players => kindTitles(players, { deeds: DEEDS5, kind: KIND5, least: LEAST5, some: SOME5, key: 'did5' });
export const TITLES5 = [...Object.values(DEEDS5).flat(), ...KIND5];
