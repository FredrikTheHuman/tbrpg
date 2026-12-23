/** Grepene man gjør med hendene: at de virker, at de synes underveis, og at utstyret ser ut som det skal etterpå. */
import { describe, expect, it } from 'vitest';
import { CATALOG, finnUtstyr, variant } from '../src/lab/catalog.ts';
import { beleggLost, frossetFast, maalStreker } from '../src/lab/grep.ts';
import { rot } from '../src/lab/geom.ts';
import { KRAV } from '../src/lab/validering.ts';
import type { Action, Activity, Vec3 } from '../src/lab/types.ts';
import { mulige } from '../src/lab/placement.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';
import { benk, kort } from './ui-fraser-hjelp.ts';

/** Spiller handlingen i sanntid og ser på laben for hvert steg. */
function se(l: Lab, a: Action, blikk: (x: Activity) => void): Activity {
  const x = l.w.do(a); for (let i = 0; i < 20000 && !x.ferdig; i++) { l.w.step(1 / 30); blikk(x); }
  expect(x.avbrutt, JSON.stringify(a)).toBeUndefined(); expect(x.ferdig).toBe(true); return x;
}
const opp = (l: Lab, id: string) => l.w.worldPose(id).opp[1];
/** Hvor åpningen på et glass er, m. */
const munn = (l: Lab, id: string, L: number): Vec3 => { const P = l.w.worldPose(id), d = rot(P.quat, [0, L, 0]); return [P.pos[0] + d[0], P.pos[1] + d[1], P.pos[2] + d[2]]; };
/** Farten på en ting i løpet av handlingen, m per sekund: ingenting skal hoppe. */
function storsteHopp(l: Lab, id: string, a: Action): number { let sist = l.w.worldPose(id).pos, mx = 0; se(l, a, () => { const p = l.w.worldPose(id).pos; mx = Math.max(mx, Math.hypot(...p.map((x, i) => x - sist[i])) * 30); sist = p; }); return mx; }

describe('å fylle, lukke, snu og senke', () => {
  const kar = (n: string) => { const l = lagLab(); l.ta('kar', 'kar', 0, 0, [{ sub: 'H2O', mL: 2500 }]); l.ta(n, 'g', 0.3, 0); return l; };
  it('røret legges ned i karet, fylles og reises opp med åpningen under vann', () => {
    const l = kar('reagensror'), faser: string[] = []; let iLuft = 0, volum: number[] = [];
    const x = se(l, { a: 'plasser', id: 'g', i: 'kar', slot: 'oppsamling' }, (q) => { const f = q.data.fase as string; if (faser.at(-1) !== f) faser.push(f); if (f === 'fyll') volum.push(l.mix('g').volume); if (f === 'snu' && munn(l, 'g', 0.16)[1] > l.w.niva(l.w.objects.get('kar') as never) + 0.002) iLuft++; });
    expect(faser).toEqual(['inn', 'fyll', 'snu']); expect(x.t).toBeGreaterThan(5); expect(iLuft).toBe(0);
    expect(volum[0]).toBeLessThan(5); expect(volum.at(-1)).toBeGreaterThan(18); expect(volum.filter((v, i) => i && v < volum[i - 1] - 1e-9)).toEqual([]);
    expect(opp(l, 'g')).toBeLessThan(-0.99); expect(l.w.objects.get('g')!.state.invertert).toBe(true); expect(l.w.reading('g')?.verdi ?? 0).toBeLessThan(0.5);
  });
  it('over en elektrode fylles røret stående og lukkes med en propp, som tas bort først når åpningen er under flata', () => {
    const l = lagLab(); l.ta('begerglass', 'kar', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 400 }], { storrelse: '600' }); l.ta('elektrode', 'e', 0.2, 0, undefined, { storrelse: 'krok' }); l.gjor({ a: 'plasser', id: 'e', i: 'kar' }); l.ta('reagensror', 'g', 0.3, 0);
    const faser: string[] = []; let tatt = 0, apent = 0;
    se(l, { a: 'plasser', id: 'g', i: 'e' }, (q) => { const f = q.data.fase as string, m = munn(l, 'g', 0.16)[1], vann = l.w.niva(l.w.objects.get('kar') as never); if (faser.at(-1) !== f) faser.push(f); if (f === 'ta' && !tatt++) expect(m).toBeLessThan(vann); if (['over', 'snu', 'senk'].includes(f) && !q.data.redskap?.propp) apent++; });
    expect(faser).toEqual(['inn', 'fyll', 'lukk', 'over', 'snu', 'senk', 'ta', 'ned']); expect(apent).toBe(0); expect(opp(l, 'g')).toBeLessThan(-0.99); expect(l.w.objects.get('g')!.state.over).toBe('e');
  });
  it('i ro: ingen ting flyttes fortere enn en hånd', () => { expect(storsteHopp(kar('reagensror'), 'g', { a: 'plasser', id: 'g', i: 'kar', slot: 'oppsamling' })).toBeLessThan(1); expect(storsteHopp(kar('malesylinder'), 'g', { a: 'plasser', id: 'g', i: 'kar', slot: 'oppsamling' })).toBeLessThan(1); });
  it('på et øyeblikk blir det samme resultat', () => { const a = kar('reagensror'), b = kar('reagensror'), x: Action = { a: 'plasser', id: 'g', i: 'kar', slot: 'oppsamling' }; a.gjor(x); b.spill(x); expect(a.mix('g').volume).toBeCloseTo(b.mix('g').volume, 1); expect(a.mix('kar').volume).toBeCloseTo(b.mix('kar').volume, 0); });
});

