/**
 * Oppsett slik elever bygger dem, også med vanlige feil: destillasjon, tilbakeløp, bad, filtrering, gass i sprøyte, rør og kalkvann,
 * og elektroder i saltsmelter, U-rør og Hofmann-apparat. Fasit er teori (Faraday, gassloven, kokepunkt) eller det som skjer i virkeligheten.
 * Kretser, galvaniske celler og vanlig elektrolyse står i lab-strom-kontroll.test.ts.
 */
import { describe, expect, it } from 'vitest';
import type { Reagens } from '../src/chem/types.ts';
import { mulige } from '../src/lab/placement.ts';
import type { Action } from '../src/lab/types.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const S = (l: Lab, id: string) => l.w.objects.get(id)!.state;
const sagt = (l: Lab) => l.meldinger().join(' | ');
const andel = (l: Lab, id: string, g: string) => { const q = l.mix(id).state.gas; let s = 0; for (const k in q) s += q[k]; return (q[g] ?? 0) / s; };
const i = (l: Lab, id: string, f: string, slot?: string) => l.gjor({ a: 'plasser', id, i: f, slot });
const sett = (l: Lab, id: string, felt: string, verdi: unknown) => l.gjor({ a: 'sett', id, felt, verdi } as Action);
const led = (l: Lab, ...p: string[]) => { for (let k = 0; k + 1 < p.length; k += 2) { const [fra, kontaktFra] = p[k].split('.'), [til, kontaktTil] = p[k + 1].split('.'); l.gjor({ a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil } as Action); } };
const el = (l: Lab, id: string, f: string, sub: string, slot?: string) => { l.ta('elektrode', id, undefined, undefined, undefined, { state: { sub } }); i(l, id, f, slot); };
const kilde = (l: Lab, U: number, Imaks = 5) => l.ta('stromforsyning', 's', -0.6, -0.2, undefined, { state: { U, Imaks, pa: true } });
const V_MOL = 24055; // mL per mol ved 20 °C og 1 atm

/** Kolbe i klemme over varmeplate, med eller uten vannbad. */
function klemt(innh: Reagens[], varme: number, bad?: Reagens, str = '250'): Lab {
  const l = lagLab(); l.ta('stativ', 'st', 0, 0); l.ta('klemme', 'kl'); i(l, 'kl', 'st'); l.ta('varmeplate', 'pl', 0, 0.12); i(l, 'pl', 'kl', 'under');
  if (bad) { l.ta('begerglass', 'bad', 0.5, 0.2, [bad], { storrelse: '600' }); i(l, 'bad', 'pl'); }
  l.ta('rundkolbe', 'k', 0.4, 0, innh, { storrelse: str }); i(l, 'k', 'kl'); sett(l, 'pl', 'varme', varme); return l;
}
function destiller(innh: Reagens[], varme: number, o: { vann?: boolean; forlag?: boolean; kjoler?: boolean; bad?: Reagens; str?: string } = {}): Lab {
  const l = klemt(innh, varme, o.bad, o.str); l.ta('destillasjonsbro', 'h', 0.6, 0); i(l, 'h', 'k'); l.ta('termometer', 't', 0.8, -0.2); i(l, 't', 'h');
  if (o.kjoler !== false) { l.ta('liebigkjoler', 'kj', 0.8, 0.2); i(l, 'kj', 'h'); if (o.vann === false) sett(l, 'kj', 'vann', false); }
  if (o.forlag !== false && o.kjoler !== false) { l.ta('begerglass', 'f', 0.9, 0.3, undefined, { storrelse: '100' }); i(l, 'f', 'kj', 'under'); }
  return l;
}
const etanol = (l: Lab, id: string) => l.mix(id).mol('aq:etanol') + l.mix(id).mol('org:etanol');

