import { describe, expect, it } from 'vitest';
import { lagLab } from './lab-hjelp.ts';

/** Hele småforsøk fra tomt bord, slik håndboka kjører dem. */
describe('fulle forløp', () => {
  it('koker 100 mL vann over bunsenbrenner på 3–5 minutter', () => {
    const l = lagLab();
    l.ta('trefot', 't', 0); l.ta('bunsenbrenner', 'br', 0.4);
    l.ta('begerglass', 'b', -0.4, 0, [{ sub: 'H2O', mL: 100 }], { storrelse: '250' });
    l.ta('termometer', 'tm', 0.6);
    l.gjor({ a: 'plasser', id: 'b', i: 't' }); l.gjor({ a: 'plasser', id: 'br', i: 't', slot: 'under' }); l.gjor({ a: 'plasser', id: 'tm', i: 'b' });
    l.gjor({ a: 'tenn', id: 'br' });
    const t0 = l.w.t;
    l.spill({ a: 'vent', til: { t: 'hendelse', id: 'koking', obj: 'b' }, maks: 600 });
    expect(l.w.t - t0).toBeGreaterThan(150); expect(l.w.t - t0).toBeLessThan(330);
    expect(l.kjemi()).toContain('koking');
    l.w.step(20);
    const v = l.w.reading('tm')!; expect(v.verdi).toBeGreaterThan(98); expect(v.verdi).toBeLessThan(101);
    const T1 = l.T('b'); l.w.step(60); expect(Math.abs(l.T('b') - T1)).toBeLessThan(0.5); // temperaturen står stille under koking
    // Omtrent 0,07 g vann koker bort per sekund med 160 W
    const m = l.mix('b').vekt(); l.w.step(60); const tap = m - l.mix('b').vekt(); expect(tap).toBeGreaterThan(2.5); expect(tap).toBeLessThan(6);
    l.gjor({ a: 'slukk', id: 'br' });
    l.w.step(300); expect(l.T('b')).toBeLessThan(85); expect(l.T('b')).toBeGreaterThan(55);
  });

  it('titrerer 25 mL 0,10 M HCl med 0,10 M NaOH til svakt rosa', () => {
    const l = lagLab();
    l.ta('stativ', 's', 0); l.ta('byretteklemme', 'k', 0.3); l.gjor({ a: 'plasser', id: 'k', i: 's' });
    l.ta('byrette', 'by', 0.4, 0, [{ sub: 'NaOH', M: 0.1, mL: 50 }]); l.gjor({ a: 'plasser', id: 'by', i: 'k' });
    l.ta('erlenmeyerkolbe', 'e', -0.4, 0, [{ sub: 'HCl', M: 0.1, mL: 25 }, { sub: 'H2O', mL: 25 }, { sub: 'fenolftalein', drops: 3 }], { storrelse: '250' });
    l.gjor({ a: 'plasser', id: 'e', i: 'by' });
    const t0 = l.w.t;
    const x = l.spill({ a: 'titrer', byrette: 'by', til: { t: 'farge', obj: 'e', hue: [285, 345], metningMin: 0.05 } }, 600);
    const tid = l.w.t - t0; expect(tid).toBeGreaterThan(20); expect(tid).toBeLessThan(180);
    const V = l.w.journal.malinger.at(-1)!; expect(V.navn).toBe('Tilsatt volum'); expect(V.enhet).toBe('mL');
    expect(V.verdi).toBeGreaterThan(24.9); expect(V.verdi).toBeLessThan(25.15);
    expect(x.data.mL).toBeCloseTo(V.verdi, 1);
    expect(l.w.objects.get('by')!.state.kran).toBe(0);
    expect(l.w.analyse('e').pH!).toBeGreaterThan(8); expect(l.w.analyse('e').pH!).toBeLessThan(10.2);
    expect(l.w.reading('by')!.tekst).toMatch(/^2[45],\d\d$/);
  });

  it('samler karbondioksid fra marmor og saltsyre over vann', () => {
    const l = lagLab();
    l.ta('glasskar', 'kar', 0.4, 0, [{ sub: 'H2O', mL: 1500 }]);
    l.ta('malesylinder', 'm', 0, 0, undefined, { storrelse: '100' });
    l.gjor({ a: 'plasser', id: 'm', i: 'kar', slot: 'oppsamling' });
    expect(l.w.objects.get('m')!.state.invertert).toBe(true); expect(l.w.reading('m')!.verdi).toBeCloseTo(0, 0);
    l.ta('erlenmeyerkolbe', 'e', -0.4, 0, [{ sub: 'HCl', M: 2, mL: 50 }], { storrelse: '100' }); l.ta('gummipropp', 'p', -0.2);
    l.gjor({ a: 'tilsett', til: 'e', hva: { sub: 'CaCO3', g: 0.3, form: 'biter' } });
    l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.gjor({ a: 'koble', fra: 'p', til: 'm', med: 'slange' });
    l.w.step(600);
    // 0,300 g / 100,09 g/mol = 3,00 mmol CO2 → 72 mL ved 20 °C. Noe løser seg i syra og i vannet, noe luft fortrenges.
    const v = l.w.reading('m')!.verdi!;
    expect(v).toBeGreaterThan(45); expect(v).toBeLessThan(80);
    expect(l.mix('m').state.gas.CO2).toBeGreaterThan(l.mix('m').state.gas.N2 * 0.3);
  });

  it('feller blyjodid, filtrerer fra det gule stoffet og gir klart filtrat', () => {
    const l = lagLab();
    l.ta('begerglass', 'b', -0.3, 0, [{ sub: 'Pb(NO3)2', M: 0.1, mL: 20 }], { storrelse: '100' });
    l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'KI', M: 0.2, mL: 25 } }); l.w.step(10);
    expect(l.mix('b').analyse().solids[0].id).toBe('PbI2');
    const g0 = l.mix('b').analyse().solids[0].g; expect(g0).toBeGreaterThan(0.85); expect(g0).toBeLessThan(0.93); // 2 mmol PbI2 = 0,922 g, litt løst
    l.ta('erlenmeyerkolbe', 'e', 0.2, 0, undefined, { storrelse: '250' });
    l.ta('trakt', 'tr', 0.5, 0, undefined, { state: { filterpapir: true } }); l.gjor({ a: 'plasser', id: 'tr', i: 'e' });
    const t0 = l.w.t; l.spill({ a: 'filtrer', fra: 'b', trakt: 'tr' }, 1200);
    expect(l.w.t - t0).toBeGreaterThan(25); expect(l.w.t - t0).toBeLessThan(400);
    const rest = l.mix('tr').analyse().solids.find((s) => s.id === 'PbI2')!; expect(rest.g).toBeGreaterThan(0.9 * g0);
    expect(l.mix('e').analyse().solids.reduce((a, s) => a + s.g, 0)).toBeLessThan(0.01 * g0);
    expect(l.mix('e').volume).toBeGreaterThan(40);
    expect(l.w.test({ t: 'farge', obj: 'e', metningMax: 0.1 })).toBe(true);
    expect(l.w.visuell('e').lag[0].turbiditet).toBeLessThan(0.02);
  });

  it('Daniell-cella gir 1,10 V, og sinken blir lettere når den leverer strøm', () => {
    const l = lagLab();
    l.ta('begerglass', 'a', -0.2, 0, [{ sub: 'ZnSO4', M: 1, mL: 60 }], { storrelse: '100' }); l.ta('begerglass', 'k', 0.1, 0, [{ sub: 'CuSO4', M: 1, mL: 60 }], { storrelse: '100' });
    l.ta('elektrode', 'zn', -0.5, 0, undefined, { state: { sub: 'Zn' } }); l.ta('elektrode', 'cu', 0.5, 0, undefined, { state: { sub: 'Cu' } });
    l.gjor({ a: 'plasser', id: 'zn', i: 'a' }); l.gjor({ a: 'plasser', id: 'cu', i: 'k' });
    l.ta('multimeter', 'v', 0.4, 0.2);
    l.gjor({ a: 'koble', fra: 'cu', til: 'v', med: 'ledning', polTil: '+' }); l.gjor({ a: 'koble', fra: 'zn', til: 'v', med: 'ledning', polTil: '-' });
    l.w.step(2); expect(Math.abs(l.w.reading('v')!.verdi!)).toBeLessThan(0.05); // uten saltbro er kretsen brutt
    l.gjor({ a: 'koble', fra: 'a', til: 'k', med: 'saltbro' });
    l.w.step(5);
    expect(l.w.reading('v')!.verdi).toBeGreaterThan(1.07); expect(l.w.reading('v')!.verdi).toBeLessThan(1.12);
    const [mz, mc] = [l.w.objects.get('zn')!.state.masse, l.w.objects.get('cu')!.state.masse];
    l.gjor({ a: 'sett', id: 'v', felt: 'modus', verdi: 'mA' });
    l.w.step(1); const I = l.w.reading('v')!.verdi!; expect(I).toBeGreaterThan(3); expect(I).toBeLessThan(20); // saltbroen begrenser strømmen
    l.w.step(600);
    const dz = mz - l.w.objects.get('zn')!.state.masse, dc = l.w.objects.get('cu')!.state.masse - mc, Q = (I / 1000) * 600;
    const faraday = dc / ((Q / (2 * 96485)) * 63.55); expect(dc).toBeGreaterThan(5e-4); expect(faraday).toBeGreaterThan(0.93); expect(faraday).toBeLessThan(1.07); expect(dz / dc).toBeGreaterThan(0.95); expect(dz / dc).toBeLessThan(1.3);
  });

  it('elektrolyse av kobber(II)klorid gir kobber på katoden og klor på anoden', () => {
    const l = lagLab();
    l.ta('begerglass', 'b', 0, 0, [{ sub: 'CuCl2', M: 0.5, mL: 80 }], { storrelse: '100' });
    l.ta('elektrode', 'a', -0.4, 0, undefined, { state: { sub: 'C' } }); l.ta('elektrode', 'k', 0.4, 0, undefined, { state: { sub: 'C' } });
    l.gjor({ a: 'plasser', id: 'a', i: 'b' }); l.gjor({ a: 'plasser', id: 'k', i: 'b' });
    l.ta('stromforsyning', 's', 0.5, -0.2);
    l.gjor({ a: 'koble', fra: 's', til: 'a', med: 'ledning', polFra: '+' }); l.gjor({ a: 'koble', fra: 's', til: 'k', med: 'ledning', polFra: '-' });
    l.gjor({ a: 'sett', id: 's', felt: 'U', verdi: 4 }); l.gjor({ a: 'sett', id: 's', felt: 'pa', verdi: true });
    let Q = 0; for (let i = 0; i < 600; i++) { l.w.step(0.5); Q += l.w.objects.get('s')!.state.I * 0.5; }
    const m = l.w.objects.get('k')!.state.belegg.Cu * 63.546; expect(m).toBeGreaterThan(0.008);
    expect(m / ((Q / (2 * 96485)) * 63.546)).toBeGreaterThan(0.85); expect(m / ((Q / (2 * 96485)) * 63.546)).toBeLessThan(1.05);
    expect(l.w.hendelser.has('elektrode:Cl2/Cl-:oks')).toBe(true); expect(l.w.hendelser.has('elektrode:Cu+2/Cu:red')).toBe(true);
    expect(l.w.objects.get('a')!.state.belegg.Cu ?? 0).toBe(0);
  });
});