describe('å skylle og tørke', () => {
  const el = (sub: string, mer: object = {}) => { const l = lagLab(); l.ta('begerglass', 'avfall', 0, 0, undefined, { storrelse: '250', etikett: 'Avfall' }); l.ta('elektrode', 'e', 0.2, 0.1, undefined, { state: { sub }, ...mer }); return l; };
  it('elektroden skylles over avfallsglasset: vannet havner der, og elektroden blir våt og tørkes', () => {
    const l = el('Cu'), over: number[] = []; let sprut = 0;
    const x = se(l, { a: 'skyll', id: 'e' }, (q) => { if (q.data.mLs > 0) { sprut++; over.push(l.w.worldPose('e').pos[1]); } });
    expect(x.data.over).toBe('avfall'); expect(sprut).toBeGreaterThan(50); expect(Math.min(...over)).toBeGreaterThan(0.09); expect(l.mix('avfall').volume).toBeGreaterThan(8); expect(l.w.objects.get('e')!.state.vaat).toBeGreaterThan(0.9);
    l.spill({ a: 'tørk', id: 'e' }); expect(l.w.objects.get('e')!.state.vaat).toBeUndefined();
  });
  it('sprøyteflaska på benken brukes, og tømmes litt', () => { const l = el('Cu'); l.ta('sproyteflaske', 'f', -0.2, 0.1, [{ sub: 'H2O', mL: 200 }]); let flyttet = 0; const x = se(l, { a: 'skyll', id: 'e' }, () => { flyttet = Math.max(flyttet, l.w.worldPose('f').pos[1]); }); expect(x.data.redskap).toBeUndefined(); expect(flyttet).toBeGreaterThan(0.05); expect(l.mix('f').volume).toBeLessThan(195); });
  it('uten et glass å skylle over tar man fram et avfallsglass', () => { const l = lagLab(); l.ta('phelektrode', 'p', 0, 0); l.spill({ a: 'skyll', id: 'p' }); const g = [...l.w.objects.values()].find((o) => o.etikett === 'Avfall'); expect(g?.mix!.volume).toBeGreaterThan(8); });
  it('lakmuspapir fuktes, og en gass skifter fargen', () => { const l = lagLab(); l.ta('lakmuspapir', 'p', 0, 0); l.spill({ a: 'skyll', id: 'p' }); expect(l.w.objects.get('p')!.state.fuktet).toBe(true); });
  it('begerglass og våte glass skylles med «tøm»', () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0); expect(l.nekt({ a: 'skyll', id: 'b' })).toContain('Tøm og skyll'); });
  it('vannet på en skylt elektrode tørker av seg selv', () => { const l = el('Cu'); l.spill({ a: 'skyll', id: 'e' }); l.w.step(500); expect(l.w.objects.get('e')!.state.vaat).toBeUndefined(); });
});