describe('destillasjon og tilbakeløp', { timeout: 120000 }, () => {
  const sprit: Reagens[] = [{ sub: 'etanol', mL: 20, T: 60 }, { sub: 'H2O', mL: 30, T: 60 }];
  it('1 sprit på 40 %: destillatet holder rundt 80 %, og termometeret viser rundt 80 °C', () => {
    const l = destiller(sprit, 350, { str: '100' }); l.w.step(900); const f = l.mix('f');
    expect(f.volume).toBeGreaterThan(4); const pst = (100 * etanol(l, 'f') * 58.4) / f.volume; expect(pst).toBeGreaterThan(70); expect(pst).toBeLessThan(96);
    expect(l.w.reading('t')!.verdi!).toBeGreaterThan(77); expect(l.w.reading('t')!.verdi!).toBeLessThan(87);
  });
  it('2 kjølevannet er av: nesten ingenting i forlaget, og eleven får vite hvorfor', () => { const l = destiller(sprit, 350, { vann: false, str: '100' }); l.w.step(700); expect(l.mix('f').volume).toBeLessThan(0.15 * (50 - l.mix('k').volume)); expect(sagt(l)).toContain('Kjølevannet er ikke på'); });
  it('3 uten kjøler går dampen ut i rommet', () => { const l = destiller(sprit, 350, { kjoler: false, str: '100' }); l.w.step(700); expect(l.mix('k').volume).toBeLessThan(48); expect(sagt(l)).toContain('Sett en liebigkjøler på sidearmen'); });
  it('4 saltvann med kaliumpermanganat gir fargeløst vann uten ioner', () => { const l = destiller([{ sub: 'NaCl', M: 0.5, mL: 40, T: 80 }, { sub: 'KMnO4', g: 0.05 }], 350, { str: '100' }); l.w.step(900); expect(l.mix('f').volume).toBeGreaterThan(2); for (const x of ['Na+', 'Cl-', 'MnO4-']) expect(l.mix('f').mol(`aq:${x}`), x).toBeLessThan(1e-9); expect(l.mix('k').mol('aq:Na+')).toBeCloseTo(0.02, 5); });
  // Uten kolonne viser termometeret duggpunktet til dampen, som er temperaturen i kolben: 62 °C med 50 volum-% aceton (x = 0,20, y = 0,81), og mer etter hvert som acetonen minker. 56 °C krever kolonne.
  it('5 aceton skilles fra vann i vannbad: damptemperatur 60–67 °C ved de første milliliterne', () => {
    const l = destiller([{ sub: 'propanon', mL: 25, T: 45 }, { sub: 'H2O', mL: 25, T: 45 }], 250, { bad: { sub: 'H2O', mL: 500, T: 85 }, str: '100' }); for (let t = 0; t < 700 && l.mix('f').volume < 4; t++) l.w.step(1);
    const f = l.mix('f'), T = l.w.reading('t')!.verdi!; expect(f.volume).toBeGreaterThan(3); expect(T).toBeGreaterThan(60); expect(T).toBeLessThan(67); expect(Math.abs(T - l.T('k'))).toBeLessThan(2); expect((f.mol('aq:propanon') * 58.08) / 0.79 / f.volume).toBeGreaterThan(0.85);
  });
  it('6 tilbakeløp i en halvtime: volumet holder seg. Uten kjølevann koker etanolen bort', () => {
    const f = (vann: boolean) => { const l = klemt([{ sub: 'etanol', mL: 50, T: 60 }], 250, undefined, '100'); l.ta('liebigkjoler', 'kj', 0.8, 0.2); i(l, 'kj', 'k'); if (!vann) sett(l, 'kj', 'vann', false); l.w.step(1800); return l; };
    const a = f(true), b = f(false); expect(a.mix('k').volume).toBeGreaterThan(49); expect(a.T('k')).toBeCloseTo(78.3, 0); expect(sagt(a)).toContain('tilbakeløp'); expect(b.mix('k').volume).toBeLessThan(40); expect(sagt(b)).toContain('Kjølevannet er ikke på');
  });
  it('7 en rund kolbe over varmeplate varmes sakte, og eleven får vite hvorfor', () => { const l = klemt([{ sub: 'H2O', mL: 100 }], 200); l.w.step(400); expect(l.T('k')).toBeLessThan(60); expect(sagt(l)).toContain('bare varme gjennom lufta'); });
});

