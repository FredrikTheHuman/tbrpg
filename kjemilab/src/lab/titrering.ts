/**
 * Automatisk titrering slik en øvet elev gjør det: raskt til å begynne med, sakte nær omslaget og dråpe for dråpe til slutt.
 * Omslaget finnes ved å prøvetitrere en kopi av innholdet, så det er alltid kjemien i kolben som bestemmer hvor det er.
 */
import type { Mixture } from '../chem/mixture.ts';
import type { Driver } from './actions.ts';
import { condObjekter, oppfylt, sett, type SettFarge } from './conditions.ts';
import { avles, tall } from './instruments.ts';
import { DRAPE, mottaker, slipp } from './transfer.ts';
import type { Action, Activity, Cond, LabObject, ObjId } from './types.ts';
import { Avbrudd, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };

/** Målestørrelsen i betingelsen og vinduet den skal inn i. Brukes til å merke at et smalt vindu ble hoppet over. */
interface Maling { v: number | null; lo: number; hi: number; /** Fargen går utenom vinduet, så et hopp må regnes herfra. */ utenom?: boolean }
/** Minste vinkel fra a til b på fargesirkelen, −180 til 180. */
const vinkel = (a: number, b: number) => ((b - a + 540) % 360) - 180;
/** `fra` er fargen før titreringen. Uten kulør i kravet måles metningen langs den: over null er startfargen, under null er den motsatte fargen, og null er fargeløst. */
function maling(w: World, c: Cond, kolbe: LabObject, m: Mixture, fra: SettFarge): Maling | null {
  if (c.t === 'og' || c.t === 'eller') { for (const x of c.av) { const r = maling(w, x, kolbe, m, fra); if (r) return r; } return null; }
  if (c.t === 'pH') return { v: m.pH, lo: c.op === '>' ? c.v : -Infinity, hi: c.op === '>' ? Infinity : c.v };
  if (c.t === 'temp') return { v: m.state.T - 273.15, lo: c.op === '>' ? c.C : -Infinity, hi: c.op === '>' ? Infinity : c.C };
  if (c.t !== 'farge') return null;
  const f = sett(m.visual(w.lysvei(kolbe)), w.lysvei(kolbe), c.lag), farget = f.metning > 0.03 && f.hue !== null;
  if (c.hue) {
    const [a, b] = c.hue, rundt = a > b, halv = (rundt ? b + 360 - a : b - a) / 2, d = rundt && farget ? vinkel(a + halv, f.hue!) : 0; // et vindu over rødt går forbi 360°
    const v = !farget || Math.abs(d) > 150 ? null : rundt ? d : f.hue, lo = rundt ? -halv : a, hi = rundt ? halv : b;
    if (v === null || v < lo || v > hi || c.metningMax === undefined) return { v, lo, hi };
    return { v: f.metning, lo: c.metningMin ?? 0, hi: c.metningMax };
  }
  if (c.metningMax !== undefined) {
    const snudd = farget && fra.hue !== null && fra.metning > 0.03 ? Math.abs(vinkel(fra.hue, f.hue!)) : 0;
    return { v: snudd > 90 ? -f.metning : f.metning, lo: c.metningMin ?? -c.metningMax, hi: c.metningMax, utenom: snudd > 60 && snudd < 120 && f.metning > c.metningMax };
  }
  return c.lyshetMin !== undefined && c.lyshetMax !== undefined ? { v: f.lyshet, lo: c.lyshetMin, hi: c.lyshetMax } : null;
}
const side = (x: Maling | null) => (!x || x.v === null ? 0 : x.v < x.lo ? -1 : x.v > x.hi ? 1 : 0);