/** Plettering av nikkel i surt kobberbad med gitt strøm. */
function pletter(I: number, s: number, storrelse = 'nokkel') {
  const l = lagLab(); l.ta('begerglass', 'bad', 0, 0, [{ sub: 'CuSO4', M: 0.8, mL: 200 }, { sub: 'H2SO4', M: 5, mL: 20 }], { storrelse: '250' });
  l.ta('elektrode', 'n', 0.2, 0, undefined, { storrelse, state: { sub: 'Ni' } }); l.ta('elektrode', 'cu', 0.25, 0, undefined, { state: { sub: 'Cu' } }); l.ta('stromforsyning', 'k', -0.3, 0, undefined, { state: { U: 12, Imaks: I, pa: true } });
  l.gjor({ a: 'plasser', id: 'n', i: 'bad' }); l.gjor({ a: 'plasser', id: 'cu', i: 'bad' }); l.gjor({ a: 'koble', fra: 'k', kontaktFra: 'minus', til: 'n', med: 'ledning' }); l.gjor({ a: 'koble', fra: 'k', kontaktFra: 'pluss', til: 'cu', med: 'ledning' }); l.w.step(s); return l;
}
describe('belegg og metall', () => {
  it('belegget blir sittende like høyt opp når elektroden løftes ut av løsningen, til det pusses bort', () => {
    const l = pletter(0.3, 300), s = () => l.w.objects.get('n')!.state, d = s().dybde as number; expect(d).toBeGreaterThan(0.01); expect(s().beleggH).toBeCloseTo(d, 3);
    l.gjor({ a: 'løsne', id: 'n', til: [0.3, 0.2] }); l.w.step(5); expect(s().dybde).toBe(0); expect(s().beleggH).toBeCloseTo(d, 3);
  });
  it('lav strøm gir kobber som sitter, høy strøm gir løse korn som smitter av på papiret', () => {
    const lav = pletter(0.3, 600), hoy = pletter(1.5, 300), J = (l: Lab) => l.w.objects.get('n')!.state.beleggJ as number;
    expect(J(lav)).toBeGreaterThan(0.01); expect(J(lav)).toBeLessThan(0.024); expect(beleggLost(lav.w.objects.get('n')!)).toBeLessThan(0.3); expect(beleggLost(hoy.w.objects.get('n')!)).toBe(1);
    for (const l of [lav, hoy]) l.gjor({ a: 'løsne', id: 'n', til: [0.3, 0.1] });
    const m0 = (l: Lab) => l.w.objects.get('n')!.state.belegg.Cu as number, a = m0(lav), b = m0(hoy), x = lav.spill({ a: 'tørk', id: 'n', gni: true }), y = hoy.spill({ a: 'tørk', id: 'n', gni: true });
    const tett = pletter(0.3, 600), foer = m0(tett); tett.gjor({ a: 'løsne', id: 'n', til: [0.3, 0.1] }); tett.spill({ a: 'skyll', id: 'n' }); tett.spill({ a: 'tørk', id: 'n' }); expect(m0(tett)).toBeGreaterThan(0.99 * foer); // massen skal stemme med Faraday etter skyllingen
    expect(x.resultat).toContain('sitter godt'); expect(m0(lav)).toBeGreaterThan(0.9 * a); expect(y.resultat).toContain('smitter av'); expect(y.data.flekk).toBe('Cu'); expect(m0(hoy)).toBeLessThan(0.6 * b);
  });
  it('kobber som felles ut av seg selv på sink, sitter løst', () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'CuSO4', M: 0.5, mL: 100 }]); l.ta('elektrode', 'z', 0.2, 0, undefined, { state: { sub: 'Zn' } }); l.gjor({ a: 'plasser', id: 'z', i: 'b' }); l.w.step(60); const o = l.w.objects.get('z')!; expect(o.state.belegg.Cu).toBeGreaterThan(1e-6); expect(o.state.etset).toBeGreaterThan(0); expect(beleggLost(o)).toBeGreaterThan(0.9); });
  it('i en cellekjemi blir sinken matt og kobberet får nytt kobber på seg', () => {
    const l = pletter(0.3, 300); const cu = l.w.objects.get('cu')!; expect(cu.state.etset).toBeGreaterThan(0.5); expect(cu.state.nytt ?? 0).toBeLessThan(1e-7);
    const k = pletter(0.1, 300, 'strimmel'), o = k.w.objects.get('n')!; expect(o.state.etset ?? 0).toBeLessThan(0.1);
  });
  it('aluminium i lut blir etset matt, og blankt igjen når det pusses', () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'NaOH', M: 1, mL: 150 }]); l.ta('elektrode', 'a', 0.2, 0, undefined, { state: { sub: 'Al' } }); l.gjor({ a: 'plasser', id: 'a', i: 'b' }); l.w.step(60); const o = l.w.objects.get('a')!; expect(o.state.etset).toBeGreaterThan(0.05); l.gjor({ a: 'løsne', id: 'a', til: [0.3, 0] }); l.spill({ a: 'puss', id: 'a' }); expect(o.state.blank).toBe(1); expect(o.state.etset).toBeLessThan(0.01); });
  it('en nøkkel kan være elektrode, og veier det samme som strimmelen', () => { expect(variant('nøkkel')).toMatchObject({ type: 'elektrode', storrelse: 'nokkel' }); const l = lagLab(); l.ta('elektrode', 'n', 0, 0, undefined, { storrelse: 'nokkel' }); expect(l.w.objects.get('n')!.state).toMatchObject({ sub: 'Ni' }); expect(l.w.objects.get('n')!.state.masse).toBeCloseTo(13.37, 1); });
});

