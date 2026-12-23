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

// Verden 4: det samme, men telt for seg (by4). Den første tittelen er til den som har dødd mest av det. Ingen merkelapper: brettet sier ingenting.
const mild = (first) => [first, 'Kjenner alle putene', 'Sov seg gjennom det hele'];
export const CAUSES4 = {
  h_klem: { titles: mild('Husets hjerte') }, h_stovsuger: { titles: mild('Støvsugerens beste venn') }, h_spyling: { titles: mild('Klarte ikke å stå stille') },
  h_press: { titles: mild('Brettet og lagt sammen') }, h_vifte: { titles: mild('Gikk helt i taket') }, h_teppe: { titles: mild('Fast inventar') },
  h_gulv: { titles: mild('Tok feil venn') }, h_strykejern: { titles: mild('Nystrøket og klar') }, h_lysekrone: { titles: mild('Lysekronas favoritt') }, h_bad: { titles: mild('Badet med klærne på') },
};
export const IDS4 = Object.keys(CAUSES4);
const count = (by, id) => (by && Object.hasOwn(by, id) && Number.isInteger(by[id]) ? Math.max(0, by[id]) : 0);

// Nummeret i lista over det en spiller har dødd mest av, eller -1. Et tall er kortere enn et navn i hvert bilde over nettet.
// ids: lista å lete i. Uten den: verden 2.
export const topCause = (by, ids = IDS) => ids.reduce((best, id, i) => (count(by, id) > (best < 0 ? 0 : count(by, ids[best])) ? i : best), -1);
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

// Titlene etter verden 4. Den første tittelen for hver årsak deles bare ut én gang: til den som døde mest av det, ved likt til den der det
// var størst del av nettene, og så etter plassen. De milde til nummer to og tre går også én gang hver, og er de brukt, får man den første
// tittelen for det neste man selv døde mest av, om den er ledig.
export function hotelTitles(players) {
  const titles = new Map(), used = new Set(), rest = [];
  const give = (p, title) => { titles.set(p.id, title); used.add(title); }, sum = (p) => IDS4.reduce((a, id) => a + count(p.by4, id), 0);
  IDS4.forEach((id, i) => {
    const mine = players.map((p, seat) => ({ p, seat, id, n: count(p.by4, id), all: sum(p) })).filter(({ p }) => topCause(p.by4, IDS4) === i);
    mine.sort((a, b) => b.n - a.n || a.all - b.all || a.seat - b.seat).forEach((q, rank) => { if (rank) rest.push({ ...q, rank }); else give(q.p, CAUSES4[id].titles[0]); });
  });
  for (const { p, id, rank } of rest.sort((a, b) => a.rank - b.rank || b.n - a.n || a.seat - b.seat)) {
    const mildest = CAUSES4[id].titles.slice(Math.min(rank, 2)), own = IDS4.filter((k) => count(p.by4, k)).sort((a, b) => count(p.by4, b) - count(p.by4, a)).map((k) => CAUSES4[k].titles[0]);
    give(p, [...mildest, ...own].find((t) => !used.has(t)) ?? mildest[0]);
  }
  for (const p of players) if (!titles.has(p.id)) titles.set(p.id, 'Våken hele natta');
  return titles;
}