/** Fargen i kolben før titreringen, i det laget betingelsen gjelder. */
function startfarge(w: World, c: Cond, k: Beholder): SettFarge {
  const lag = (x: Cond): 'polar' | 'upolar' | undefined => (x.t === 'farge' ? x.lag : x.t === 'og' || x.t === 'eller' ? x.av.map(lag).find((l) => l) : undefined);
  return sett(k.mix.visual(w.lysvei(k)), w.lysvei(k), lag(c));
}
interface Prove { kolbe: Mixture; byr: Mixture; V: number }
/** Leter seg fram på kopier, noen få prøver per kall så bildet ikke fryser. */
class Endepunktsok {
  funnet: number | null = null;
  ferdig = false;
  private n: Prove;
  private forrige: Prove;
  private steg = 1;
  private sisteSide: number;
  private w: World; private c: Cond; private o: Beholder; private maks: number; private fra: SettFarge;
  constructor(w: World, c: Cond, o: Beholder, b: Beholder, maks: number) {
    this.w = w; this.c = c; this.o = o; this.maks = maks; this.fra = startfarge(w, c, o);
    this.n = { kolbe: o.mix.clone(), byr: b.mix.clone(), V: 0 };
    this.forrige = this.kopi(this.n);
    this.sisteSide = side(maling(w, c, o, this.n.kolbe, this.fra));
  }
  private kopi(p: Prove): Prove { return { kolbe: p.kolbe.clone(), byr: p.byr.clone(), V: p.V }; }
  /** Så langt er det trygt å titrere uten å passere omslaget. */
  get trygt(): number { return this.funnet ?? this.forrige.V; }
  private sjekk(p: Prove): boolean { return oppfylt(this.w, this.c, { mix: { [this.o.id]: p.kolbe } }); }
  kjor(antall: number): void {
    const env = { ...this.w.miljo(this.o.id), stir: 0.8, tent: false };
    for (let i = 0; i < antall && !this.ferdig; i++) {
      const p = this.n, v = Math.min(this.steg, this.maks - p.V);
      if (v < 1e-6) { this.ferdig = true; return; }
      this.forrige = this.kopi(p);
      p.kolbe.merge(p.byr.takeVolume(v, { medFast: true })); p.V += v;
      p.kolbe.step(1.5, env);
      let ok = this.sjekk(p);
      // Fargen må holde seg: en treg redoksreaksjon bruker opp overskuddet litt etter litt.
      for (let k = 0; ok && k < 6; k++) { p.kolbe.step(2.5, env); ok = this.sjekk(p); }
      const x = maling(this.w, this.c, this.o, p.kolbe, this.fra), s = side(x), hoppet = !ok && !x?.utenom && s !== 0 && this.sisteSide !== 0 && s !== this.sisteSide;
      if (ok || hoppet) {
        // Hoppes vinduet over selv med den minste tilsetningen, er endepunktet det første punktet på den andre siden.
        if (ok ? this.steg <= 0.0101 : this.steg <= 0.0006) { this.funnet = p.V; this.ferdig = true; return; }
        this.n = this.kopi(this.forrige); this.steg = this.steg > 0.5 ? 0.1 : this.steg > 0.05 ? 0.01 : this.steg > 0.005 ? 0.002 : 0.0005; // finere fra forrige trygge punkt
      } else if (x?.utenom) this.sisteSide = 0; else if (s !== 0) this.sisteSide = s;
    }
  }
}

/** Der menisken sto da kolben kom under byretta, så forbruket blir riktig selv om man titrerer i flere omganger. Er byretta fylt på siden, regnes det fra nå. */
export function startvolum(w: World, b: LabObject, k: LabObject): number {
  const na = avles(w, b)?.verdi ?? 0, m = w.rt(k.id).mem as { titr?: { byrette: ObjId; v: number } };
  if (m.titr?.byrette !== b.id || m.titr.v > na) m.titr = { byrette: b.id, v: na };
  return m.titr.v;
}
/** Hvilken side av omslaget kolben er på: −1 før, 1 etter, 0 i vinduet eller når det ikke kan sies. `fra` er fargen før titreringen. */
export function omslagsside(w: World, c: Cond, id: ObjId, fra: SettFarge): number { const k = w.krevBeholder(id), x = maling(w, c, k, k.mix, fra); return x?.utenom ? 0 : side(x); }
export { startfarge };