describe('å pusse, skrape og bøye', () => {
  const mg = () => { const l = lagLab(); l.ta('urglass', 'u', 0, 0, [{ sub: 'Mg', g: 0.2, form: 'band' }]); l.ta('digeltang', 't', 0.2, 0.1); return l; };
  it('magnesiumbåndet skrapes blankt med tanga, og det synes underveis', () => { const l = mg(), v: number[] = [], for0 = l.w.visuell('u').faste[0].farge[0]; se(l, { a: 'puss', id: 'u', med: 't' }, () => { v.push(l.mix('u').state.mem['blank:Mg'] ?? 0); }); expect(v.some((x) => x > 0.2 && x < 0.8)).toBe(true); expect(l.w.visuell('u').faste[0].farge[0]).toBeGreaterThan(for0); });
  it('sandpapir virker også, og blankheten følger med over i tanga', () => { const l = mg(); l.spill({ a: 'puss', id: 'u' }); l.spill({ a: 'hell', fra: 'u', til: 't' }); expect(l.mix('t').state.mem['blank:Mg']).toBeGreaterThan(0.9); l.spill({ a: 'bøy', id: 't' }); expect(l.w.objects.get('t')!.state.boyd).toBe(1); });
  it('sier fra når det ikke er metall', () => { const l = lagLab(); l.ta('urglass', 'u', 0, 0, [{ sub: 'NaCl', g: 1 }]); expect(l.nekt({ a: 'puss', id: 'u' })).toContain('ikke noe metall'); l.ta('elektrode', 'c', 0.2, 0, undefined, { state: { sub: 'C' } }); expect(l.nekt({ a: 'puss', id: 'c' })).toContain('Karbon'); });
});

