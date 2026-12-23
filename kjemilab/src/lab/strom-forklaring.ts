/** Sier fra når en krets ikke virker: brudd, feil retning, kortslutning, og måleinstrumenter som er koblet feil. */
import { KONTAKTNAVN, iKontakt, kontakter } from './strom-geometri.ts';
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
  if (!kilder.length) return false;

  // Punktene som er samme punkt elektrisk, fordi det bare er ledning eller sluttede brytere mellom dem.
  const far = new Map<string, string>(), rot = (x: string): string => { let r = x; while (far.has(r)) r = far.get(r)!; return r; }, slaa = (a: string, b: string) => { a = rot(a); b = rot(b); if (a !== b) far.set(a, b); };
  const pkt = (o: LabObject, k: string) => (o.type === 'multimeter' && k.startsWith('pluss') ? `${o.id}|pluss` : `${o.id}|${k}`);
  for (const t of w.tubes) if (t.med === 'ledning') { const a = w.objekt(t.fra), b = w.objekt(t.til); if (a && b && kontakter(a).length && kontakter(b).length) slaa(pkt(a, iKontakt(t, a.id, a)[0]), pkt(b, iKontakt({ ...t, fra: '' }, b.id, b)[0])); }
  for (const d of med) if ((d.o.type === 'bryter' || d.o.type === 'trykknapp') && d.o.state.pa) slaa(`${d.o.id}|a`, `${d.o.id}|b`);
  for (const k of kilder) {
    const p = rot(`${k.o.id}|pluss`), m = rot(`${k.o.id}|minus`);
    if (p === m) { w.meldSjelden('kort', 60, 'fare', `Kortslutning! Strømmen går rett fra pluss til minus på ${w.navnB(k.o)} uten noe som bruker energien. Ledningene og kilden blir varme. Koble fra med en gang.`, k.o.id); return true; }
    for (const d of med) if (d.o.type === 'multimeter' && (d.o.state.modus === 'A' || d.o.state.modus === 'mA') && !d.o.state.rok) {
      const a = rot(`${d.o.id}|pluss`), b = rot(`${d.o.id}|minus`);
      if ((a === p && b === m) || (a === m && b === p)) { w.meldSjelden('parallell', 60, 'fare', 'Amperemeteret er koblet rett over spenningskilden. Det har nesten ingen motstand, så dette er en kortslutning. Koble det i serie med det du vil måle.', d.o.id); return true; }
    }
  }
  if (alder < 5) return false; // brukeren holder på å koble
  if (kilder.some((k) => Math.abs(k.o.state.I) > 2e-5)) return true;

  const sagt = (o: LabObject, t: string) => { w.meldSjelden('brudd', 60, 'info', t, o.id); return true; };
  const N = (o: LabObject) => stor(w.navnB(o));
  for (const d of med) if (d.sperre && d.sperre !== 'er åpen' && d.sperre !== 'er ikke slått på') return sagt(d.o, `Det går ingen strøm fordi ${w.navnB(d.o)} ${d.sperre}.`);
  if (med.some((d) => d.sperre)) return true; // bryteren er åpen, og det vet brukeren
  for (const o of w.objects.values()) if (o.type === 'elektrode' && kontaktMed.has(o.id) && !vaate.has(o.id)) return sagt(o, 'Det går ingen strøm, for elektroden er ikke nede i en løsning.');
  for (const d of med) {
    const k = kontakter(d.o), har = kontaktMed.get(d.o.id)!; if (d.o.type === 'multimeter' ? har.has('minus') && har.size > 1 : har.size > 1) continue;
    const ledig = d.o.type === 'multimeter' ? (har.has('minus') ? 'pluss' : 'minus') : k.find((x) => !har.has(x)); if (!ledig) continue;
    return sagt(d.o, `Kretsen er ikke sluttet. ${N(d.o)} mangler ledning i ${KONTAKTNAVN[ledig] ?? ledig}.`);
  }
  for (const d of med) if (EN_VEI.has(d.o.type) && d.o.state.U < -0.3) return sagt(d.o, `${N(d.o)} står feil vei. Den slipper strømmen bare fra pluss til minus. Bytt om ledningene.`);
  for (const d of med) if (d.o.type === 'led' && d.o.state.U > 0.3) return sagt(d.o, 'Spenningen er for lav til å tenne lysdioden.');
  const volt = med.find((d) => d.o.type === 'multimeter' && (d.o.state.modus === 'V' || d.o.state.modus === 'mV') && Math.abs(d.g[0].I) > 1e-8);
  if (volt && med.some((d) => FORBRUK.has(d.o.type) && d.g.length && Math.abs(Math.abs(d.g[0].I) - Math.abs(volt.g[0].I)) < 0.02 * Math.abs(volt.g[0].I))) return sagt(volt.o, 'Voltmeteret står i serie. Det har 10 MΩ motstand og slipper nesten ingen strøm gjennom. Koble det i parallell med det du vil måle over.');
  return true;
}
