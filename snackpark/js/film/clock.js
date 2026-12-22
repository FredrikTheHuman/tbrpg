// Filmklokka hos en gjest. Verten sier hvor langt filmen er kommet to ganger i sekundet, og klokka går jevnt imellom.
// Blir verten borte, stopper filmen på det bildet den er kommet til. Ren logikk, ingen DOM.
const WAIT = 1.4; // så lenge går den videre på egen hånd

export function createFilmClock() {
  let at = null, base = 0, heard = 0, last = 0;
  return {
    get heard() { return heard; },
    reset() { at = null; heard = 0; },
    hear(seconds, now) { base = seconds; heard = now; if (at === null) { at = seconds; last = now; } },
    // Hvor i filmen vi er nå. Små avvik hentes inn ved å gå litt fortere eller saktere, store ved å hoppe.
    read(now) {
      if (at === null) return 0;
      const dt = Math.max(0, now - last) / 1000, target = base + Math.min(WAIT, Math.max(0, now - heard) / 1000), off = target - at - dt;
      last = now;
      if (Math.abs(off) > 0.6) at = target;
      else at += Math.max(0, dt + Math.max(-0.5 * dt, Math.min(0.5 * dt, off)));
      return at = Math.min(at, base + WAIT);
    },
  };
}
