/** Utstyret i utstyr-fag.glb: at det finnes i skapet, passer sammen med resten og gjør det samme som i klasserommet. */
import { describe, expect, it } from 'vitest';
import { ANCHORS, MODELL_INFO } from '../src/lab/anchors.ts';
import { proppMaal } from '../src/lab/catalog-fag.ts';
import { CATALOG, finnUtstyr, modellAv, profilAv, rRand, variant } from '../src/lab/catalog.ts';
import { tetthet } from '../src/lab/gasflow.ts';
import { badRundt } from '../src/lab/nedsenk.ts';
import { mulige } from '../src/lab/placement.ts';
import { finnUtstyrITekst } from '../src/ui/finn.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { harTegning } from '../src/ui/tegninger.ts';
import { lagLab } from './lab-hjelp.ts';
import { benk, kort, START } from './ui-fraser-hjelp.ts';

const NYE = ['leirtrekant', 'propp', 'reagensrorklype', 'kolbeklemme', 'laboratorieloft', 'blyant', 'linjal'];

describe('utstyret i katalogen', () => {
  it('har bestemt form, mål, beskrivelse, modell og tegning', () => {
    for (const id of NYE) {
      const d = CATALOG.find((x) => x.id === id)!; expect(d, id).toBeTruthy(); expect(d.bestemt, id).toBeTruthy(); expect(d.beskrivelse.length, id).toBeGreaterThan(60); expect(harTegning(d.id), id).toBe(true);
      expect(MODELL_INFO[d.modell!]?.fil, id).toBe('utstyr-fag'); expect(ANCHORS[d.modell!], id).toBeTruthy();
    }
    for (const [type, storrelse, modell] of [['pipette', '5', 'pipette_liten'], ['pipette', '1', 'pipette_liten'], ['pipette', '25', 'pipette'], ['pinsett', 'lang', 'pinsett_lang'], ['pinsett', 'kort', 'pinsett']]) expect(modellAv({ type, storrelse }), `${type} ${storrelse}`).toBe(modell);
  });
  it.each([['leirtrekant', 'leirtrekant'], ['trekant', 'leirtrekant'], ['hel propp', 'propp'], ['propp uten hull', 'propp'], ['kork', 'propp'], ['propp', 'gummipropp'], ['propp med glassrør', 'gummipropp'], ['reagensrørklype', 'reagensrorklype'], ['treklype', 'reagensrorklype'], ['kolbeklemme', 'kolbeklemme'],
    ['laboratorieløft', 'laboratorieloft'], ['jekk', 'laboratorieloft'], ['linjal', 'linjal'], ['30 cm linjal', 'linjal'], ['blyant', 'blyant'], ['fullpipette 5 mL', 'pipette', '5'], ['1 mL pipette', 'pipette', '1'], ['milligramsvekt', 'vekt', '0.001'], ['lang pinsett', 'pinsett', 'lang'], ['karbonelektrode på bøyd ledning', 'elektrode', 'krok'], ['dråpepipette', 'drapeteller']])('finnes i skrivefeltet som «%s»', (tekst, id, storrelse?: string) => {
    const t = finnUtstyrITekst(tekst)!; expect(t, tekst).toBeTruthy(); expect(t.def.id).toBe(id); if (storrelse) expect(t.storrelse).toBe(storrelse); expect(t.antall).toBe(1);
  });
  it.each([['hel propp i kolben', 'fram propp + propp1 i kolbe1'], ['sett propp i kolben', 'fram gummipropp + gummipropp1 i kolbe1'], ['linjal og blyant', 'fram linjal + fram blyant'], ['varm opp digelen', 'fram trefot + fram leirtrekant + leirtrekant1 i trefot1 + digel1 i leirtrekant1 + fram bunsenbrenner + brenner1 i trefot1 + tenn brenner1 + brenner1.luft=1']])('forstår «%s»', (tekst, svar) => {
    const b = benk([...START, { a: 'ta-fram', type: 'digel', id: 'digel1', at: [0.4, 0.1], innhold: [{ sub: 'NaCl', g: 1 }] }]), c = tolkKommando(tekst, b.k()); expect(kort(c)).toBe(svar);
    for (const a of 'handlinger' in c ? c.handlinger : []) expect(b.w.do(a, { straks: true }).avbrutt, JSON.stringify(a)).toBeUndefined();
  });
  it('har egne navn på utgavene', () => { expect(variant('karbonkrok')).toMatchObject({ type: 'elektrode', storrelse: 'krok' }); expect(variant('kolbepropp')).toMatchObject({ type: 'propp', storrelse: 'kolbe' }); expect(finnUtstyr('heisebord')?.id).toBe('laboratorieloft'); });
});