describe('oppvarming og bad', { timeout: 120000 }, () => {
  it('49 for lite vann i badet: kolben når ikke ned, og eleven får vite det', () => { const l = klemt([{ sub: 'H2O', mL: 50 }], 100, { sub: 'H2O', mL: 250 }, '100'); expect(sagt(l)).toContain('når ikke ned i væsken'); });
  it('8 reagensrør med etanol i kokende vannbad koker ved 78 °C, og badet stopper på 100 °C', () => { const l = lagLab(); l.ta('varmeplate', 'pl', 0); l.ta('begerglass', 'bad', 0.3, 0, [{ sub: 'H2O', mL: 250, T: 85 }], { storrelse: '400' }); i(l, 'bad', 'pl'); l.ta('reagensror', 'r', 0.6, 0, [{ sub: 'etanol', mL: 5 }]); i(l, 'r', 'bad'); sett(l, 'pl', 'varme', 300); l.w.step(500); expect(l.T('bad')).toBeCloseTo(100, 0); expect(l.T('r')).toBeCloseTo(78.3, 0); expect(l.mix('r').volume).toBeLessThan(4.5); });
  it('9 varmt rør i isbad', () => { const l = lagLab(); l.ta('begerglass', 'bad', 0, 0, [{ sub: 'H2O', mL: 200, T: 0 }, { sub: 'H2O', form: 'biter', g: 100, T: -5 }], { storrelse: '400' }); l.ta('reagensror', 'r', 0.3, 0, [{ sub: 'H2O', mL: 10, T: 90 }]); i(l, 'r', 'bad'); l.w.step(240); expect(l.T('r')).toBeLessThan(15); expect(l.T('bad')).toBeLessThan(5); });
  it('10 kolbe med tett propp på plata: trykket stiger og proppen spretter av', () => { const l = lagLab(); l.ta('varmeplate', 'pl', 0); l.ta('erlenmeyerkolbe', 'k', 0.3, 0, [{ sub: 'H2O', mL: 50, T: 60 }]); i(l, 'k', 'pl'); l.ta('gummipropp', 'p', 0.5); i(l, 'p', 'k'); sett(l, 'pl', 'varme', 300); l.w.step(400); expect(l.w.objects.get('p')!.parent).toBeUndefined(); expect(sagt(l)).toContain('Proppen spretter av'); expect(sagt(l)).toMatch(/1,\d+ bar/); expect(sagt(l)).not.toMatch(/\d\.\d/); });
  it('11 sprit i åpent beger over gassflamme tar fyr', () => { const l = lagLab(); l.ta('trefot', 'tf', 0); l.ta('bunsenbrenner', 'br', 0.3); i(l, 'br', 'tf', 'under'); l.ta('begerglass', 'b', 0.5, 0, [{ sub: 'etanol', mL: 50 }]); i(l, 'b', 'tf'); l.gjor({ a: 'tenn', id: 'br' }); l.w.step(90); expect(sagt(l)).toContain('ta fyr'); expect(l.kjemi()).toContain('brann:etanol'); });
  it('12 lufta i en tom kolbe utvider seg i sprøyta når kolben varmes, og går tilbake (Charles’ lov)', () => {
    const l = lagLab(); l.ta('varmeplate', 'pl', 0); l.ta('erlenmeyerkolbe', 'k', 0.3, 0.2); i(l, 'k', 'pl'); l.ta('gummipropp', 'p', 0.5, 0.2); i(l, 'p', 'k'); l.ta('gassproyte', 'g', 0.5); l.gjor({ a: 'koble', fra: 'p', til: 'g', med: 'slange' }); sett(l, 'pl', 'varme', 100); l.w.step(600);
    const T = l.T('k') + 273.15, n = l.mix('k').state.gas, m = l.mix('g').state.gas, s = (q: Record<string, number>) => Object.values(q).reduce((a, b) => a + b, 0); expect(T).toBeGreaterThan(340); expect(s(m) / (s(n) + s(m))).toBeCloseTo(1 - 293.15 / T, 2); expect(S(l, 'g').mL).toBeGreaterThan(40);
    l.gjor({ a: 'løsne', id: 'k', til: [0, 0.35] }); l.w.step(900); expect(S(l, 'g').mL).toBeLessThan(2);
  });
  it('13 et varmt, tomt begerglass blir kaldt igjen', () => { const l = lagLab(); l.ta('varmeplate', 'pl', 0); l.ta('begerglass', 'b', 0.3); i(l, 'b', 'pl'); sett(l, 'pl', 'varme', 200); l.w.step(400); expect(l.T('b')).toBeGreaterThan(90); l.gjor({ a: 'løsne', id: 'b', til: [0.4, 0.2] }); l.w.step(1200); expect(l.T('b')).toBeLessThan(30); });
  it('14 et glass over et tent lys kveler det. Glasset kan ikke stå på lyset', () => {
    const l = lagLab(); l.ta('telys', 't', 0); l.gjor({ a: 'tenn', id: 't' }); l.ta('begerglass', 'b', 0.3, 0, undefined, { storrelse: '600' }); expect(l.nekt({ a: 'plasser', id: 'b', i: 't' })).toContain('opp ned over flammen');
    const m = mulige(l.w, 'b', 't').find((x) => x.navn.includes('opp ned over flammen'))!; expect(m).toBeDefined(); const x = l.spill(m.action); expect(x.resultat).toContain('slukner'); expect(S(l, 't').tent).toBe(false);
  });
});

