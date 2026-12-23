// Verden 3: hva hver enkelt gjorde for de andre, og de vennlige titlene i premieutdelingen. Ren logikk, ingen DOM.
//
// Verten ser på bildet noen ganger i sekundet og teller i p.did. Alle får hver sin tittel, og den handler om noe man
// faktisk gjorde mye av. Ingen blir hengt ut: dødstallene står uansett på lista.
export const DEEDS = {
  lys: ['Lyset i mørket', 'Vandrende gatelykt', 'Holdt motet og lykta oppe'],
  ansikt: ['Lyktetenneren', 'Alltid på rett sted', 'Kjent fjes på markedet'],
  anker: ['Holdt hele nudelen', 'Klippen i nudelsnora', 'Slapp aldri taket'],
  krok: ['Sirkusets stjerne', 'Født til å henge', 'Svingte seg fram'],
  bar: ['Bar de andre på hodet', 'Beste stigen på markedet', 'Stødig å stå på'],
  stor: ['Størst og snillest', 'Dørstopper på heltid', 'Tok plass for laget'],
  liten: ['Liten, men viktig', 'Smatt inn overalt', 'Lommeformat, stort hjerte'],
  nokkel: ['Passet godt på nøkkelen', 'Nøkkelsjefen', 'Mistet aldri nøkkelen'],
  styr: ['Kapteinen', 'Styrmannen', 'Første maskinist', 'Matros med driv', 'Trykket når det gjaldt'],
  fall: ['Falt for laget', 'Testet hullene for oss', 'Først ned, først opp igjen'],
};
const KIND = ['Limet i gjengen', 'God å ha med', 'Humørsprederen', 'Heiagjengen', 'Alltid i takt', 'Nattmarkedets venn', 'Rolig midt i kaoset', 'Klar for alt', 'Kom i mål med stil', 'Den alle ville stå ved'];
const EVERY = 6; // så mange tikk mellom hver gang verten ser etter
const LEAST = { ansikt: 1, fall: 2 }, SOME = 10; // så mye må til før det er noe å skryte av. Resten telles i tidels sekunder

const add = (p, what, n = 1) => { if (p) { p.did ||= {}; p.did[what] = (p.did[what] || 0) + n; } };

// Kalles for hvert tikk på et brett i verden 3. find: id -> personen hos verten. lit: hvilke lykter som var tent sist.
export function watchDeeds(view, find, lit) {
  for (const e of view.events) {
    if (e.type === 'fall') add(find(e.id ?? e.who), 'fall');
    if (e.type === 'taiko') for (const p of view.players) add(find(p.id), 'takt');
  }
  for (const o of view.objects) if (o.type === 'button' && o.who) {
    if (o.on && !lit.has(o.id)) add(find(o.who), 'ansikt');
    if (o.on) lit.add(o.id); else lit.delete(o.id);
  }
  if (view.tick % EVERY) return;
  const ps = view.players.filter((p) => !p.done && !p.fly), h = (p) => p.h || 40, w = (p) => p.w || 36;
  for (const o of view.objects) if (o.type === 'lantern' && o.who) add(find(o.who), 'lys');
  if (view.key?.holder) add(find(view.key.holder), 'nokkel');
  for (const p of ps) {
    const me = find(p.id);
    if (p.hook) add(me, 'krok');
    if (w(p) > 50) add(me, 'stor'); else if (w(p) < 30) add(me, 'liten');
    if (p.act) add(me, 'styr');
    if (!p.job && ps.some((q) => q !== p && q.ground && Math.abs(q.y + h(q) - p.y) < 3 && q.x < p.x + w(p) && q.x + w(q) > p.x)) add(me, 'bar');
  }
  // Stram snor, og naboen henger i lufta mens du står: da er det du som holder
  if (view.tie) ps.forEach((p, i) => { if (p.ground && [i - 1, i].some((k) => view.tie[k] === '1' && ps[k === i ? i + 1 : k] && !ps[k === i ? i + 1 : k].ground)) add(find(p.id), 'anker'); });
}

const amount = (p, what, key = 'did') => { const n = p[key]?.[what]; return Number.isInteger(n) && n > 0 ? n : 0; };
// Map id -> tittel. Den som gjorde størst del av noe, får den første tittelen for det, og ingen får den samme.
// Verden 5 bruker den samme med sine egne lister (deeds5.js)
export function kindTitles(players, { deeds = DEEDS, kind = KIND, least = LEAST, some = SOME, key = 'did' } = {}) {
  const titles = new Map(), used = {}, all = [];
  for (const what of Object.keys(deeds)) {
    const sum = players.reduce((a, p) => a + amount(p, what, key), 0);
    for (const p of players) if (amount(p, what, key) >= (least[what] ?? some)) all.push([amount(p, what, key) / sum * (what === 'fall' ? 0.5 : 1), p.id, what]);
  }
  for (const [, id, what] of all.sort((a, b) => b[0] - a[0])) {
    const title = !titles.has(id) && deeds[what][used[what] || 0];
    if (title) { titles.set(id, title); used[what] = (used[what] || 0) + 1; }
  }
  players.filter((p) => !titles.has(p.id)).forEach((p, i) => titles.set(p.id, kind[i % kind.length]));
  return titles;
}

// Det dere fikk til sammen, som slutten på en setning. Høyst to ting, så den får plass på en telefon.
export function together(players) {
  const sum = (what) => players.reduce((a, p) => a + amount(p, what), 0), best = Math.max(0, ...players.map((p) => amount(p, 'takt')));
  const secs = (n) => Math.round(n * EVERY / 60), many = (n, one, more) => (n === 1 ? one : more.replace('#', n)), hung = secs(sum('krok')), lamps = sum('ansikt');
  const list = [lamps && many(lamps, 'tente én lykt', 'tente # lykter'), best && many(best, 'traff tromma én gang', 'traff tromma # ganger'), hung > 4 && `hang og dinglet i ${hung} sekunder`].filter(Boolean);
  return list.slice(0, 2).join(' og ');
}