export function titrer(w: World, a: Extract<Action, { a: 'titrer' }>, act: Activity): Driver {
  const b = w.krevBeholder(a.byrette);
  if (b.state.kran === undefined) throw new Avbrudd('Du trenger en byrette for å titrere.');
  if (b.mix.volume < 0.05) throw new Avbrudd('Byretta er tom. Fyll den først.');
  const k = mottaker(w, b);
  if (!k) throw new Avbrudd('Sett kolben under byretta først.');
  const objekter = condObjekter(a.til);
  for (const id of objekter) w.krev(id);
  const maks = Math.min(a.maks ?? b.mix.volume, b.mix.volume), V0 = b.mix.volume, start = startvolum(w, b, k);
  if (oppfylt(w, a.til)) { w.melding('info', 'Omslaget er allerede nådd.', k.id); return { varighet: 0.1 }; }
  if (w.ledigVolum(k) < Math.min(maks, 5)) throw new Avbrudd(`Det er nesten fullt i ${w.navnB(k)}. Bruk en større kolbe.`);

  // Er det instrumentet som skal vise noe, kan ikke kopien svare. Da styres farten av kolben selv.
  const kanProve = objekter.every((id) => id === k.id);
  const sok = kanProve ? new Endepunktsok(w, a.til, k, b, maks) : null;
  const magnet = () => w.rt(k.id).ror > 0;
  const fra = startfarge(w, a.til, k), malNa = () => maling(w, a.til, k, k.mix, fra);
  let sisteSide = side(malNa()), passert = false;
  let kort = false; // fargen viste seg å være forbigående, så det trengs en dråpe til
  let sistDrape = 0, holdt = 0, sistLogg = 0, etter = 0;
  act.data = { fase: 'raskt', mL: 0, endepunkt: null, kolbe: k.id, til: a.til };
  b.state.auto = true; // kranen styres herfra, ikke av draKraner

  return { varighet: maks / 0.8, holder: [b.id], trengerTid: true, steg: (dt, x) => {
    const d = x.data, V = V0 - b.mix.volume, r = w.rt(b.id);
    if (!magnet()) { const rk = w.rt(k.id); rk.stir = Math.max(rk.stir, 0.55); } // kolben svinges hele tiden
    w.rt(k.id).aktivTil = w.t + 3;
    sok?.kjor(4);
    if (sok?.ferdig) { d.endepunkt = sok.funnet; x.varighet = Math.max(x.t + 1, x.t + ((sok.funnet ?? maks) - V) / 0.8 + 12); }
    d.mL = V;
    const mal = sok ? (sok.funnet ?? sok.trygt) : V + 0.6, igjen = mal - V;

    // Omslaget kan være passert uten at fargen var innom vinduet. Da er denne dråpen endepunktet.
    const na = malNa(), s = side(na);
    if (na?.utenom) { sisteSide = 0; passert = false; } else if (s !== 0) { if (sisteSide !== 0 && s !== sisteSide) passert = true; if (!passert) sisteSide = s; else if (s === sisteSide) passert = false; }
    if (!kort && (oppfylt(w, a.til) || (passert && kanProve)) && (!sok || (sok.ferdig && (sok.funnet === null || igjen < 0.06)))) {
      settKran(b, 0); r.strom = 0; d.fase = 'venter';
      holdt += dt;
      if (holdt < 2.5) return false;
      if (sok && !passert && !varer(w, a.til, k)) { kort = true; holdt = 0; return false; }
      return ferdig(w, b, k, V, start, act);
    }
    holdt = 0;
    if (V >= maks - 1e-6 || b.mix.volume < 1e-6) { settKran(b, 0); throw new Avbrudd(`Tilsatte ${tall(V, 2)} mL uten at omslaget kom. Sjekk indikatoren og konsentrasjonene.`); }

    if (sok && !sok.ferdig && igjen < 0.3) { settKran(b, 0); r.strom = 0; return false; } // vent på neste prøve
    if (igjen > 0.35 && kanProve) {
      const q = igjen > 4 ? 1.2 : igjen > 1.5 ? 0.6 : 0.2;
      d.fase = igjen > 1.5 ? 'raskt' : 'sakte';
      settKran(b, q); r.strom = q;
      const v = Math.min(q * dt, igjen - 0.3);
      slipp(w, b, v);
      if (V - sistLogg > 0.25) { sistLogg = V; w.loggNa(); }
      return false;
    }
    d.fase = 'dråpevis'; r.strom = 0;
    const pause = kanProve ? 1.1 : 1.6;
    settKran(b, 0.04);
    if (w.t - sistDrape < pause) return false;
    sistDrape = w.t; kort = false;
    // Løsningen tar opp litt CO₂ underveis, så kolben er ikke helt lik kopien. De siste brøkdelene av en dråpe velges derfor ut fra kolben slik den er nå.
    const naer = !!sok && igjen < 0.03;
    if (naer) { etter += 0.01; if (etter > 0.6) { settKran(b, 0); throw new Avbrudd(`Tilsatte ${tall(V, 2)} mL. Omslaget var ikke tydelig nok til å stoppe på.`); } }
    // Siste brøkdel av en dråpe skylles av spissen med litt vann i virkeligheten.
    slipp(w, b, !sok ? DRAPE : naer ? forsiktig(w, a.til, k, b, sisteSide, fra) : Math.min(DRAPE, igjen - 0.02));
    r.drypp++; w.lyd('drypp', b.id, 0.4); w.loggNa(); sistLogg = V;
    return false;
  }, slutt: () => { b.state.auto = false; b.state.kran = 0; } };
}
/** Den største av 0,01, 0,002 og 0,0005 mL som ikke bringer kolben forbi vinduet, verken idet dråpen er blandet inn eller litt etter. CO₂ fra lufta trekker pH ned igjen, så et øyeblikk forbi kan se riktig ut etterpå. */
function forsiktig(w: World, c: Cond, k: Beholder, b: Beholder, fra: number, farge: SettFarge): number {
  const env = { ...w.miljo(k.id), stir: 0.8, tent: false };
  for (const v of [0.01, 0.002]) {
    const m = k.mix.clone(); m.merge(b.mix.clone().takeVolume(v, { medFast: true })); m.step(0.1, env);
    const forst = side(maling(w, c, k, m, farge)); m.step(1.4, env);
    const s = side(maling(w, c, k, m, farge));
    if (fra !== 0 && forst === -fra) continue;
    if (oppfylt(w, c, { mix: { [k.id]: m } }) || s === 0 || fra === 0 || s === fra) return v;
  }
  return 0.0005;
}
/** Står omslaget i 15 s? En treg reaksjon kan bruke opp overskuddet etter at fargen har slått om. */
function varer(w: World, c: Cond, k: Beholder): boolean {
  const env = { ...w.miljo(k.id), stir: 0.8, tent: false }, m = k.mix.clone();
  for (let i = 0; i < 6; i++) { m.step(2.5, env); if (!oppfylt(w, c, { mix: { [k.id]: m } })) return false; }
  return true;
}
function settKran(b: LabObject, q: number): void { b.state.kran = q <= 0 ? 0 : Math.min(1, Math.pow(q / 2.2, 1 / 1.6)); }