describe('filtrering og skilling', { timeout: 120000 }, () => {
  const trakt = (l: Lab, k = 'erlenmeyerkolbe') => { l.ta(k, 'e', 0.2); l.ta(k === 'sugekolbe' ? 'buchnertrakt' : 'trakt', 't', 0.4); i(l, 't', 'e'); };
  const slam = (sub: string, g: number, mL: number): Lab => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub, g }, { sub: 'H2O', mL }]); return l; };
  it('15 sand og salt: sanden blir i papiret, og saltet kommer fram ved inndamping', () => {
    const l = slam('SiO2', 5, 50); l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'NaCl', g: 5 } }); l.gjor({ a: 'rør', id: 'b', s: 30 }); l.w.step(30); trakt(l); l.gjor({ a: 'filtrer', fra: 'b', trakt: 't' }); l.w.step(200);
    expect(l.mix('t').mol('s:SiO2') * 60.08).toBeCloseTo(5, 1); expect(l.mix('e').mol('s:SiO2')).toBe(0); expect(l.mix('e').mol('aq:Na+') * 58.44).toBeGreaterThan(4.6);
    l.gjor({ a: 'løsne', id: 't' }); l.ta('trefot', 'tf', -0.4); l.ta('bunsenbrenner', 'br', -0.6); i(l, 'br', 'tf', 'under'); l.ta('inndampingsskal', 's', -0.3, 0.2); l.gjor({ a: 'hell', fra: 'e', til: 's', mL: 20 }); i(l, 's', 'tf'); l.gjor({ a: 'tenn', id: 'br' }); l.w.step(600); expect(l.mix('s').mol('s:NaCl') * 58.44).toBeGreaterThan(1.7);
  });
  it('16 uten filterpapir renner bunnfallet gjennom, og det meldes ikke som ny felling', () => { const l = slam('BaSO4', 1, 50); trakt(l); sett(l, 't', 'filterpapir', false); l.gjor({ a: 'filtrer', fra: 'b', trakt: 't' }); l.w.step(60); expect(l.mix('e').mol('s:BaSO4') * 233.4).toBeGreaterThan(0.95); expect(sagt(l)).toContain('ikke filterpapir'); expect(l.kjemi()).not.toContain('felling:BaSO4'); });
  it('17 trakt uten kolbe under', () => { const l = slam('CaCO3', 1, 50); l.ta('trakt', 't', 0.4); expect(l.nekt({ a: 'filtrer', fra: 'b', trakt: 't' })).toContain('sett et glass under'); });
  it('18 for mye i trakten renner over kanten', () => { const l = slam('CaCO3', 3, 200); trakt(l); expect(l.nekt({ a: 'hell', fra: 'b', til: 't' })).toContain('fullt i trakten'); l.w.step(60); expect(l.mix('b').volume).toBeGreaterThan(100); });
  it('19 trakt i stativring over et begerglass', () => { const l = slam('CaCO3', 2, 60); l.ta('stativ', 'st', 0.6); l.ta('stativring', 'r'); i(l, 'r', 'st'); l.ta('trakt', 't', 0.4); i(l, 't', 'r'); l.ta('begerglass', 'f', 0.9); i(l, 'f', 't', 'under'); l.gjor({ a: 'filtrer', fra: 'b', trakt: 't' }); l.w.step(300); expect(l.mix('f').volume).toBeGreaterThan(57); expect(l.mix('f').mol('s:CaCO3')).toBe(0); });
  it('20 Büchnertrakt: suget gjør det raskere og bunnfallet tørrere', () => {
    const f = (sug: boolean) => { const l = slam('CaCO3', 2, 60); trakt(l, 'sugekolbe'); sett(l, 't', 'vakuum', sug); const x = l.w.do({ a: 'filtrer', fra: 'b', trakt: 't' }); void x; l.w.step(35); return l; }; const uten = f(false), med = f(true); expect(med.mix('e').volume).toBeGreaterThan(uten.mix('e').volume + 10);
  });
  it('21 kaliumnitrat: 50 g i 50 mL vann på 80 °C kjøler løsningen så mye at alt ikke løses', () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 50, T: 80 }, { sub: 'KNO3', g: 50 }]); l.gjor({ a: 'rør', id: 'b', s: 60 }); l.w.step(60); expect(l.T('b')).toBeGreaterThan(25); expect(l.T('b')).toBeLessThan(45); expect(l.mix('b').mol('s:KNO3') * 101.1).toBeGreaterThan(15); });
  it('22 bunnfall vaskes med vann: ionene følger filtratet', () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'BaCl2', M: 0.1, mL: 50 }, { sub: 'Na2SO4', M: 0.1, mL: 50 }]); l.w.step(20); expect(l.kjemi().filter((x) => x === 'felling:BaSO4')).toHaveLength(1); trakt(l); l.gjor({ a: 'filtrer', fra: 'b', trakt: 't' }); l.w.step(100); const n = l.mix('t').mol('aq:Cl-'); l.gjor({ a: 'tilsett', til: 't', hva: { sub: 'H2O', mL: 30 } }); l.w.step(100); expect(l.mix('t').mol('aq:Cl-')).toBeLessThan(0.15 * n); /* litt henger igjen i glasset som ikke er skylt */ expect(l.mix('t').mol('s:BaSO4')).toBeGreaterThan(0.0047); expect(l.mix('t').mol('s:BaSO4') + l.mix('b').mol('s:BaSO4')).toBeCloseTo(0.005, 4); expect(l.kjemi().filter((x) => x === 'felling:BaSO4')).toHaveLength(1); });
  it('23 dekantering av sand: vannet går over, sanden blir', () => { const l = slam('SiO2', 10, 80); l.ta('begerglass', 'c', 0.2); l.w.step(30); l.gjor({ a: 'hell', fra: 'b', til: 'c', dekanter: true }); expect(l.mix('c').volume).toBeGreaterThan(70); expect(l.mix('c').mol('s:SiO2')).toBeLessThan(1e-4); });
  it('24 skilletrakt: propp på gir undertrykk, og uten glass under går ikke kranen opp', () => {
    const l = lagLab(); l.ta('stativ', 'st', 0); l.ta('stativring', 'r'); i(l, 'r', 'st'); l.ta('skilletrakt', 's', 0.4, 0, [{ sub: 'H2O', mL: 50 }, { sub: 'heksan', mL: 50 }]); i(l, 's', 'r'); l.ta('gummipropp', 'p', 0.6); i(l, 'p', 's'); expect(l.nekt({ a: 'kran', id: 's', apning: 1 })).toContain('Sett et glass under');
    l.ta('begerglass', 'b', 0.6, 0.2); i(l, 'b', 's', 'under'); l.gjor({ a: 'kran', id: 's', apning: 1 }); l.w.step(30); expect(l.mix('b').volume).toBeLessThan(1); expect(sagt(l)).toContain('undertrykk'); l.gjor({ a: 'løsne', id: 'p' }); l.gjor({ a: 'kran', id: 's', apning: 1 }); l.w.step(60); expect(l.mix('b').volume).toBeGreaterThan(90);
  });
  it('25 trakt i en kolbe med propp', () => { const l = lagLab(); l.ta('malekolbe', 'm', 0); l.ta('gummipropp', 'p', 0.2); i(l, 'p', 'm'); l.ta('trakt', 't', 0.4); expect(l.nekt({ a: 'plasser', id: 't', i: 'm' })).toContain('gummiproppen'); expect(l.nekt({ a: 'tilsett', til: 'm', hva: { sub: 'H2O', mL: 10 } })).toContain('Ta ut proppen'); });
});

