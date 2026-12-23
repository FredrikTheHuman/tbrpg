// Jevn avspilling av bilder som kommer rykkvis over nettet. Ren logikk, ingen DOM.
//
// Verten sender ca. 30 bilder i sekundet, hvert merket med tikk (60 per sekund). Gjesten viser
// spillet et lite øyeblikk på etterskudd, akkurat så mye at det nesten alltid finnes et nyere
// bilde å gli mot. Etterskuddet følger hvor ujevnt bildene faktisk kommer.

const MS = 1000 / 60;
const DELAY_MIN = 40, DELAY_MAX = 220; // ms
const WINDOW = 60; // så mange bilder måles ujevnheten over (ca. 2 s)

const mix = (a, b, k) => a + (b - a) * k;

// Verden 2: hoppet denne til et nytt sted i stedet for å flytte seg dit? q er før, p er nå. Alt annet som er fort
// (hamre, erter, den rullende kula, døra) skal gli hele veien.
function jumped(q, p) {
  if (p.j !== undefined) return q.j !== p.j;                       // verden 4 og 5: våknet i senga, eller ble satt et annet sted
  if (p.type === 'echo' && p.u < q.u) return true;                 // reprisen begynner forfra
  if (p.safe !== undefined) return q.deaths !== p.deaths;          // døde rett ved sjekkpunktet
  if (p.nap !== undefined) return q.deaths !== p.deaths;           // verden 3: falt av, og er satt ut igjen
  if (p.st === undefined) return false;                            // verden 1
  if (p.type === 'lantern') return p.who !== q.who && Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 90; // gitt videre langt
  if (p.type === 'pea') return p.st !== q.st;                      // en ny ert på samme plass i lista
  if (p.type === 'rest') return p.x !== q.x || p.y < q.y || !q.st; // en ny pakke
  if (p.type === 'chaser') return p.st < q.st;                     // begynner forfra
  return p.type === 'crusher' && p.skin === 'istapp' && p.st === 3 && q.st === 3; // knust, og en ny vokser ut
}

// Andre tall enn stedet som skal gli jevnt, for hver type. Synker et tall som går rundt (0-100) med mer enn halvparten, hopper det.
export const GLIDE = { hus: ['hx', 'hy', 'tilt'], duck: ['u'], klokke: ['u'], sol: ['u'], hikk: ['t'] };
function smooth(q, p, k) {
  const out = {};
  for (const f of GLIDE[p.type]) out[f] = f === 'u' && Math.abs(p[f] - q[f]) > 50 ? p[f] : mix(q[f], p[f], k);
  return out;
}

// Bildet mellom a og b (k = 0..1). Den som har flyttet seg for langt (startet på nytt), glir ikke.
export function between(a, b, k) {
  if (!a || a === b || k >= 1 || a.level !== b.level || a.rev !== b.rev) return b;
  const reach = 44 + 14 * Math.max(1, b.tick - a.tick);
  const glide = (list, old) => list.map((p) => {
    const q = old.find((o) => o.id === p.id);
    if (!q || q.done !== p.done || jumped(q, p) || Math.abs(q.x - p.x) > reach || Math.abs(q.y - p.y) > reach) return p;
    if (p.w !== q.w || p.h !== q.h) { // verden 3: vokser eller krymper jevnt, med føttene der de er
      const w = mix(q.w, p.w, k), h = mix(q.h, p.h, k);
      return { ...p, w, h, x: mix(q.x + q.w / 2, p.x + p.w / 2, k) - w / 2, y: mix(q.y + q.h, p.y + p.h, k) - h };
    }
    return { ...p, x: mix(q.x, p.x, k), y: mix(q.y, p.y, k), ...(GLIDE[p.type] ? smooth(q, p, k) : {}) };
  });
  // Døra i verden 2 kan løpe, og da skal den også gli
  const door = b.door?.st === undefined || !a.door ? b.door : { ...b.door, x: mix(a.door.x, b.door.x, k), y: mix(a.door.y, b.door.y, k) };
  return { ...b, door, players: glide(b.players, a.players), objects: glide(b.objects, a.objects) };
}

export function createPlayback() {
  let snaps = [];
  let late = []; // ankomsttid minus vertens tid, for de siste bildene
  let clock = null; // vertens tid (ms) som vises nå
  let lastNow = 0, lastPush = 0, delay = 60;

  const offset = () => Math.min(...late);

  return {
    get delay() { return delay; },
    get lastPush() { return lastPush; },
    reset() { snaps = []; late = []; clock = null; delay = 60; },
    push(s, now) {
      const newest = snaps[snaps.length - 1];
      if (newest && s.tick <= newest.tick) return;
      if (now - lastPush > 500) late = []; // verten har stått stille: mål på nytt
      lastPush = now;
      late.push(now - s.tick * MS);
      if (late.length > WINDOW) late.shift();
      if (late.length >= 8) {
        const sorted = [...late].sort((a, b) => a - b);
        const uneven = sorted[Math.floor(sorted.length * 0.94)] - sorted[0];
        delay = mix(delay, Math.min(DELAY_MAX, Math.max(DELAY_MIN, uneven + 2 * MS + 4)), 0.08);
      }
      snaps.push({ tick: s.tick, s, heard: false });
      if (snaps.length > 60) { // skjult fane: ikke samle i det uendelige
        const old = snaps.shift();
        if (!old.heard) snaps[0].s.events = [...old.s.events, ...snaps[0].s.events].slice(-32);
      }
    },
    // Gir { view, events }: hver hendelse kommer ut nøyaktig én gang, når bildet den hører til vises.
    sample(now) {
      if (!snaps.length) return null;
      const dt = Math.max(0, now - lastNow);
      lastNow = now;
      const target = now - offset() - delay;
      if (clock === null || Math.abs(target - clock) > 400) clock = target;
      else clock += dt + Math.max(-0.12 * dt, Math.min(0.12 * dt, target - clock - dt));
      const at = clock / MS;

      const events = [];
      let i = 0;
      while (i < snaps.length && (snaps[i].tick <= at || i === 0)) {
        if (!snaps[i].heard) { snaps[i].heard = true; events.push(...(snaps[i].s.events || [])); }
        i++;
      }
      if (i > 1) snaps.splice(0, i - 1); // behold bildet vi glir fra
      const [a, b] = snaps;
      const k = b ? Math.max(0, Math.min(1, (at - a.tick) / (b.tick - a.tick))) : 1;
      // simTick: tiden i spillet, også mellom to bilder. Alt som følger en tidslinje, tegnes etter den (tick er bare et bildenummer hos gjesten)
      return { view: { ...(b ? between(a.s, b.s, k) : a.s), simTick: b ? mix(a.tick, b.tick, k) : a.tick }, events };
    },
  };
}