function ferdig(w: World, b: LabObject, k: LabObject, V: number, start: number, act: Activity): boolean {
  act.data.mL = V;
  const slutt = avles(w, b)?.verdi ?? start + V, brukt = +(slutt - start).toFixed(2);
  w.journal.malinger.push({ t: w.t, obj: b.id, navn: 'Tilsatt volum', verdi: brukt, enhet: 'mL' });
  // «Omslag» er bare riktig når en indikatorfarge stoppet titreringen. Titreres det til en pH på måleren, skifter ingen farge.
  const maal = act.data.til as Cond | undefined;
  const hva = maal?.t === 'pH' ? `pH ${tall(maal.v, 2)} nådd` : maal?.t === 'maler' ? 'Måleren nådde grensa' : 'Omslag';
  w.journal.linjer.push({ t: w.t, type: 'måling', tekst: `${hva} etter ${tall(brukt, 2)} mL (fra ${tall(start, 2)} til ${tall(slutt, 2)} på byretta).`, obj: b.id });
  w.send({ type: 'maling', obj: b.id as ObjId, navn: 'Tilsatt volum', verdi: brukt, enhet: 'mL' });
  w.hendelser.set('omslag', w.t); w.hendelser.set(`${k.id}|omslag`, w.t);
  return true;
}