describe('skilletrakten', () => {
  const trakt = () => { const l = lagLab(); l.ta('stativ', 's', 0, 0); l.ta('stativring', 'r', 0.1, 0); l.gjor({ a: 'plasser', id: 'r', i: 's' }); l.ta('skilletrakt', 't', 0.3, 0, [{ sub: 'H2O', mL: 40 }, { sub: 'NaHCO3', g: 0.5 }, { sub: 'HCl', M: 0.1, mL: 20 }]); l.gjor({ a: 'plasser', id: 't', i: 'r' }); l.gjor({ a: 'sett', id: 't', felt: 'kran', verdi: 0 }); l.ta('propp', 'p', 0.4, 0); return l; };
  it('må ha propp og stengt kran', () => { const l = trakt(); expect(l.nekt({ a: 'luft', id: 't' })).toContain('propp'); });
  it('ristes på hodet og luftes med stilken opp, og settes tilbake i ringen', () => {
    const l = trakt(); l.gjor({ a: 'plasser', id: 'p', i: 't' }); let ned = 1, opnet = 0;
    se(l, { a: 'rist', id: 't', s: 3 }, () => { ned = Math.min(ned, opp(l, 't')); }); expect(ned).toBeLessThan(-0.3);
    const V = l.mix('t').volume; ned = 1; const x = se(l, { a: 'luft', id: 't' }, () => { const s = l.w.objects.get('t')!.state; if (s.lufting > 0.5) { opnet++; expect(opp(l, 't')).toBeLessThan(-0.3); } ned = Math.min(ned, opp(l, 't')); });
    expect(opnet).toBeGreaterThan(10); expect(x.resultat).toMatch(/Trykket slipper ut|lite trykk/); expect(l.mix('t').volume).toBeCloseTo(V, 0); expect(l.w.objects.get('t')!.parent?.id).toBe('r'); l.w.step(2); expect(opp(l, 't')).toBeGreaterThan(0.99);
  });
});

describe('tusj, blyant og linjal', () => {
  it('streker ved 5, 10 og 15 mL måles med linjal og deles i fem', () => {
    const l = lagLab(); l.ta('reagensrorstativ', 's', 0, 0); l.ta('reagensror', 'r', 0.3, 0); l.gjor({ a: 'plasser', id: 'r', i: 's' }); l.ta('linjal', 'li', -0.3, 0.2);
    for (const _ of [1, 2, 3]) { l.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'H2O', mL: 5 } }); l.spill({ a: 'merk', id: 'r' }); }
    const m = maalStreker(l.w.objects.get('r')!); expect(m.mellom).toHaveLength(2); expect(m.mellom[0]).toBeGreaterThan(2); expect(m.mellom[0]).toBeCloseTo(m.mellom[1], 0);
    expect(l.spill({ a: 'test', verktoy: 'li', i: 'r' }).resultat).toMatch(/Avstanden mellom strekene er \d,\d cm og \d,\d cm/); l.spill({ a: 'merk', id: 'r', del: 5 }); expect(l.w.objects.get('r')!.state.streker).toHaveLength(11);
    expect(l.nekt({ a: 'merk', id: 'r' })).toContain('strek der');
  });
  it('blyanten tegner startlinje med fire merker, og ringer rundt flekkene mens lampa lyser', () => {
    const l = lagLab(); l.ta('tlcplate', 'p', 0, 0); l.ta('blyant', 'b', 0.2, 0.1); l.ta('linjal', 'li', -0.3, 0.2); l.spill({ a: 'test', verktoy: 'b', i: 'p', merker: [0.15, 0.38, 0.62, 0.85] });
    const o = l.w.objects.get('p')!; expect(o.state).toMatchObject({ linje: true, merker: [0.15, 0.38, 0.62, 0.85] });
    Object.assign(o.state, { front: 7, frontmerke: 7, flekker: [{ id: 'koffein', x: 0.38, farge: '#4a3f6b', Rf: 0.1, y: 1.95, bredde: 3, mengde: 0.8, uv: true }, { id: 'paracetamol', x: 0.62, farge: '#4a3f6b', Rf: 0.24, y: 2.8, bredde: 3, mengde: 0.8, uv: true }] });
    let halvveis = 0; se(l, { a: 'test', verktoy: 'b', i: 'p' }, () => { if ((o.state.ringer ?? []).length === 1) halvveis++; }); expect(halvveis).toBeGreaterThan(5); expect(o.state.ringer).toHaveLength(2);
    for (const f of o.state.flekker) f.mengde = 0; expect(l.spill({ a: 'test', verktoy: 'li', i: 'p' }).resultat).toMatch(/ringen/); expect(l.nekt({ a: 'test', verktoy: 'b', i: 'p' })).toContain('merket allerede');
  });
});