describe('gass', { timeout: 120000 }, () => {
  /** Kolbe der gassen dannes, med propp og slange til `til`. */
  const gass = (l: Lab, innh: Reagens[], fast: Reagens | null, til?: string) => { l.ta('erlenmeyerkolbe', 'k', -0.3, 0, innh); l.ta('gummipropp', 'p', -0.1, 0.25); if (fast) l.gjor({ a: 'tilsett', til: 'k', hva: fast }); i(l, 'p', 'k'); if (til) l.gjor({ a: 'koble', fra: 'p', til, med: 'slange' }); };
  const overVann = (l: Lab, type = 'reagensror', storrelse?: string) => { l.ta('glasskar', 'kar', 0.3, 0, [{ sub: 'H2O', mL: 2000 }]); l.ta(type, 'r', 0.6, 0.2, undefined, { storrelse }); i(l, 'r', 'kar', 'oppsamling'); };
  const syre: Reagens[] = [{ sub: 'HCl', M: 2, mL: 50 }];
  it('26 magnesium i syre: sprøyta får det gassloven sier', () => { const l = lagLab(); l.ta('gassproyte', 'g', 0.4); gass(l, syre, { sub: 'Mg', g: 0.07 }, 'g'); l.w.step(400); const teori = (0.07 / 24.305) * V_MOL; expect(S(l, 'g').mL).toBeGreaterThan(0.93 * teori); expect(S(l, 'g').mL).toBeLessThan(teori + 4 + 0.0231 * (300 + teori)); /* proppen presser inn opptil 4 mL, og lufta i kolben tar opp vanndamp */ });
  it('27 mer gass enn sprøyta rommer: beskjed, og så spretter proppen', () => { const l = lagLab(); l.ta('gassproyte', 'g', 0.4); gass(l, syre, { sub: 'CaCO3', g: 2 }, 'g'); l.w.step(400); expect(S(l, 'g').mL).toBeCloseTo(100, 0); expect(sagt(l)).toContain('Gassprøyta er full'); expect(l.w.objects.get('p')!.parent).toBeUndefined(); });
  it('28 glemt slange: proppen spretter av', () => { const l = lagLab(); gass(l, syre, { sub: 'CaCO3', g: 2 }); l.w.step(200); expect(l.w.objects.get('p')!.parent).toBeUndefined(); expect(sagt(l)).toContain('Proppen spretter av'); });
  it('29 glemt propp: slangen henger løst, og sprøyta forblir tom', () => { const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, syre); l.ta('gassproyte', 'g', 0.4); l.gjor({ a: 'koble', fra: 'k', til: 'g', med: 'slange' }); expect(sagt(l)).toContain('Slangen henger løst'); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'CaCO3', g: 1 } }); l.w.step(200); expect(S(l, 'g').mL).toBeLessThan(1); });
  it('30 kalkvann blir blakt av CO₂ og klarner delvis når det kommer mer', () => { const l = lagLab(); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'Ca(OH)2', M: 0.02, mL: 100 }]); gass(l, syre, { sub: 'CaCO3', g: 5 }, 'b'); let maks = 0; for (let k = 0; k < 40; k++) { l.w.step(10); maks = Math.max(maks, l.mix('b').mol('s:CaCO3')); } expect(maks).toBeGreaterThan(1.4e-3); expect(l.mix('b').mol('s:CaCO3')).toBeLessThan(0.85 * maks); });
  it('31 CO₂ over vann: noe løser seg, så volumet er litt under det teoretiske', () => { const l = lagLab(); overVann(l, 'malesylinder', '250'); gass(l, syre, { sub: 'CaCO3', g: 1 }, 'r'); l.w.step(500); const v = l.w.reading('r')!.verdi!; expect(v).toBeLessThan(240); expect(v).toBeGreaterThan(170); });
  it('32 ammoniakk kan ikke samles over vann: den løser seg i karet', () => { const l = lagLab(); overVann(l); l.ta('varmeplate', 'pl', -0.7); gass(l, [{ sub: 'NH4Cl', g: 3 }, { sub: 'Ca(OH)2', g: 3 }, { sub: 'H2O', mL: 10 }], null, 'r'); i(l, 'k', 'pl'); sett(l, 'pl', 'varme', 150); l.w.step(400); expect(andel(l, 'k', 'NH3')).toBeGreaterThan(0.1); expect(andel(l, 'r', 'NH3')).toBeLessThan(0.12); expect(l.w.analyse('kar').pH!).toBeGreaterThan(9.5); });
  it('33 slangen står i vann når kolben avkjøles: tilbakeslag', () => { const l = lagLab(); l.ta('varmeplate', 'pl', 0); l.ta('begerglass', 'b', 0.4, 0, [{ sub: 'H2O', mL: 150 }]); gass(l, [{ sub: 'H2O', mL: 10, T: 60 }], null, 'b'); i(l, 'k', 'pl'); sett(l, 'pl', 'varme', 200); l.w.step(240); sett(l, 'pl', 'varme', 0); l.gjor({ a: 'løsne', id: 'k', til: [0, 0.35] }); l.w.step(400); expect(sagt(l)).toContain('Tilbakeslag'); expect(l.mix('k').volume).toBeGreaterThan(50); });
  it('34 oksygen fra hydrogenperoksid og brunstein tenner en glødende flis', () => { const l = lagLab(); overVann(l); gass(l, [{ sub: 'H2O2', pst: 3, mL: 60 }], { sub: 'MnO2', g: 0.3 }, 'r'); l.w.step(300); expect(andel(l, 'r', 'O2')).toBeGreaterThan(0.8); l.ta('treflis', 'f', 0.6, -0.2); l.gjor({ a: 'tenn', id: 'f' }); l.gjor({ a: 'slukk', id: 'f' }); l.gjor({ a: 'løsne', id: 'r' }); expect(l.gjor({ a: 'test', verktoy: 'f', i: 'r' }).resultat).toContain('oksygen'); });
  it('35 kaliumpermanganat varmes i reagensrør og gir oksygen', () => { const l = lagLab(); l.ta('stativ', 'st', 0); l.ta('klemme', 'kl'); i(l, 'kl', 'st'); l.ta('reagensror', 'r', 0.3, 0, [{ sub: 'KMnO4', g: 1 }]); l.ta('bunsenbrenner', 'br', 0.5); i(l, 'br', 'kl', 'under'); i(l, 'r', 'kl'); l.gjor({ a: 'tenn', id: 'br' }); l.w.step(90); expect(andel(l, 'r', 'O2')).toBeGreaterThan(0.8); });
  it('36 kalsiumkarbid og vann: gassen brenner', () => { const l = lagLab(); overVann(l); gass(l, [{ sub: 'H2O', mL: 60 }], { sub: 'CaC2', g: 0.5 }, 'r'); l.w.step(200); l.gjor({ a: 'løsne', id: 'r' }); l.ta('treflis', 'f', 0.6, -0.2); l.gjor({ a: 'tenn', id: 'f' }); expect(l.gjor({ a: 'test', verktoy: 'f', i: 'r' }).resultat).toContain('etyn'); });
});

