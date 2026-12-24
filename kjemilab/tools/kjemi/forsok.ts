/**
 * Kjør et forsøk fra håndboka uten grafikk og skriv et referat med tall.
 *
 *   node tools/kjemi/forsok.ts titrering-sterk-syre          hele forsøket, steg for steg
 *   node tools/kjemi/forsok.ts titrering-sterk-syre --steg 4 stopp etter steg 4
 *   node tools/kjemi/forsok.ts titrering-sterk-syre --kort   bare feil, advarsler og tidsbruk
 *   node tools/kjemi/forsok.ts --alle                        én linje per forsøk
 *   … --grense 600                                           gi opp etter så mange sekunder regnetid per forsøk. Ellers 240
 *   node tools/kjemi/forsok.ts --slutninger                  forsøkene som mangler «Hva betyr det?», «Hva fant vi ut?» eller svar, nivå for nivå
 *   node tools/kjemi/forsok.ts --plan titrering-sterk-syre   kart over benken etter oppsettet, sett ovenfra
 *
 * Tallene er kjemien i motoren, ikke avleste verdier, bortsett fra «viser …».
 */
import { FORSOK, finnForsok } from '../../src/handbook/index.ts';
import { World } from '../../src/lab/world.ts';
import { Runner } from '../../src/handbook/runner.ts';
import type { Action } from '../../src/lab/types.ts';
import { avtrykk, tilPunkt } from '../../tests/handbok-benk.ts';
import { feiltekst, kjorForsok, slutningsfeil, type StegRapport } from '../../tests/handbok-rigg.ts';

const args = process.argv.slice(2), flagg = new Set(args.filter((a) => a.startsWith('--'))), tall = (navn: string) => { const i = args.indexOf(navn); return i >= 0 ? +args[i + 1] : undefined; };
const tilSteg = tall('--steg'), maksSek = tall('--grense') ?? 240, ider = args.filter((a, i) => !a.startsWith('--') && !['--steg', '--grense'].includes(args[i - 1]));
const GRENSE = `Prøv igjen med --grense ${maksSek * 3} når maskinen har mye å gjøre.`;

const kort = (a: Action): string => {
  const { a: navn, ...resten } = a as Action & Record<string, unknown>;
  if (navn === 'si') return `si: «${(a as { tekst: string }).tekst}»`;
  return `${navn} ${Object.entries(resten).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' ')}`;
};
const s1 = (v: number) => v.toFixed(1).replace('.', ',');
function skriv(r: StegRapport, tittel: string, tekst?: string, observer?: string, slutning?: string): void {
  console.log(`\n── ${tittel} ${'─'.repeat(Math.max(3, 96 - tittel.length))} t = ${s1(r.t0)} → ${s1(r.t1)} s`);
  if (tekst) console.log(`   ${tekst}`);
  for (const h of r.handlinger) console.log(`   ${h.avbrutt ? '✗' : '·'} ${s1(h.t1 - h.t0).padStart(6)} s  ${kort(h.action)}${h.resultat ? `\n               → ${h.resultat}` : ''}${h.avbrutt ? `\n               AVBRUTT: ${h.avbrutt}` : ''}`);
  for (const m of r.malinger) console.log(`   måling: ${m.navn} = ${String(m.verdi).replace('.', ',')} ${m.enhet}`);
  const sett = new Set<string>();
  for (const h of r.hendelser) { const k = `${h.obj}|${h.id}|${h.tekst}`; if (!sett.has(k)) { sett.add(k); console.log(`   hendelse ${s1(h.t)} s  ${h.obj} «${h.id}»: ${h.tekst}${h.ligning ? `  [${h.ligning}]` : ''}`); } }
  for (const m of r.meldinger) console.log(`   ${m.niva}: ${m.tekst}`);
  if (observer) console.log(`   Observer: ${observer}`);
  if (slutning) console.log(`   Det betyr: ${slutning}`);
  for (const b of r.benk) console.log(`     ${b}`);
  for (const f of r.forvent) console.log(`   ${f.ok ? '✓' : '✗ IKKE OPPFYLT:'} ${f.hva}${f.ok ? '' : `  (${f.observert})`}`);
}
function plan(id: string): void {
  const f = finnForsok(id)!, w = new World(), r = new Runner(w), B = 96, H = 22, kart = Array.from({ length: H }, () => Array<string>(B).fill('·')), navn: string[] = [];
  r.settOpp(f);
  let i = 0;
  for (const o of w.objects.values()) {
    if (o.parent && w.spor(o)?.kind !== 'under') { navn.push(`     ${o.id} i ${o.parent.id}`); continue; }
    const p = w.worldPose(o.id).pos, F = avtrykk(w, o), tegn = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[i++ % 52];
    navn.push(`  ${tegn}  ${o.id} (${o.type}) x = ${p[0].toFixed(3)}, z = ${p[2].toFixed(3)}, radius ${(F.r * 100).toFixed(1)} cm${F.a[0] !== F.b[0] ? `, ligger fra x = ${F.a[0].toFixed(2)} til ${F.b[0].toFixed(2)}` : ''}`);
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { const X = -0.95 + (1.9 * (x + 0.5)) / B, Z = -0.32 + (0.66 * (y + 0.5)) / H; if (tilPunkt(F, X, Z) <= Math.max(F.r, 0.016)) kart[y][x] = tegn; }
  }
  console.log(`Bak (z = −0,32)\n${kart.map((l) => l.join('')).join('\n')}\nForan (z = 0,34). Venstre x = −0,95, høyre x = 0,95.\n${navn.join('\n')}`);
}