describe('leirtrekanten', () => {
  const rigg = (trekant: boolean) => {
    const l = lagLab(); l.ta('trefot', 't', 0, 0); if (trekant) { l.ta('leirtrekant', 'tr', 0.3, 0.2); l.gjor({ a: 'plasser', id: 'tr', i: 't' }); }
    l.ta('digel', 'd', 0.3, 0, [{ sub: 'NaCl', g: 1 }]); l.gjor({ a: 'plasser', id: 'd', i: 't' }); l.ta('bunsenbrenner', 'b', -0.3, 0); l.gjor({ a: 'plasser', id: 'b', i: 't' });
    l.gjor({ a: 'sett', id: 'b', felt: 'luft', verdi: 1 }); l.gjor({ a: 'sett', id: 'b', felt: 'gass', verdi: 1 }); l.gjor({ a: 'tenn', id: 'b' }); return l;
  };
  it('bærer digelen midt i ringen, med bunnen under rørene', () => {
    const l = rigg(true), d = l.w.worldPose('d').pos, t = l.w.worldPose('t').pos; expect(l.w.krev('d').parent).toEqual({ id: 'tr', slot: 'digel' }); expect(l.w.krev('tr').parent?.id).toBe('t');
    expect(Math.hypot(d[0] - t[0], d[2] - t[2])).toBeLessThan(1e-3); expect(d[1]).toBeGreaterThan(ANCHORS.trefot.topp[1] - 0.012); expect(d[1]).toBeLessThan(ANCHORS.trefot.topp[1] + 0.02);
  });
  it('lar digelen bli rødglødende, og det blir den ikke på trådnettet', () => {
    const a = rigg(true), b = rigg(false); a.gjor({ a: 'vent', s: 900 }); b.gjor({ a: 'vent', s: 900 });
    expect(a.T('d')).toBeGreaterThan(600); expect(a.T('d')).toBeLessThan(900); expect(b.T('d')).toBeLessThan(480); expect(b.meldinger().join()).toMatch(/leirtrekant/); expect(a.meldinger().join()).not.toMatch(/leirtrekant/);
  });
  it('tar bare digler', () => { const l = lagLab(); l.ta('trefot', 't', 0, 0); l.ta('leirtrekant', 'tr', 0.3, 0.2); l.gjor({ a: 'plasser', id: 'tr', i: 't' }); l.ta('begerglass', 'b', -0.3, 0); expect(l.nekt({ a: 'plasser', id: 'b', i: 'tr' })).toMatch(/\p{L}{4}/u); });
});