describe('elektroder', { timeout: 120000 }, () => {
  const digel = (sub: string, g: number, U: number, tent = true): Lab => { const l = lagLab(); l.ta('trefot', 'tf', 0); l.ta('bunsenbrenner', 'br', 0.3); i(l, 'br', 'tf', 'under'); l.ta('leirtrekant', 'tr', -0.3, 0.2); i(l, 'tr', 'tf'); l.ta('digel', 'd', 0.5, 0, [{ sub, g }]); i(l, 'd', 'tr'); /* saltet smelter ikke i en digel på trådnett: nettet sprer flammen, og digelen blir under 400 °C */ el(l, 'a', 'd', 'C'); el(l, 'c', 'd', 'C'); kilde(l, U); led(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); if (tent) l.gjor({ a: 'tenn', id: 'br' }); return l; };
  it('37 fast blybromid leder ikke, og eleven får vite hvorfor', () => { const l = digel('PbBr2', 30, 6, false); l.w.step(10); expect(S(l, 's').I).toBeLessThan(1e-6); expect(sagt(l)).toContain('sitter fast i krystallen'); });
  it('38 smeltet blybromid gir bly og bromdamp etter Faradays lov', () => { const l = digel('PbBr2', 30, 6); let Q = 0; for (let k = 0; k < 300; k++) { l.w.step(1); Q += S(l, 's').I; } expect(l.kjemi()).toContain('smelting:PbBr2'); expect(l.kjemi()).toContain('elektrode:Br2/Br-:oks'); expect(l.kjemi()).toContain('elektrode:Pb+2/Pb:red'); expect(l.mix('d').mol('s:Pb') / (Q / 2 / 96485)).toBeCloseTo(1, 1); expect(l.mix('d').mol('s:Pb') + l.mix('d').mol('s:PbBr2')).toBeCloseTo(30 / 367.01, 4); expect(S(l, 'a').gass.sub).toBe('Br2'); });
  it('39 under spaltingsspenningen (1,05 V) skjer det ingenting i smelten', () => { const l = digel('PbBr2', 30, 0.9); l.w.step(200); expect(l.kjemi()).toContain('smelting:PbBr2'); expect(S(l, 's').I).toBeLessThan(1e-3); });
  it('40 sinkklorid smelter lett, men leder mye dårligere enn blybromid', () => { const l = digel('ZnCl2', 15, 12); l.w.step(200); expect(S(l, 's').I).toBeGreaterThan(0.1); expect(S(l, 's').I).toBeLessThan(1.5); expect(l.mix('d').mol('s:Zn')).toBeGreaterThan(1e-4); });
  it('41 U-rør med propp over katoden: hydrogenet går i sprøyta etter Faradays lov', () => { const l = lagLab(); l.ta('u-ror', 'u', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 80 }]); el(l, 'a', 'u', 'C', 'venstre'); el(l, 'c', 'u', 'C', 'hoyre'); l.ta('gummipropp', 'p', 0.3); i(l, 'p', 'u', 'propp_hoyre'); l.ta('gassproyte', 'g', 0.5, 0.2); l.gjor({ a: 'koble', fra: 'p', til: 'g', med: 'slange' }); kilde(l, 12, 2); led(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); let Q = 0; for (let k = 0; k < 300; k++) { l.w.step(1); Q += S(l, 's').I; } expect(S(l, 'g').mL / ((Q / 2 / 96485) * V_MOL)).toBeCloseTo(1, 0); expect(S(l, 'g').mL).toBeGreaterThan(4); });
  it('42 tre Daniell-celler i serie spalter kobberklorid', () => {
    const l = lagLab(); for (let k = 0; k < 3; k++) { l.ta('begerglass', `z${k}`, -0.7 + k * 0.3, -0.15, [{ sub: 'ZnSO4', M: 1, mL: 150 }]); l.ta('begerglass', `k${k}`, -0.6 + k * 0.3, -0.15, [{ sub: 'CuSO4', M: 1, mL: 150 }]); el(l, `Z${k}`, `z${k}`, 'Zn'); el(l, `K${k}`, `k${k}`, 'Cu'); l.gjor({ a: 'koble', fra: `z${k}`, til: `k${k}`, med: 'saltbro' }); }
    l.ta('begerglass', 'e', 0.5, 0.2, [{ sub: 'CuCl2', M: 0.5, mL: 150 }]); el(l, 'a', 'e', 'C'); el(l, 'c', 'e', 'C'); led(l, 'K0.klemme', 'Z1.klemme', 'K1.klemme', 'Z2.klemme', 'K2.klemme', 'a.klemme', 'Z0.klemme', 'c.klemme'); let Q = 0; for (let k = 0; k < 120; k++) { l.w.step(1); Q += S(l, 'a').I; } expect(S(l, 'a').I).toBeGreaterThan(3e-3); expect(S(l, 'c').belegg.Cu / (Q / 2 / 96485)).toBeCloseTo(1, 1);
  });
  it('50 like over grensestrømmen for kobber står spenningen stille, og resten av strømmen gir litt hydrogen', () => { // boblene rører om i laget ved katoden. Før svingte spenningen med 0,7 V fem ganger i sekundet
    const l = lagLab(); l.ta('begerglass', 'g', 0, 0, [{ sub: 'CuCl2', M: 0.5, mL: 80 }]); el(l, 'a', 'g', 'C'); el(l, 'c', 'g', 'C'); kilde(l, 12, 0.25); led(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); l.w.step(20);
    const E: number[] = []; for (let k = 0; k < 40; k++) { l.w.step(0.25); E.push(S(l, 'c').E); } expect(Math.max(...E) - Math.min(...E)).toBeLessThan(0.03); expect(S(l, 's').I).toBeCloseTo(0.25, 4); });
  it('43 brukt Hofmann-apparat er en brenselcelle på rundt 1 V', () => { const l = lagLab(); l.ta('hoffmannapparat', 'h', 0, 0, [{ sub: 'H2SO4', M: 0.5, mL: 100 }]); kilde(l, 12, 2); led(l, 's.pluss', 'h.pluss', 's.minus', 'h.minus'); l.w.step(200); expect(S(l, 'h').H2mL / S(l, 'h').O2mL).toBeCloseTo(2, 0); l.gjor({ a: 'koble-fra', fra: 's' }); l.ta('multimeter', 'm', 0.6, 0.3); led(l, 'h.pluss', 'm.pluss', 'h.minus', 'm.minus'); l.w.step(5); expect(l.w.reading('m')!.verdi!).toBeGreaterThan(0.8); expect(l.w.reading('m')!.verdi!).toBeLessThan(1.23); });
  it('44 rent vann i Hofmann-apparatet: ingen gass, og eleven får vite hva som mangler', () => { const l = lagLab(); l.ta('hoffmannapparat', 'h', 0, 0, [{ sub: 'H2O', mL: 100 }]); kilde(l, 12, 2); led(l, 's.pluss', 'h.pluss', 's.minus', 'h.minus'); l.w.step(60); expect(S(l, 'h').H2mL).toBeLessThan(0.05); expect(sagt(l)).toContain('leder nesten ikke strøm'); });
  it('45 saltet kommer i etterpå: da går strømmen', () => { const l = lagLab(); l.ta('begerglass', 'g', 0, 0, [{ sub: 'H2O', mL: 150 }]); el(l, 'a', 'g', 'C'); el(l, 'c', 'g', 'C'); kilde(l, 9); led(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); l.w.step(8); expect(S(l, 's').I).toBeLessThan(1e-3); l.gjor({ a: 'tilsett', til: 'g', hva: { sub: 'NaCl', g: 5 } }); l.gjor({ a: 'rør', id: 'g', s: 10 }); l.w.step(20); expect(S(l, 's').I).toBeGreaterThan(0.3); });
  it('46 begge ledningene på samme elektrode er en kortslutning', () => { const l = lagLab(); l.ta('begerglass', 'g', 0, 0, [{ sub: 'CuSO4', M: 0.5, mL: 150 }]); el(l, 'a', 'g', 'Cu'); el(l, 'c', 'g', 'Cu'); kilde(l, 6, 2); led(l, 's.pluss', 'a.klemme', 's.minus', 'a.klemme'); l.w.step(8); expect(sagt(l)).toContain('Kortslutning'); });
  it('47 saltbro når det ene glasset er tomt', () => { const l = lagLab(); l.ta('begerglass', 'x', -0.1, 0, [{ sub: 'ZnSO4', M: 1, mL: 100 }]); l.ta('begerglass', 'y', 0.1); expect(l.nekt({ a: 'koble', fra: 'x', til: 'y', med: 'saltbro' })).toContain('Fyll løsning'); });
  it('48 konsentrasjonscelle med kobber gir noen titalls millivolt', () => { const l = lagLab(); l.ta('begerglass', 'x', -0.1, 0, [{ sub: 'CuSO4', M: 0.001, mL: 100 }]); l.ta('begerglass', 'y', 0.1, 0, [{ sub: 'CuSO4', M: 1, mL: 100 }]); el(l, 'a', 'x', 'Cu'); el(l, 'c', 'y', 'Cu'); l.gjor({ a: 'koble', fra: 'x', til: 'y', med: 'saltbro' }); l.ta('multimeter', 'v', 0.4); led(l, 'c.klemme', 'v.pluss', 'a.klemme', 'v.minus'); l.w.step(4); const u = l.w.reading('v')!; /* PHREEQC: 0,061 V */ expect(u.verdi! / (u.enhet === 'mV' ? 1000 : 1)).toBeGreaterThan(0.045); expect(u.verdi! / (u.enhet === 'mV' ? 1000 : 1)).toBeLessThan(0.08); });
});