describe('frosset fast, dott og skjold', () => {
  it('glasset som er frosset til skåla, tar skåla med seg, og kan ikke tas ut av den', () => {
    const l = lagLab(); l.ta('glasskar', 'skal', 0, 0, [{ sub: 'H2O', mL: 5 }]); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'etanol', mL: 50 }], { storrelse: '100' }); l.gjor({ a: 'plasser', id: 'b', i: 'skal' });
    const b = l.w.objects.get('b')!; expect(b.parent?.id).toBe('skal'); b.mix!.state.T = 255; for (let i = 0; i < 400 && !frossetFast(l.w, b); i++) { b.mix!.state.T = 255; l.w.step(1); }
    expect(frossetFast(l.w, b)?.id).toBe('skal'); expect(l.nekt({ a: 'løsne', id: 'b', til: [0.4, 0] })).toContain('frosset sammen');
    let h = 0; const x = se(l, { a: 'løft', id: 'b' }, () => { h = Math.max(h, l.w.worldPose('skal').pos[1]); expect(l.w.worldPose('b').pos[1]).toBeGreaterThan(l.w.worldPose('skal').pos[1]); }); expect(h).toBeGreaterThan(0.07); expect(x.resultat).toContain('følger med');
  });
  it('det kommer rim på et glass under 0 °C, og det smelter igjen', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'etanol', mL: 50 }], { storrelse: '100' }); const o = l.w.objects.get('b')!, hold = (T: number, s: number) => { for (let i = 0; i < s; i++) { o.mix!.state.T = T; l.w.step(1); } };
    hold(280, 60); expect(o.state.rim ?? 0).toBe(0); hold(258, 40); const litt = o.state.rim; expect(litt).toBeGreaterThan(0.1); hold(258, 120); expect(o.state.rim).toBeGreaterThan(litt); hold(290, 120); expect(o.state.rim ?? 0).toBe(0);
  });
  it('dotten slipper gass, veier litt og står i åpningen på kolbe og rør', () => {
    const l = lagLab(); l.ta('vekt', 'v', 0.4, 0); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'HCl', M: 2, mL: 40 }], { storrelse: '250' }); l.ta('bomullsdott', 'd', 0.2, 0); l.spill({ a: 'plasser', id: 'd', i: 'k' }); expect(l.w.objects.get('d')!.parent).toMatchObject({ id: 'k', slot: 'munn' });
    expect(l.nekt({ a: 'tilsett', til: 'k', hva: { sub: 'CaCO3', g: 2, form: 'klump' } })).toContain('Ta den bort'); l.gjor({ a: 'løsne', id: 'd', til: [0.2, 0] }); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'CaCO3', g: 2, form: 'klump' } }); l.gjor({ a: 'plasser', id: 'd', i: 'k' });
    const m = () => l.w.reading('v')!.verdi as number; l.gjor({ a: 'plasser', id: 'k', i: 'v' }); l.w.step(5); const for0 = m(); l.w.step(120); expect(m()).toBeLessThan(for0 - 0.05); expect(l.meldinger().join(' ')).not.toMatch(/trykk/i);
    l.ta('reagensror', 'r', -0.3, 0); l.ta('bomullsdott', 'g', -0.4, 0, undefined, { storrelse: 'glassull' }); l.gjor({ a: 'plasser', id: 'g', i: 'r' }); expect(variant('glassull')).toMatchObject({ type: 'bomullsdott', storrelse: 'glassull' });
  });
  it('verneskjoldet er en plate, og brillene er noe annet', () => { expect(finnUtstyr('verneskjold')!.navn).toBe('Verneskjold'); expect(finnUtstyr('vernebriller')!.navn).toBe('Vernebriller og hansker'); const l = lagLab(); l.ta('begerglass', 'b', 0, 0); l.ta('verneskjold', 's', 0, 0.2); expect(l.w.worldPose('s').pos[2]).toBeCloseTo(0.2, 1); });
});

