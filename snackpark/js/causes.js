// Hva man dør av i verden 2: ordene i dødslista og titlene i premieutdelingen. Ren logikk, ingen DOM.
//
// Det sjeldneste først: har noen dødd like mange ganger av to ting, er det den øverste som gjelder.
// titles: den som har dødd mest av dette får den første, neste den andre. Likt antall gir samme tittel.
export const CAUSES = {
  dor: { label: 'dører', titles: ['Spist av døra', 'Døras livrett', 'Banket på feil dør', 'Litt tygd på'] },
  ball: { label: 'riskule', titles: ['Rullet til sushi', 'Riskulas faste følge', 'Løp nesten fort nok', 'Litt ris i håret'] },
  tidevann: { label: 'tidevann', titles: ['Tatt av tidevannet', 'Venter alltid for lenge', 'Klatrer i eget tempo', 'Våt til knærne'] },
  klem: { label: 'klem', titles: ['Klemt fra alle kanter', 'Fikk nok klemmer for livet', 'Litt sammenpresset', 'Fikk en liten klem'] },
  istapp: { label: 'istapper', titles: ['Istappmagneten', 'Ser aldri opp', 'Holder hodet kaldt', 'Litt frossen'] },
  pinner: { label: 'pinner', titles: ['Alltid først på menyen', 'Står stille for lenge', 'Nesten sushi', 'Så vidt smakt på'] },
  ert: { label: 'erter', titles: ['Full av wasabi', 'Tok erta for laget', 'Ertenes yndling', 'Litt wasabi bak øret'] },
  hammer: { label: 'hammer', titles: ['Hammerens beste venn', 'Flat som en lefse', 'Banket som mochi', 'Dobbelt så bred nå', 'Fikk en liten dask'] },
  gulv: { label: 'gulv', titles: ['Stoler på alle gulv', 'Gulvtester på heltid', 'Falt for et gulv', 'Tråkket der det så fint ut', 'Ett tråkk for mye'] },
  pigg: { label: 'pigger', titles: ['Piggenes beste venn', 'Nålepute på heltid', 'Fast gjest hos piggene', 'Litt stukket', 'Så vidt prikket'] },
  sjokolade: { label: 'sjokolade', titles: ['Bor i sjokoladen', 'Fondue på to bein', 'Dyppet til livet', 'Klissete til albuene', 'Bare en smakebit'] },
};
const IDS = Object.keys(CAUSES);
const count = (by, id) => (by && Object.hasOwn(by, id) && Number.isInteger(by[id]) ? Math.max(0, by[id]) : 0);

// Nummeret i lista over det en spiller har dødd mest av, eller -1. Et tall er kortere enn et navn i hvert bilde over nettet.
export const topCause = (by) => IDS.reduce((best, id, i) => (count(by, id) > (best < 0 ? 0 : count(by, IDS[best])) ? i : best), -1);
export const causeLabel = (i) => CAUSES[IDS[i]]?.label ?? '';
export const byTotal = (players) => players.reduce((sum, p) => sum + IDS.reduce((a, id) => a + count(p.by, id), 0), 0);

// Titlene i verden 2, etter hva hver enkelt døde mest av der. Map id -> tittel.
export function evilTitles(players) {
  const titles = new Map();
  IDS.forEach((id, i) => {
    const mine = players.filter((p) => topCause(p.by) === i), steps = [...new Set(mine.map((p) => count(p.by, id)))].sort((a, b) => b - a);
    for (const p of mine) {
      const n = count(p.by, id), list = CAUSES[id].titles;
      titles.set(p.id, list[n === 1 ? list.length - 1 : Math.min(steps.indexOf(n), list.length - 1)]); // én gang er ingen vane
    }
  });
  for (const p of players) if (!titles.has(p.id)) titles.set(p.id, 'Ikke en skramme');
  return titles;
}