describe('proppen uten hull', () => {
  it.each([['reagensror', undefined], ['malekolbe', '100'], ['malekolbe', '250'], ['erlenmeyerkolbe', '100'], ['erlenmeyerkolbe', '250'], ['rundkolbe', undefined], ['reagensflaske', undefined]])('får størrelsen som passer til %s %s', (type, storrelse) => {
    const l = lagLab(); l.ta('propp', 'p', 0.2, 0.1); l.ta(type, 'x', 0, 0, [{ sub: 'H2O', mL: 10 }], storrelse ? { storrelse } : {}); if (type === 'reagensflaske') l.gjor({ a: 'sett', id: 'x', felt: 'kork', verdi: false });
    l.gjor({ a: 'plasser', id: 'p', i: 'x' }); const m = proppMaal(l.w.krev('p').storrelse), hals = 2 * rRand(profilAv(l.w.krev('x'))!); expect(Math.abs(m.d - hals), `${m.d} i ${hals}`).toBeLessThan(0.0035); expect(tetthet(l.w, l.w.krev('x'))).toMatchObject({ type: 'tett', apning: 0 });
  });
  it('holder væska inne når kolben ristes, og stanser helling', () => { const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', 0, 0, [{ sub: 'H2O', mL: 50 }]); l.ta('propp', 'p', 0.2, 0.1); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.ta('begerglass', 'b', 0.3, 0); expect(l.nekt({ a: 'hell', fra: 'e', til: 'b' })).toMatch(/propp/i); l.gjor({ a: 'rist', id: 'e' }); expect(l.mix('e').volume).toBeCloseTo(50, 0); });
  it('tar ikke slange, og sier hvilken propp som gjør det', () => { const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', 0, 0, [{ sub: 'H2O', mL: 50 }]); l.ta('propp', 'p', 0.2, 0.1); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.ta('begerglass', 'b', 0.3, 0); expect(l.nekt({ a: 'koble', fra: 'e', til: 'b', med: 'slange' })).toMatch(/glassrør/); });
  it('spretter ut når det utvikles gass', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', 0, 0, [{ sub: 'HCl', M: 2, mL: 50 }]); l.ta('propp', 'p', 0.2, 0.1); l.gjor({ a: 'tilsett', til: 'e', hva: { sub: 'CaCO3', g: 3, form: 'biter' } }); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); expect(l.w.krev('p').parent?.id).toBe('e');
    l.gjor({ a: 'vent', s: 60 }); expect(l.w.krev('p').parent).toBeUndefined(); expect(l.meldinger().join()).toMatch(/propp/i);
  });
});

describe('fullpipetta på 5 mL og dråpepipetta', () => {
  it('foreslår 5 mL, og måler akkurat det', () => {
    const l = lagLab(); l.ta('begerglass', 'a', 0, 0, [{ sub: 'NaCl', M: 0.1, mL: 100 }]); l.ta('begerglass', 'b', 0.2, 0); l.ta('pipette', 'p', 0, 0.2, undefined, { storrelse: '5' });
    expect(mulige(l.w, 'a', 'b').map((m) => m.navn).join('|')).toMatch(/5(,0+)? mL/); l.gjor({ a: 'pipetter', fra: 'a', til: 'b', mL: 5 }); expect(l.mix('b').volume).toBeCloseTo(5, 1);
  });
  it('fyller kyvetta med dråpepipette, uten falsk nøyaktighet', () => {
    const l = lagLab(); l.ta('begerglass', 'a', 0, 0, [{ sub: 'CuSO4', M: 0.1, mL: 50 }]); l.ta('kyvette', 'k', 0.2, 0); l.ta('drapeteller', 'd', 0, 0.2);
    const x = l.spill({ a: 'pipetter', fra: 'a', til: 'k', mL: 3 }); expect((x.data as { draper?: unknown }).draper).toBeTruthy(); expect(l.w.journal.linjer.at(-1)!.tekst).toMatch(/omtrent 3 mL/); expect(l.mix('k').volume).toBeCloseTo(3, 0); expect(l.w.krev('d').parent).toBeUndefined();
  });
  it('bruker dråpepipette til begerglass når det står i handlingen', () => { const l = lagLab(); l.ta('begerglass', 'a', 0, 0, [{ sub: 'H2O', mL: 50 }]); l.ta('begerglass', 'b', 0.2, 0); l.ta('drapeteller', 'd', 0, 0.2); l.spill({ a: 'pipetter', fra: 'a', til: 'b', mL: 2, med: 'dråpepipette' }); expect(l.w.journal.linjer.at(-1)!.tekst).toMatch(/omtrent 2 mL/); });
});

describe('vekta med tre desimaler', () => {
  const vei = (g: number, storrelse?: string) => { const l = lagLab(); l.ta('vekt', 'v', 0, 0, undefined, storrelse ? { storrelse } : {}); l.ta('urglass', 'u', 0.3, 0); l.gjor({ a: 'plasser', id: 'u', i: 'v' }); l.gjor({ a: 'vent', s: 5 }); l.gjor({ a: 'nullstill', id: 'v' }); l.gjor({ a: 'tilsett', til: 'u', hva: { sub: 'NaCl', g } }); l.gjor({ a: 'vent', s: 5 }); return l.w.reading('v')!; };
  it('viser milligram, og den vanlige viser centigram', () => { const a = vei(1.2345, '0.001'), b = vei(1.2345); expect(a.tekst).toMatch(/^1,23[345]/); expect(b.tekst).toMatch(/^1,23(?!\d)/); });
  it('gir overlast over 320 g', () => { const l = lagLab(); l.ta('vekt', 'v', 0, 0, undefined, { storrelse: '0.001' }); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'H2O', mL: 400 }], { storrelse: '600' }); l.gjor({ a: 'plasser', id: 'b', i: 'v' }); l.gjor({ a: 'vent', s: 5 }); expect(l.w.reading('v')!.tekst).not.toMatch(/\d{3},/); });
});

