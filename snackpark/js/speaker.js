// Høyttaleren i det onde kjøkkenet: én kort linje nederst på skjermen når noen dør. Bare verten bestemmer hva
// den sier, og sender det samme til alle. Ren logikk, ingen DOM.
//
// {navn} er den det gjelder, også når det er «Du» (Øv alene uten navn). Er navnet noe som blir gjort noe med,
// skriver man {deg}. {venn} er en til. Skriv aldri han, hun eller navnet med s på slutten.
const LINES = {
  // Hver linje skal kunne leses alene: først hva som skjedde, så eventuelt en liten spøk.
  sjokolade: [
    '{navn} falt i sjokoladen.', '{navn} tok et sjokoladebad.', '{navn} ble dyppet i sjokolade.', 'Sjokoladen slukte {deg}.',
    '{navn} er nå trukket i sjokolade.', '{navn} kan visst ikke svømme i sjokolade.', '{navn} plasket rett i sjokoladen.', '{navn} druknet i sjokolade. Det finnes verre måter.',
  ],
  pigg: [
    '{navn} landet på piggene.', '{navn} gikk rett i piggene.', '{navn} fikk en pigg i rumpa.', '{navn} så ikke piggene.',
    '{navn} fant ut at pigger er skarpe.', 'Piggene tok {deg}.', '{navn} er blitt en nålepute.', '{navn} ble spiddet. Au!',
  ],
  gulv: [
    '{navn} stolte på gulvet.', 'Gulvet forsvant under {deg}.', '{navn} falt gjennom gulvet.', 'Gulvet holdt ikke for {deg}.',
    '{navn} trodde gulvet var trygt.', 'Gulvet ga etter under {deg}.', '{navn} burde ikke stolt på det gulvet.', 'Plutselig var gulvet borte under {deg}.',
  ],
  hammer: [
    '{navn} ble truffet av hammeren.', '{navn} ble banket flat.', 'Hammeren traff {deg} midt i hodet.', '{navn} gikk under hammeren på feil tidspunkt.',
    '{navn} er flat som en pannekake.', '{navn} rakk ikke forbi hammeren.', 'Hammeren knuste {deg}.', '{navn} ble banket til mochi.',
  ],
  pinner: [
    '{navn} ble tatt av spisepinnene.', 'Spisepinnene plukket opp {deg}.', '{navn} ble spist med pinner.', '{navn} havnet mellom to spisepinner.',
    'Noen var sultne og tok {deg}.', '{navn} kom for nær spisepinnene.', '{navn} så for god ut og ble spist.', 'Spisepinnene var raskere enn {deg}.',
  ],
  istapp: [
    '{navn} fikk en istapp i hodet.', 'En istapp falt ned på {deg}.', '{navn} glemte å se opp.', '{navn} ble truffet av en istapp.',
    '{navn} sto rett under en istapp.', '{navn} ble til is.', 'Istappen traff {deg}. Iskaldt!',
  ],
  ert: [
    '{navn} ble skutt av en ert.', '{navn} fikk en wasabiert i trynet.', 'En bitte liten ert tok {deg}.', '{navn} ble truffet av en wasabiert.',
    '{navn} rakk ikke å hoppe over erta.', '{navn} tapte mot en ert.', '{navn} døde av grønnsaker.',
  ],
  ball: [
    '{navn} ble overkjørt av riskula.', 'Riskula tok igjen {deg}.', '{navn} løp ikke fort nok fra riskula.', 'Riskula rullet over {deg}.',
    '{navn} ble most av en kjempestor risball.', '{navn} tapte kappløpet mot riskula.', '{navn} sto i veien for riskula.',
  ],
  tidevann: [
    '{navn} klatret ikke fort nok.', 'Sjokoladen steg over hodet på {deg}.', 'Sjokoladen tok igjen {deg}.', '{navn} rakk ikke opp i tide.',
    '{navn} ble tatt av den stigende sjokoladen.', '{navn} ble igjen nede i sjokoladen.',
  ],
  dor: [
    '{navn} ble spist av døra.', '{navn} gikk inn i feil dør.', 'Den falske døra spiste {deg}.', '{navn} gikk rett inn i munnen på døra.',
    '{navn} trodde det var utgangen. Det var det ikke.', 'Døra var falsk og sulten. Den tok {deg}.', '{navn} ble lurt av døra.',
  ],
  klem: [
    '{navn} ble klemt flat.', '{navn} kom i klem.', '{navn} ble skvist.', 'Det ble for trangt for {deg}.',
    '{navn} sto i veien og ble klemt.', '{navn} ble presset flat som et flatbrød.',
  ],

  first: [
    '{navn} døde først.', 'Første dødsfall på brettet: {navn}.', '{navn} er første offer.', 'Da er vi i gang! {navn} døde først.',
    '{navn} døde først. Nå vet vi at det er farlig.', '{navn} innvier dødslista på dette brettet.',
  ],
  streak: [
    '{navn} døde på samme måte igjen.', '{navn} gjør den samme feilen igjen.', 'Samme feil igjen, {navn}?', '{navn} prøvde igjen og døde igjen.',
    '{navn} nekter å gi opp, og dør igjen.', '{navn} har visst ikke lært av feilen.',
  ],
  survivor: [
    '{navn} levde i {tid} før det gikk galt.', 'Etter {tid} døde {navn} også.', '{navn} overlevde i {tid}, men ikke lenger.',
    'Endelig! Etter {tid} døde {navn} også.', 'Selv {navn} døde til slutt, etter {tid}.', '{navn} levde i hele {tid}. Imponerende!',
  ],
  pair: [
    '{navn} og {venn} døde samtidig.', 'Der røk både {navn} og {venn}.', 'To på én gang: {navn} og {venn}.', '{navn} fulgte etter {venn} og døde også.',
    '{navn} og {venn} samarbeidet om å dø.', '{navn} og {venn} gjorde samme feil samtidig.',
  ],
  crowd: [
    '{antall} døde på én gang!', '{antall} snacks gjorde samme feil.', '{antall} døde samtidig. Godt samarbeid!', '{antall} døde sammen.',
    '{antall} stykker røk på likt.', '{antall} snacks borte på et øyeblikk.',
  ],
  everyone: ['Alle døde samtidig!', 'Alle døde. Prøv igjen!', 'Hele gjengen døde på én gang.', 'Ingen overlevde det der.'],
  ring: ['{navn} har dødd så mye at det blir badering.', '{navn} får badering. Den tåler ett treff.', '{navn} trenger litt hjelp og får badering.', 'Badering til {deg}! Den tåler ett treff.'],
  burst: ['Baderingen reddet {deg}, men nå er den sprukket.', 'Baderingen sprakk. Nå er {navn} uten.', 'Pang! {navn} mistet baderingen.'],
  many: [
    '{tall} dødsfall til sammen!', 'Nå har dere dødd {tall} ganger.', '{tall} dødsfall, og dere spiller fortsatt!',
    '{tall} dødsfall. Imponerende dårlig!', '{tall} dødsfall. Kjøkkenet jubler!', 'Der kom dødsfall nummer {tall}!',
  ],
};
const MILESTONES = {
  10: 'Ti dødsfall. Dette er bare oppvarmingen.', 25: 'Tjuefem dødsfall. Nå er dere i gang!', 50: 'Femti dødsfall! Halvveis til hundre.',
  100: 'Hundre dødsfall! Gratulerer, på en måte.', 150: 'Hundre og femti dødsfall. Dere gir dere visst aldri!', 200: 'To hundre dødsfall! Kjøkkenet er imponert.',
};
const NUMBERS = ['Null', 'Én', 'To', 'Tre', 'Fire', 'Fem', 'Seks', 'Sju', 'Åtte', 'Ni', 'Ti'];
const RANK = { burst: 1, single: 2, pair: 3, streak: 4, crowd: 5, ring: 6, survivor: 7, first: 8, everyone: 9, milestone: 10 };