if (flagg.has('--alle')) {
  for (const f of FORSOK) { const r = kjorForsok(f, { maksSek }); console.log(`${r.stoppet ? '■ STOPPET' : r.feil.length ? '✗' : '✓'} ${f.id.padEnd(38)} ${String(f.steg.length).padStart(2)} steg  ${s1(r.simTid).padStart(7)} s simulert  ${s1(r.veggTid).padStart(5)} s regnet  ${r.feil.length ? `${r.feil.length} feil` : ''}`); for (const x of r.feil) console.log(`    ${feiltekst(x)}`); }
} else if (flagg.has('--slutninger')) {
  const mangler = FORSOK.filter((f) => !f.oppsummering || !f.svar || !f.steg.some((s) => s.slutning));
  for (const n of ['naturfag', 'kjemi1', 'kjemi2', 'utforsk']) { const l = mangler.filter((f) => f.niva === n); console.log(`\n${n}: ${l.length} av ${FORSOK.filter((f) => f.niva === n).length} mangler\n${l.map((f) => `  ${f.id.padEnd(38)} ${String(f.steg.length).padStart(2)} steg  ${f.tittel}`).join('\n')}`); }
  const feil = FORSOK.flatMap((f) => slutningsfeil(f).map((x) => `  ✗ ${f.id}, ${feiltekst(x)}`));
  console.log(`\n${mangler.length} av ${FORSOK.length} forsøk mangler slutninger.${feil.length ? `\n${feil.join('\n')}` : ''}`);
} else if (!ider.length || !finnForsok(ider[0])) {
  console.log(`${ider.length ? `Fant ikke «${ider[0]}».` : 'Bruk: node tools/kjemi/forsok.ts <id> [--steg n] [--kort] [--plan] [--grense s] | --alle | --slutninger'}\nForsøk: ${FORSOK.map((f) => f.id).join(', ')}`);
  process.exitCode = 1;
} else if (flagg.has('--plan')) plan(ider[0]);
else {
  const f = finnForsok(ider[0])!, r = kjorForsok(f, { tilSteg, maksSek });
  if (!flagg.has('--kort')) {
    console.log(`${f.tittel} (${f.id})`);
    skriv(r.oppsett, 'Oppsett');
    r.steg.forEach((s) => skriv(s, `Steg ${s.nr}`, f.steg[s.nr - 1].tekst, f.steg[s.nr - 1].observer, f.steg[s.nr - 1].slutning));
  }
  if (r.advarsler.length) console.log(`\nAdvarsler:\n${r.advarsler.map((a) => `  – ${a}`).join('\n')}`);
  console.log(r.feil.length ? `\n${r.feil.length} FEIL:\n${r.feil.map((x) => `  ✗ ${feiltekst(x)}`).join('\n')}` : '\nIngen feil.');
  console.log(`Simulert ${s1(r.simTid)} s på ${s1(r.veggTid)} s regnetid.`);
  if (r.stoppet) console.log(`\n■ KJØRINGEN BLE STOPPET i steg ${r.stoppet} av ${f.steg.length}, for grensa er ${maksSek} s regnetid. Resten av forsøket er ikke prøvd. ${GRENSE}`);
  if (r.feil.length) process.exitCode = 1;
}
