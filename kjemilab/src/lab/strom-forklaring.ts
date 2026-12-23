/** Sier fra når en krets ikke virker: brudd, feil retning, kortslutning, og måleinstrumenter som er koblet feil. */
import { PAERER } from './catalog-strom.ts';
import { fastSalt } from './strom-smelte.ts';
import { KONTAKTNAVN, iKontakt, kontakter, nedsenket } from './strom-geometri.ts';
import type { Del } from './strom-komponenter.ts';
import type { LabObject, ObjId } from './types.ts';
import { stor, type World } from './world.ts';

const FORBRUK = new Set(['lyspaere', 'led', 'elmotor', 'summer', 'motstand', 'skyvemotstand', 'varmespiral', 'spole', 'ldr', 'termistor', 'diode', 'kondensator']);
const EN_VEI = new Set(['led', 'diode', 'summer']);

/** Kalles etter hver løsning til koblingen er forklart. `alder` er tiden siden noe sist ble koblet om. true når den ikke trenger flere forsøk. */
export function forklar(w: World, deler: Del[], vaate: Set<ObjId>, alder: number): boolean {
  const kontaktMed = new Map<ObjId, Set<string>>();
  for (const t of w.tubes) if (t.med === 'ledning') for (const id of [t.fra, t.til]) { const o = w.objekt(id); if (!o) continue; let s = kontaktMed.get(id); if (!s) kontaktMed.set(id, (s = new Set())); for (const k of iKontakt(t, id, o)) s.add(k); }
  const med = deler.filter((d) => kontaktMed.has(d.o.id)), kilder = med.filter((d) => d.kilde);
  const stenger = [...w.objects.values()].filter((o) => o.type === 'elektrode' && kontaktMed.has(o.id)); // to metaller i en løsning er også en spenningskilde
  if (!kilder.length && !stenger.length) return false;

  // Punktene som er samme punkt elektrisk, fordi det bare er ledning eller sluttede brytere mellom dem.
  const far = new Map<string, string>(), rot = (x: string): string => { let r = x; while (far.has(r)) r = far.get(r)!; return r; }, slaa = (a: string, b: string) => { a = rot(a); b = rot(b); if (a !== b) far.set(a, b); };
  const pkt = (o: LabObject, k: string) => (o.type === 'multimeter' && k.startsWith('pluss') ? `${o.id}|pluss` : `${o.id}|${k}`);
  for (const t of w.tubes) if (t.med === 'ledning') { const a = w.objekt(t.fra), b = w.objekt(t.til); if (a && b && kontakter(a).length && kontakter(b).length) slaa(pkt(a, iKontakt(t, a.id, a)[0]), pkt(b, iKontakt({ ...t, fra: '' }, b.id, b)[0])); }
  for (const d of med) if (((d.o.type === 'bryter' || d.o.type === 'trykknapp') && d.o.state.pa) || d.o.type === 'metallstrimmel') slaa(`${d.o.id}|a`, `${d.o.id}|b`);
  for (const k of kilder) {
    const p = rot(`${k.o.id}|pluss`), m = rot(`${k.o.id}|minus`);
    if (p === m) { w.meldSjelden('kort', 60, 'fare', `Kortslutning! Strømmen går rett fra pluss til minus på ${w.navnB(k.o)} uten noe som bruker energien. Ledningene og kilden blir varme. Koble fra med en gang.`, k.o.id); return true; }
    for (const d of med) if (d.o.type === 'multimeter' && (d.o.state.modus === 'A' || d.o.state.modus === 'mA') && !d.o.state.rok) {
      const a = rot(`${d.o.id}|pluss`), b = rot(`${d.o.id}|minus`);
      if ((a === p && b === m) || (a === m && b === p)) { w.meldSjelden('parallell', 60, 'fare', 'Amperemeteret er koblet rett over spenningskilden. Det har nesten ingen motstand, så dette er en kortslutning. Koble det i serie med det du vil måle.', d.o.id); return true; }
    }
  }
  if (alder < 5) return false; // brukeren holder på å koble
  for (const d of med) if (d.o.type === 'lyspaere' && !d.o.state.rok && !d.o.state.lyser && Math.abs(d.o.state.I) > 1e-4) {
    const mA = (A: number) => (A * 1000).toFixed(A < 0.01 ? 1 : 0).replace('.', ',');
    w.meldSjelden('svak', 120, 'info', `Det går strøm gjennom ${w.navnB(d.o)}, men bare ${mA(Math.abs(d.o.state.I))} mA. Den trenger ${mA(PAERER[d.o.storrelse ?? '2.5'].A)} mA for å lyse som den skal.`, d.o.id); return true;
  }
  if (kilder.some((k) => Math.abs(k.o.state.I) > (stenger.length ? 1e-3 : 2e-5))) return true;

  const sagt = (o: LabObject, t: string) => { w.meldSjelden('brudd', 60, 'info', t, o.id); return true; };
  const N = (o: LabObject) => stor(w.navnB(o));
  for (const d of med) if (d.sperre && d.sperre !== 'er åpen' && d.sperre !== 'er ikke slått på') return sagt(d.o, `Det går ingen strøm fordi ${w.navnB(d.o)} ${d.sperre}.`);
  if (med.some((d) => d.sperre)) return true; // bryteren er åpen, og det vet brukeren
  if (stenger.some((o) => o.state.taert)) return true; // det er sagt fra om det
  for (const o of stenger) if (!vaate.has(o.id)) {
    const n = nedsenket(w, o); if (n && fastSalt(n.v)) return sagt(o, `Det går ingen strøm. Ionene i det faste saltet i ${w.navnB(n.v)} sitter fast i krystallen. Løs saltet i vann, eller smelt det.`);
    const torr = n && n.dyp > 0.1 && n.v.mix.volume > 0;
    return sagt(o, torr ? `Det går ingen strøm, for væsken i ${w.navnB(n.v)} er upolar og har ingen ioner. Elektrodene må stå i en vannløsning av et salt, en syre eller en base.` : 'Det går ingen strøm, for elektroden er ikke nede i en løsning.');
  }
  for (const d of med) {
    const k = kontakter(d.o), har = kontaktMed.get(d.o.id)!; if (d.o.type === 'multimeter' ? har.has('minus') && har.size > 1 : har.size > 1) continue;
    const ledig = d.o.type === 'multimeter' ? (har.has('minus') ? 'pluss' : 'minus') : k.find((x) => !har.has(x)); if (!ledig) continue;
    return sagt(d.o, `Kretsen er ikke sluttet. ${N(d.o)} mangler ledning i ${KONTAKTNAVN[ledig] ?? ledig}.`);
  }
  // Hver løsning må ha en vei inn og en vei ut: to elektroder, eller én elektrode og en saltbro.
  const veier = new Map<LabObject, number>();
  const karet = (o: LabObject) => { const n = nedsenket(w, o); return n?.ror ? w.objekt(n.ror.parent!.id) : n?.v; };
  for (const o of stenger) { const kar = karet(o); if (kar) veier.set(kar, (veier.get(kar) ?? 0) + 1); }
  if (stenger.length > 1) for (const [kar, n] of veier) if (n < 2) {
    const loes = [...w.objects.values()].find((o) => o.type === 'elektrode' && !kontaktMed.has(o.id) && karet(o) === kar);
    if (loes) return sagt(loes, `Kretsen er ikke sluttet. ${N(loes)} i ${w.navnB(kar)} mangler ledning.`);
  }
  if (stenger.length > 1) for (const [kar, n] of veier) if (n < 2 && !w.tubes.some((t) => t.med === 'saltbro' && (t.fra === kar.id || t.til === kar.id))) return sagt(kar, kar.type === 'frukt' ? `Det står bare én elektrode i ${w.navnB(kar)}, så strømmen kommer ikke videre. Stikk inn en til av et annet metall.` : `Det står bare én elektrode i ${w.navnB(kar)}, og løsningen har ingen annen forbindelse. Sett en saltbro mellom glassene, så ionene kan vandre.`);
  for (const d of med) if (EN_VEI.has(d.o.type) && d.o.state.U < -0.3) return sagt(d.o, `${N(d.o)} står feil vei. Den slipper strømmen bare fra pluss til minus. Bytt om ledningene.`);
  for (const d of med) if (d.o.type === 'led' && d.o.state.U > 0.3 && !(d.o.state.lys > 0.03)) return sagt(d.o, 'Spenningen er for lav til å tenne lysdioden.');
  const volt = med.find((d) => d.o.type === 'multimeter' && (d.o.state.modus === 'V' || d.o.state.modus === 'mV') && Math.abs(d.g[0].I) > 1e-8);
  if (volt && med.some((d) => FORBRUK.has(d.o.type) && d.g.length && Math.abs(Math.abs(d.g[0].I) - Math.abs(volt.g[0].I)) < 0.02 * Math.abs(volt.g[0].I))) return sagt(volt.o, 'Voltmeteret står i serie. Det har 10 MΩ motstand og slipper nesten ingen strøm gjennom. Koble det i parallell med det du vil måle over.');
  const ledeevne = (o: LabObject) => o.mix!.harPolar && w.analyse(o.id).konduktivitet < 0.05;
  for (const o of w.objects.values()) if (o.type === 'hoffmannapparat' && kontaktMed.has(o.id) && o.mix && ledeevne(o)) return sagt(o, `Vannet i ${w.navnB(o)} leder nesten ikke strøm, for det er svært få ioner i det. Tilsett litt svovelsyre eller natriumsulfat.`);
  if (kilder.length && veier.size) {
    for (const kar of veier.keys()) if (kar.type !== 'frukt' && ledeevne(kar)) return sagt(kar, `Løsningen i ${w.navnB(kar)} leder nesten ikke strøm, for det er svært få ioner i den. Løs et salt, en syre eller en base i den.`);
    if (kilder.every((k) => Math.abs(k.o.state.U) < 2.5)) return sagt(stenger[0], 'Spenningen er for lav til at det skjer noe synlig ved elektrodene. For å spalte vann trengs det i praksis rundt 2 V eller mer.');
  }
  return true;
}