describe('papir i klor', () => {
  it('blir rødt først, og så blekes det', () => {
    const l = lagLab(); l.ta('reagensror', 'r', 0, 0); l.mix('r').state.gas.Cl2 = 4e-4; l.ta('lakmuspapir', 'p', 0.2, 0); const farger: string[] = [], p = l.w.objects.get('p')!;
    se(l, { a: 'test', verktoy: 'p', i: 'r', hvor: 'munning' }, () => { l.mix('r').state.gas.Cl2 = 4e-4; const f = String(p.state.farge ?? ''); if (f && farger.at(-1) !== f) farger.push(f); }); expect(farger).toHaveLength(2); expect(farger[0]).toBe('#c8475a'); expect(p.state).toMatchObject({ bleket: true, fuktet: true });
  });
});

it('alle nye grep har krav til feltene, og alt nytt utstyr har beskrivelse', () => {
  for (const a of ['skyll', 'tørk', 'puss', 'bøy', 'luft', 'merk', 'løft']) expect(KRAV, a).toHaveProperty([a]);
  for (const id of ['tusj', 'sandpapir', 'torkepapir', 'bomullsdott', 'verneskjold']) { const d = CATALOG.find((x) => x.id === id)!; expect(d.beskrivelse.length, id).toBeGreaterThan(60); expect(d.bestemt, id).toBeTruthy(); expect(d.bygd, id).toBeTruthy(); }
});

describe('samme grep fra skrivefeltet, menyen og håndboka', () => {
  const B: Action[] = [
    { a: 'ta-fram', type: 'elektrode', id: 'e', storrelse: 'strimmel', state: { sub: 'Cu' }, at: [0.3, 0] }, { a: 'ta-fram', type: 'begerglass', id: 'av', storrelse: '250', at: [0, 0], etikett: 'Avfall' },
    { a: 'ta-fram', type: 'digeltang', id: 't', at: [-0.3, 0.1] }, { a: 'tilsett', til: 't', hva: { sub: 'Mg', g: 0.1, form: 'band' } }, { a: 'ta-fram', type: 'skilletrakt', id: 's', at: [-0.5, -0.1], innhold: [{ sub: 'H2O', mL: 40 }] }, { a: 'ta-fram', type: 'lakmuspapir', id: 'l', at: [0.5, 0.1] },
  ];
  it.each([
    ['skyll elektroden', 'skyll e'], ['vask elektroden', 'skyll e'], ['tørk elektroden', 'tørk e'], ['puss elektroden', 'puss e'], ['puss kobberstrimmelen', 'puss e'], ['bøy magnesiumbåndet', 'bøy t'],
    ['luft ut skilletrakten', 'luft s'], ['merk begerglasset', 'merk av'], ['løft begerglasset', 'løft av'], ['fukt lakmuspapiret', 'skyll l'], ['skyll begerglasset', 'tøm av'],
  ])('«%s» gjør %s', (tekst, svar) => { expect(kort(tolkKommando(tekst, benk(B).k()))).toBe(svar); });
  it('menyen på tingen har de samme grepene', () => {
    const b = benk(B), har = (id: string, til?: string) => mulige(b.w, id, til).map((m) => m.action.a);
    expect(har('e')).toContain('puss'); expect(har('e')).not.toContain('tørk'); b.w.do({ a: 'skyll', id: 'e' }, { straks: true }); expect(har('e')).toContain('tørk'); expect(har('e', 'av')).toContain('skyll'); expect(har('t')).toContain('bøy'); expect(har('av')).toContain('merk');
  });
});