describe('reagensrørklypa', () => {
  const rigg = (klype: boolean) => { const l = lagLab(); l.ta('reagensrorstativ', 'st', 0, 0); l.ta('reagensror', 'r', 0.1, 0.1, [{ sub: 'H2O', mL: 5 }]); l.gjor({ a: 'plasser', id: 'r', i: 'st' }); l.ta('bunsenbrenner', 'b', 0.3, 0); l.gjor({ a: 'tenn', id: 'b' }); if (klype) l.ta('reagensrorklype', 'k', -0.2, 0.2); return l; };
  it('griper om røret under oppvarmingen og legges tilbake etterpå', () => {
    const l = rigg(true), fra = [...l.w.krev('k').pos], x = l.w.do({ a: 'test', verktoy: 'r', i: 'b', hvor: 'flamme', s: 8 }); let paa = false; while (!x.ferdig) { l.w.step(0.1); paa ||= l.w.krev('k').parent?.id === 'r'; }
    expect(x.avbrutt).toBeUndefined(); expect(paa).toBe(true); expect(l.w.krev('k').parent).toBeUndefined(); expect(l.w.krev('k').pos[0]).toBeCloseTo(fra[0], 3); expect(l.T('r')).toBeGreaterThan(25); expect(l.meldinger().join()).not.toMatch(/klype/);
  });
  it('blir savnet når den mangler', () => { const l = rigg(false); l.spill({ a: 'test', verktoy: 'r', i: 'b', hvor: 'flamme', s: 8 }); expect(l.meldinger().join()).toMatch(/klype/); });
  it('kan settes på røret og sitte der', () => { const l = rigg(true); l.gjor({ a: 'plasser', id: 'k', i: 'r' }); expect(l.w.krev('k').parent).toEqual({ id: 'r', slot: 'klype' }); const y = l.w.worldPose('k').pos[1] - l.w.worldPose('r').pos[1]; expect(y).toBeGreaterThan(0.08); expect(y).toBeLessThan(0.16); });
});

