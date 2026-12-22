// Høyttaleren i det onde kjøkkenet: én kort linje nederst på skjermen når noen dør. Bare verten bestemmer hva
// den sier, og sender det samme til alle. Ren logikk, ingen DOM.
//
// {navn} er den det gjelder, også når det er «Du» (Øv alene uten navn). Er navnet noe som blir gjort noe med,
// skriver man {deg}. {venn} er en til. Skriv aldri han, hun eller navnet med s på slutten.
const LINES = {
  sjokolade: [
    '{navn} tok seg et bad.', '{navn} har fått sjokoladetrekk.', '{navn} ville bare smake.', 'Sjokoladen vant over {deg}.',
    '{navn} sjekket temperaturen. Den var varm.', '{navn} bommet på alt som var fast.', '{navn} gikk rett i fonduen.', '{navn} fant snarveien til bunnen.',
  ],
  pigg: [
    '{navn} fant piggene.', '{navn} landet akkurat der det var meningen.', 'Piggene takker for besøket, {navn}.', '{navn} er blitt cocktailsnacks.',
    '{navn} så dem ikke komme. De sto helt stille.', '{navn} sjekket om piggene var skarpe. Det var de.', 'Spisst, melder {navn}.', '{navn} satte seg. Angret.',
  ],
  gulv: [
    '{navn} stolte på gulvet.', 'Gulvet hadde andre planer for {deg}.', '{navn} trodde det var et gulv.', 'Gulvet var mest til pynt. Nå vet {navn} det.',
    '{navn} og gulvet har gått hver til sitt.', '{navn} tok en etasje ned.', 'Det så ut som et gulv, sier {navn}.', '{navn} falt for et gulv.',
  ],
  hammer: [
    '{navn} ble til mochi.', '{navn} gikk i takt. Med feil hammer.', 'Hammeren og {navn} møttes på midten.', '{navn} er nå dobbelt så bred.',
    '{navn} sto midt på blinken.', '{navn} får plass i en konvolutt.', 'Hammeren bommet ikke på {deg}.', '{navn} ville se hammeren på nært hold.',
  ],
  pinner: [
    '{navn} ble plukket opp. Og spist.', '{navn} sto stille. Det gjorde ikke pinnene.', 'Noen var sultne på {deg}.', '{navn} ble forrett.',
    'Pinnene valgte {deg} fra menyen.', '{navn} tok en liten pause. Den ble lang.', '{navn} passet perfekt mellom to pinner.', '{navn} så god ut. Litt for god.',
  ],
  istapp: [
    '{navn} burde sett opp.', '{navn} ventet. Det gjorde istappen også.', 'Kaldt på toppen, melder {navn}.', '{navn} nølte. Istappen nølte ikke.',
    '{navn} ble avkjølt.', 'Det dryppet på {deg}. Hardt.', '{navn} fikk is uten å be om det.', 'Istappen hadde spart seg til {deg}.',
  ],
  ert: [
    '{navn} fikk wasabi midt i nesa.', '{navn} ble stoppet av en ert.', 'Én ert var alt som skulle til mot {deg}.', '{navn} tok erta for laget.',
    '{navn} sa nei takk til grønnsaker. De kom likevel.', 'Erta vant over {deg}.', '{navn} fanget erta med magen.', '{navn} dukket ikke. Erta gjorde heller ikke det.',
  ],
  ball: [
    '{navn} ble til sushi.', 'Riskula tok igjen {deg}.', '{navn} løp fort. Risen løp fortere.', '{navn} måtte bare snu seg og se.',
    'Riskula stoppet ikke for {deg}.', '{navn} er nå en del av risen.', '{navn} trodde kula hadde bremser.', '{navn} ble kjevlet.',
  ],
  tidevann: [
    '{navn} rakk ikke opp.', 'Denne gangen kom sjokoladen til {deg}.', '{navn} hadde det ikke travelt nok.', '{navn} ble hentet nedenfra.',
    'Det er flo. Nå vet {navn} det.', '{navn} ventet på bedre vær.', '{navn} sto der det var tørt. En stund.', '{navn} tok høydeforskjellen litt for rolig.',
  ],
  dor: [
    '{navn} ble spist av døra.', 'Døra var sulten. {navn} var nærmest.', '{navn} kom seg inn. Dessverre.', 'Det var ikke den døra, {navn}.',
    'Døra syntes {navn} var litt salt.', '{navn} burde banket på først.', 'Døra takker for maten, {navn}.', '{navn} gikk inn i feil gap.',
  ],
  klem: [
    '{navn} fikk en klem. En hard en.', '{navn} ble lagt i press.', 'Trangt her, rakk {navn} å si.', '{navn} er nå flatbrød.',
    '{navn} sto i veien for noe stort.', '{navn} ble litt kortere.', 'Det var ikke plass til {deg}.', '{navn} ble presset til å gi seg.',
  ],

  first: [
    '{navn} er først ut. Noen måtte.', '{navn} åpnet ballet.', '{navn} viser hvordan det ikke skal gjøres.', 'Takk til {deg}, som testet den for oss.',
    'Da er vi i gang. Takk, {navn}.', 'Første offer på brettet: {navn}.',
  ],
  streak: [
    '{navn} prøver det samme en gang til. Samme svar.', '{navn} gir seg ikke. Det gjør ikke kjøkkenet heller.', 'Igjen, {navn}? Igjen.',
    '{navn} har funnet favorittstedet sitt.', '{navn} kjenner den fella godt nå.', '{navn} vil bare være helt sikker.',
  ],
  survivor: [
    '{navn} holdt ut i {tid}. Så var det slutt.', 'Etter {tid} gikk det galt for {deg} også.', '{navn} så så trygg ut. I {tid}.',
    'Endelig! {navn} hadde klart seg i {tid}.', '{navn} var uten en skramme i {tid}. Var.', 'Selv {navn} måtte gi seg etter {tid}.',
  ],
  pair: [
    '{navn} og {venn} gikk sammen.', 'To på én gang: {navn} og {venn}.', '{navn} og {venn} fikk samme gode idé.', '{navn} gjorde som {venn}. Hele veien.',
    '{navn} og {venn} deler alt.', '{navn} og {venn} hoppet i takt. I feil takt.',
  ],
  crowd: [
    '{antall} på én gang. Effektivt.', '{antall} snacks, samme feil.', '{antall} døde sammen. Det er samarbeid.', '{antall} til i samme slengen.',
    '{antall} fulgte etter hverandre. Ingen tenkte.', '{antall} på rappen. Kjøkkenet er mett.',
  ],
  everyone: ['Alle døde. Samtidig. Godt øvd.', 'Ingen igjen. Alle begynner på nytt.', 'Det var hele gjengen.', 'Alle sammen? Alle sammen.'],
  ring: ['{navn} får badering. Alle må se.', 'Ny badering til {deg}. Vi sier ikke hvorfor.', '{navn} spiller nå med støttehjul.', '{navn} får låne baderingen. Den er til de minste.'],
  burst: ['Baderingen til {deg} sprakk.', '{navn} er uten badering igjen.', 'Pang, sa baderingen. {navn} kjente ingenting.'],
  many: [
    '{tall} døde. Kjøkkenet har bestilt flere snacks.', '{tall} døde. Ingen har bedt dere slutte.', '{tall}. Vi slutter å telle snart.',
    '{tall} døde. Og dere smiler fortsatt.', '{tall}. Det begynner å bli en livsstil.', '{tall} døde. Naboene lurer.',
  ],
};
const MILESTONES = {
  10: 'Ti døde. Kjøkkenet er så vidt varmt.', 25: 'Tjuefem døde. Nå begynner det å ligne noe.', 50: 'Femti døde! Halvveis til hundre.',
  100: 'Hundre døde! Kjøkkenet spanderer kake.', 150: 'Hundre og femti. Dere er blitt gode på dette.', 200: 'To hundre døde. Dette er nå en tradisjon.',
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