// Alle tider er i tikk, 60 i sekundet
const TOGETHER = 15; // de som dør så tett, dør sammen
const PAUSE = 150, PAUSE_MAX = 270; // minst så lenge mellom to linjer: 2,5 s, og mer når det dør mange
const PATIENCE = 420; // så lenge venter en stor nyhet på å få slippe til. De små blir gamle med en gang
const BUSY = 600; // travelheten måles over så lang tid
const LONG = 5400, OTHERS = 6; // en som overlever så lenge mens så mange andre dør, er verdt å nevne

// Den neste runde summen etter n: 10, 25, 50, 100, og så hver femtiende
const nextMilestone = (n) => (n < 10 ? 10 : n < 25 ? 25 : (Math.floor(n / 50) + 1) * 50);

function fill(text, v) {
  return text.replace(/\{(\w+)\}/g, (_, key, at) => {
    if (v.navn === 'Du' && key === 'deg') return 'deg';
    const value = String(v[key === 'deg' ? 'navn' : key]);
    return value === 'Du' && at && !/[.!?] $/.test(text.slice(0, at)) ? 'du' : value;
  });
}

export function createSpeaker({ random = Math.random } = {}) {
  const bags = {}, last = {};
  let now = 0, spoken = -9999, slot = null;
  let dead = []; // { id, name, cause, first } som ikke er omtalt ennå
  let times = []; // når noen døde, for å måle travelheten
  let deaths = 0; // alle siden begynnelsen
  let people = new Map(); // id -> { at, deaths, cause, row }: når de døde sist, og hvor mange ganger på rad av det samme

  // Alle linjene i en gruppe brukes før noen kommer igjen, og aldri samme to ganger på rad.
  function pick(kind) {
    const list = LINES[kind];
    if (!bags[kind]?.length) {
      const bag = [...list];
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag.at(-1) === last[kind]) bag.reverse();
      bags[kind] = bag;
    }
    return (last[kind] = bags[kind].pop());
  }
  function offer(kind, vars, text) {
    const rank = RANK[kind] ?? RANK.single;
    if (!slot || rank >= slot.rank) slot = { rank, kind, vars, text, until: now + (rank > RANK.crowd ? PATIENCE : 1) };
  }

  return {
    // Et brett begynner. again: samme brett på nytt.
    start() {
      dead = []; slot = null;
      people = new Map();
    },
    // Kalles for hvert tikk med hendelsene derfra. s: { players: [{ id, name, done }], total, here } der total og here er
    // dødstallene etter hendelsene. Gir en linje når det er noe å si, ellers null.
    hear(events, { players, total, here }) {
      now++;
      const fell = events.filter((e) => e.who && (e.type === 'die' || e.type === 'fall'));
      if (people.size > players.length) for (const id of people.keys()) if (!players.some((p) => p.id === id)) people.delete(id); // gikk en tur
      for (const p of players) if (!people.has(p.id)) people.set(p.id, { at: now, deaths, cause: '', row: 0 });
      fell.forEach((e, i) => {
        const p = players.find((q) => q.id === e.who);
        if (!p) return;
        const m = people.get(p.id), lived = now - m.at, others = deaths - m.deaths;
        deaths++;
        times.push(now);
        m.row = m.cause === e.cause ? m.row + 1 : 1;
        Object.assign(m, { at: now, deaths, cause: e.cause });
        dead.push({ id: p.id, name: p.name, cause: e.cause, at: now, row: m.row });
        const sum = total - fell.length + i;
        if (sum + 1 === nextMilestone(sum)) offer('milestone', {}, MILESTONES[sum + 1] ?? fill(pick('many'), { tall: sum + 1 }));
        if (here - fell.length + i === 0) offer('first', { navn: p.name });
        else if (lived >= LONG && others >= OTHERS) offer('survivor', { navn: p.name, tid: lived < 7200 ? 'halvannet minutt' : `${Math.floor(lived / 3600)} minutter` });
      });
      for (const e of events) if (e.type === 'ring' && e.who) {
        const p = players.find((q) => q.id === e.who);
        if (p) offer(e.cause === 'ny' ? 'ring' : 'burst', { navn: p.name });
      }
      if (dead.length && now - dead[0].at >= TOGETHER) {
        const ids = [...new Set(dead.map((d) => d.id))], one = dead[dead.length - 1], other = dead.find((d) => d.id !== one.id);
        if (ids.length > 2) {
          if (ids.length >= players.filter((p) => !p.done).length) offer('everyone', {});
          else offer('crowd', { antall: NUMBERS[ids.length] ?? ids.length });
        } else if (other) offer('pair', { navn: one.name, venn: other.name });
        else if (one.row > 3 && one.row % 3 === 1) offer('streak', { navn: one.name });
        else if (LINES[one.cause]) offer(one.cause, { navn: one.name });
        dead = [];
      }
      if (!slot) return null;
      if (now > slot.until) { slot = null; return null; }
      times = times.filter((t) => now - t < BUSY);
      if (now - spoken < Math.min(PAUSE_MAX, PAUSE + 10 * times.length)) return null;
      const text = slot.text ?? fill(pick(slot.kind), slot.vars);
      slot = null;
      spoken = now;
      return text;
    },
  };
}
export { LINES, MILESTONES };