describe('karbonelektroden på bøyd ledning', () => {
  const rigg = () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 350 }], { storrelse: '600' }); for (const id of ['e1', 'e2']) { l.ta('karbonkrok', id, 0.3, 0.1); l.gjor({ a: 'plasser', id, i: 'b' }); } return l; };
  it('står på bunnen og peker opp, og to står hver for seg', () => {
    const l = rigg(); for (const e of ['e1', 'e2']) { const bunn = l.w.verdenspunkt(e, [0, 0, 0]), topp = l.w.verdenspunkt(e, [0, 0.05, 0]); expect(Math.abs(topp[1] - bunn[1]), e).toBeGreaterThan(0.045); expect(l.w.krev(e).state).toMatchObject({ sub: 'C', krok: true }); }
    const a = l.w.worldPose('e1').pos, b = l.w.worldPose('e2').pos; expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeGreaterThan(0.03);
  });
  it('spalter vann og samler gass i et reagensrør som står over staven', () => {
    const l = rigg(); l.ta('batteri', 'bat', 0.4, 0, undefined, { storrelse: '9 V' }); l.gjor({ a: 'koble', fra: 'bat', til: 'e1', med: 'ledning', polFra: '+' }); l.gjor({ a: 'koble', fra: 'bat', til: 'e2', med: 'ledning', polFra: '-' });
    l.ta('reagensror', 'r', -0.3, 0.1); l.gjor({ a: 'plasser', id: 'r', i: 'e2' }); l.gjor({ a: 'vent', s: 60 }); const ror = l.w.worldPose('r').pos, stav = l.w.worldPose('e2').pos; expect(Math.hypot(ror[0] - stav[0], ror[2] - stav[2])).toBeLessThan(0.012);
    const mL = parseFloat(l.w.reading('r')!.tekst.replace(',', '.')); expect(mL).toBeGreaterThan(0.2); expect(mL).toBeLessThan(25);
  });
  it('holdes ikke av en klemme', () => { const l = lagLab(); l.ta('stativ', 's', -0.15, 0); l.ta('klemme', 'k'); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('karbonkrok', 'e', 0.3, 0.1); expect(l.nekt({ a: 'plasser', id: 'e', i: 'k' })).toMatch(/begerglass/); });
});

describe('kolbeklemma og laboratorieløftet', () => {
  const rigg = () => {
    const l = lagLab(); l.ta('stativ', 's', -0.15, -0.02); l.ta('kolbeklemme', 'k'); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('rundkolbe', 'kol', 0.3, 0.2, [{ sub: 'H2O', mL: 50 }]); l.gjor({ a: 'plasser', id: 'kol', i: 'k' });
    l.ta('laboratorieloft', 'j', 0.3, 0.1); l.gjor({ a: 'plasser', id: 'j', i: 'k', slot: 'under' }); l.ta('varmeplate', 'v', 0.6, 0); l.gjor({ a: 'plasser', id: 'v', i: 'j' }); l.ta('begerglass', 'bad', -0.6, 0, [{ sub: 'H2O', mL: 350 }], { storrelse: '600' }); l.gjor({ a: 'plasser', id: 'bad', i: 'v' }); return l;
  };
  it('henger kolben ned i badet på varmeplata', () => {
    const l = rigg(), b = badRundt(l.w, l.w.krev('kol')); expect(b).toBeTruthy(); expect(b!.dyp).toBeGreaterThan(0.02); const k = l.w.worldPose('kol').pos, g = l.w.worldPose('bad').pos; expect(Math.hypot(k[0] - g[0], k[2] - g[2])).toBeLessThan(0.006); expect(k[1]).toBeGreaterThan(g[1]);
    expect(Math.abs(l.w.worldPose('v').pos[0] - l.w.worldPose('s').pos[0])).toBeGreaterThan(0.12); // plata står ved siden av stativfoten
  });
  it('tar badet vekk når løftet senkes, og stopper mot kolben når det heves', () => {
    const l = rigg(); l.gjor({ a: 'sett', id: 'k', felt: 'hoyde', verdi: 0.4 }); l.gjor({ a: 'sett', id: 'j', felt: 'hoyde', verdi: 0.25 }); const h = l.w.krev('j').state.hoyde as number; expect(h).toBeLessThan(0.25); expect(h).toBeGreaterThan(0.1); expect(badRundt(l.w, l.w.krev('kol'))).toBeTruthy();
    l.gjor({ a: 'sett', id: 'j', felt: 'hoyde', verdi: 0.06 }); expect(badRundt(l.w, l.w.krev('kol'))).toBeFalsy(); expect(l.w.worldPose('v').pos[1]).toBeCloseTo(0.06, 2);
  });
});

describe('lang pinsett', () => {
  const rigg = () => { const l = lagLab(); l.ta('reagensrorstativ', 'st', 0, 0); l.ta('reagensror', 'r', 0.1, 0.1, [{ sub: 'H2O', mL: 8 }]); l.gjor({ a: 'plasser', id: 'r', i: 'st' }); l.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'Zn', g: 1, form: 'biter' } }); l.ta('pinsett', 'kort', -0.3, 0.2); l.ta('pinsett', 'lang', -0.3, 0.25, undefined, { storrelse: 'lang' }); l.ta('urglass', 'u', 0.3, 0.1); return l; };
  const g = (l: ReturnType<typeof rigg>, id: string) => l.mix(id).state.solids.reduce((s, x) => s + x.mol * 65.38, 0);
  it('når ned til bitene i et reagensrør, og det gjør ikke den korte', () => {
    const l = rigg(); expect(l.nekt({ a: 'test', verktoy: 'kort', i: 'r' })).toMatch(/lang/); expect(g(l, 'r')).toBeCloseTo(1, 1); l.spill({ a: 'test', verktoy: 'lang', i: 'r' }); expect(g(l, 'lang')).toBeCloseTo(1, 1); expect(g(l, 'r')).toBeLessThan(0.01);
    l.spill({ a: 'hell', fra: 'lang', til: 'u' }); expect(g(l, 'u')).toBeCloseTo(1, 1); expect(l.mix('lang').isEmpty).toBe(true);
  });
  it('tar ikke pulver', () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'CaCO3', g: 2, form: 'pulver' }]); l.ta('pinsett', 'p', 0.2, 0.1); expect(l.nekt({ a: 'test', verktoy: 'p', i: 'b' })).toMatch(/spatel|skje|pulver/i); });
});

describe('blyant og linjal til kromatografi', () => {
  it('tegner startlinja, merker fronten og måler Rf', () => {
    const l = lagLab(); l.ta('kromatografipapir', 'p', 0, 0); l.ta('blyant', 'b', 0.2, 0.1); l.ta('linjal', 'li', -0.3, 0.2); l.spill({ a: 'test', verktoy: 'b', i: 'p' }); expect(l.w.krev('p').state.linje).toBe(true); expect(l.nekt({ a: 'test', verktoy: 'b', i: 'p' })).toMatch(/allerede/);
    l.ta('begerglass', 'f', 0.3, -0.1, [{ sub: 'tartrazin', M: 0.01, mL: 5 }]); l.gjor({ a: 'pipetter', fra: 'f', til: 'p', mL: 0.002 }); l.ta('begerglass', 'k', 0, -0.2, [{ sub: 'H2O', mL: 30 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'p', i: 'k' }); l.gjor({ a: 'vent', s: 400 }); l.gjor({ a: 'løsne', id: 'p' });
    l.spill({ a: 'test', verktoy: 'b', i: 'p' }); const s = l.w.krev('p').state as { front: number; frontmerke: number; flekker: { y: number }[] }; expect(s.frontmerke).toBeCloseTo(s.front, 1);
    const x = l.spill({ a: 'test', verktoy: 'li', i: 'p' }), rf = +/Rf = [\d,]+\/[\d,]+ = (\d,\d+)/.exec(x.resultat!)![1].replace(',', '.'); expect(rf).toBeCloseTo((s.flekker[0].y - 1.5) / (s.frontmerke - 1.5), 1); expect(x.resultat).toMatch(/cm/); expect(l.w.journal.malinger.some((m) => m.obj === 'p' && m.enhet === 'cm')).toBe(true);
  });
});
