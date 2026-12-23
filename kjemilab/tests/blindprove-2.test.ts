/** Regresjonstester for funnene i blindprøve 2: hverdagskjemi, naturfagsforsøk og kjemi 1 og 2. Hver gruppe feilet før rettelsen, og søsken av samme grunn er med. */
import { describe, expect, it } from 'vitest';
import { kar, Kar } from './virkelig-hjelp.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';
import type { Action } from '../src/lab/types.ts';

const tekster = (k: Kar) => k.ev.map((e) => e.tekst).join(' ');
const alt = (k: Kar) => k.ev.map((e) => `${e.navn ?? ''} ${e.tekst} ${e.forklaring ?? ''}`).join(' ');
const harId = (k: Kar, id: string) => k.ev.some((e) => e.id === id);

describe('sukker og stivelse', () => {
  it('Trommers prøve gir rødt kobber(I)oksid med glukose', () => {
    const k = kar('1 g blåstein', '5 g glukose', '2 g natriumhydroksid', '1 dl vann').bad(100, 300);
    expect(k.g('Cu2O')).toBeGreaterThan(0.05);
    expect(k.g('CuO')).toBeLessThan(0.5 * k.g('Cu2O'));
    expect(harId(k, 'trommer-glukose')).toBe(true);
  });
  it('uten sukker blir det bare svart kobber(II)oksid', () => {
    const k = kar('1 g blåstein', '2 g natriumhydroksid', '1 dl vann').bad(100, 300);
    expect(k.g('CuO')).toBeGreaterThan(0.1); expect(k.g('Cu2O')).toBeLessThan(1e-3);
    expect(harId(k, 'trommer-glukose')).toBe(false);
  });
  it('cola alene gir ingen påstand om positiv Fehlings prøve', () => {
    const k = kar('1 boks cola').ga(300);
    expect(harId(k, 'inversjon-sukrose')).toBe(false);
  });
  it('kokt sukkerlake med syre gir nok invertsukker til at prøven slår ut', () => {
    const k = kar('50 mL vann', '20 g sukker', '5 mL 1 M saltsyre').bad(100, 1200);
    expect(k.c('aq:glukose')).toBeGreaterThan(5e-3); expect(harId(k, 'inversjon-sukrose')).toBe(true);
  });
  it('potetmel i kaldt vann løser seg ikke', () => {
    const k = kar('1 dl vann', '1 ss potetmel').ga(300);
    expect(k.c('aq:stivelse')).toBeLessThan(1e-4);
    expect(harId(k, 'opplosning:stivelse')).toBe(false);
    expect(k.g('stivelse')).toBeGreaterThan(9);
  });
  it('en ferdig 1 % stivelsesløsning er klar, uten uløst bunnfall', () => {
    const k = kar('50 mL 1 % stivelse').ga(10);
    expect(k.g('stivelse')).toBeLessThan(1e-6); expect(k.c('aq:stivelse')).toBeGreaterThan(0.05);
  });
  it('varmt vann forklistrer stivelsen og gir klister', () => {
    const k = kar('1 dl vann', '1 ss potetmel').bad(80, 180);
    expect(k.g('stivelse')).toBeLessThan(1); expect(harId(k, 'forklistring')).toBe(true);
    expect(tekster(k)).toContain('klister');
  });
  it('spytt bryter ned stivelsen, så jod ikke slår ut', () => {
    const k = kar('1 dl vann', '1 ts potetmel').bad(37, 60).til('1 ts spytt').bad(37, 900);
    expect(k.c('aq:stivelse')).toBeLessThan(2e-3);
    const u = kar('1 dl vann', '1 ts potetmel').bad(37, 60).bad(37, 900);
    expect(u.c('aq:stivelse')).toBeGreaterThan(5 * Math.max(k.c('aq:stivelse'), 1e-9));
  });
  it('jod uten jodid farger stivelse blåsvart, og fargen går og kommer med varmen', () => {
    const k = kar('50 mL 1 % stivelse', '2 mL 0,01 M jod').ga(20);
    const blatt = (q: Kar) => { const f = q.farge(3); return (f.hue ?? -1) > 230 && (f.hue ?? 999) < 290 && f.lyshet < 0.35; };
    expect(blatt(k)).toBe(true);
    k.bad(90, 120); expect(blatt(k)).toBe(false);
    k.bad(20, 300); expect(blatt(k)).toBe(true);
  });
});

describe('kalk, oksider og salter', () => {
  it('et eggeskall i eddik tar timer', () => {
    const k = kar('et eggeskall', '1 dl eddik').ga(3600, {}, 1);
    expect(k.g('CaCO3')).toBeGreaterThan(0.5);
  });
  it('sinkoksid løses til en klar løsning i eddik', () => {
    const k = kar('1 dl eddik', '1 ts sinkoksid').ga(600, {}, 1);
    expect(k.g('ZnO')).toBeLessThan(1e-3); expect(k.turb()).toBeLessThan(0.1);
  });
  it('en gullring ligger urørt i sitronsaft', () => {
    const k = kar('50 mL sitronsaft', 'en gullring').ga(300, {}, 1);
    expect(k.g('Au')).toBeGreaterThan(2.5); expect(k.ev.filter((e) => e.kind === 'reaksjon')).toEqual([]);
  });
  it('blysulfid blir hvitt blysulfat med hydrogenperoksid', () => {
    const k = kar('0,1 g blysulfid', '10 mL 3 % hydrogenperoksid').ga(1800, {}, 1);
    expect(k.g('PbSO4')).toBeGreaterThan(0.1); expect(k.g('PbS')).toBeLessThan(0.02);
  });
  it('kobber(I)oksid disproporsjonerer i svovelsyre, uten påstand om mer kobber', () => {
    const k = kar('0,5 g kobber(I)oksid', '20 mL 1 M svovelsyre').ga(600, {}, 1);
    expect(k.g('Cu')).toBeGreaterThan(0.2); // 0,5 g Cu₂O gir 0,22 g kobber og like mange mol Cu²⁺
    expect(alt(k)).toContain('disproporsjonerer');
    expect(alt(k)).not.toMatch(/belegg|kler seg|dekker seg/);
  });
});

describe('meldinger som lovet for mye', () => {
  it('maursyre og konsentrert svovelsyre gir karbonmonoksid med riktig ligning', () => {
    const k = kar('5 mL metansyre', '5 mL konsentrert svovelsyre').ga(600, {}, 1);
    expect(k.ut.CO).toBeGreaterThan(1e-3);
    expect(k.lign('metansyre-svovelsyre')).toBe('HCOOH(l) → CO(g) + H₂O(l)');
  });
  it('brom i lut melder bare fargeskiftet når fargen var til å se', () => {
    const k = kar('50 mL bromvann', '5 mL 1 M natriumhydroksid').ga(30);
    expect(harId(k, 'brom-base')).toBe(true);
    const spor = kar('50 mL vann', '0,2 mL bromvann', '5 mL 1 M natriumhydroksid').ga(30);
    expect(harId(spor, 'brom-base')).toBe(false);
  });
  it('nitritt og syre gir brun gass over væska, og løsningen blir ikke meldt blå', () => {
    const k = kar('10 mL 0,5 M natriumnitritt', '5 mL 1 M svovelsyre').ga(120);
    expect(tekster(k)).toContain('brun');
    expect(tekster(k)).not.toContain('blekblå');
  });
  it('krystallfiolett i lut blekner uten å bli meldt mørkeblå', () => {
    const k = kar('50 mL 0,00002 M krystallfiolett', '5 mL 0,1 M natriumhydroksid').ga(1200, {}, 1);
    expect(tekster(k)).not.toMatch(/mørkeblå|til blå/);
  });
  it('lukten av organiske syrer og estere meldes', () => {
    for (const [q, ord] of [['5 mL butansyre', /harsk|sur|svett/], ['5 mL etyletanoat', /neglelakk|frukt|løsemiddel/], ['5 mL propanal', /stikkende|skarp|frukt/]] as const) {
      expect(tekster(kar(q, '50 mL vann').ga(20)), q).toMatch(ord);
    }
  });
});

describe('melk og andre grumsete væsker', () => {
  it('melk er hvit, og farget melk blir rosa', () => {
    const k = kar('1 dl lettmelk').ga(5);
    expect(k.m.rt.farge.navn).toBe('hvit');
    k.til('5 dråper rød konditorfarge').ga(6);
    expect(tekster(k)).toContain('fra hvit til rosa');
  });
  it('kulturmelk alene sier ingenting om at kasein løser seg', () => {
    const k = kar('1 dl kulturmelk').ga(60);
    expect(harId(k, 'opplosning:kasein')).toBe(false);
  });
});

describe('brann og gjæring', () => {
  it('bensin brenner med én melding og en gul, sotende flamme', () => {
    const k = kar('20 mL bensin').ga(60, { tent: true });
    const brann = k.ev.filter((e) => e.id.startsWith('brann:') && e.tekst);
    expect(brann.length).toBe(1);
    expect(brann[0].tekst).toMatch(/gul og (sterkt )?sotende flamme/);
  });
  it('hvitvin tar ikke fyr av flammen, men rødsprit brenner', () => {
    const vin = kar('1 glass hvitvin').ga(20, { tent: true });
    expect(harId(vin, 'ikke-fyr')).toBe(true);
    expect(vin.ev.some((e) => e.id.startsWith('brann:'))).toBe(false);
    const sprit = kar('20 mL rødsprit').ga(20, { tent: true });
    expect(harId(sprit, 'brann:etanol')).toBe(true); expect(harId(sprit, 'ikke-fyr')).toBe(false);
  });
  it('gjæringen melder boblene når de kommer, ikke i samme sekund som sukkeret', () => {
    const k = kar('2 dl vann', '1 ts sukker', 'en pose tørrgjær').bad(35, 600, {}, 0.2);
    const e = k.ev.find((q) => q.id.startsWith('gjaering-') && q.tekst.includes('boble'));
    expect(e).toBeDefined(); expect(e!.t).toBeGreaterThan(60);
  });
  it('tonic lyser blått i UV-lys, men ikke i dagslys', () => {
    const uv = kar('2 dl tonic').ga(20, { lys: 1 });
    expect(harId(uv, 'fluorescens:kininH+')).toBe(true);
    const dag = kar('2 dl tonic').ga(20);
    expect(dag.ev.some((e) => e.id.startsWith('fluorescens:'))).toBe(false);
  });
  it('paracetamol av 4-aminofenol og etansyreanhydrid gir hvite krystaller', () => {
    const k = kar('2,2 g 4-aminofenol', '10 mL vann', '3 mL etansyreanhydrid').bad(80, 300, {}, 0.5).bad(5, 300, {}, 0.5);
    expect(k.g('paracetamol')).toBeGreaterThan(2.5); // 2,2 g 4-aminofenol gir høyst 3,0 g
    expect(harId(k, 'paracetamol')).toBe(true);
  });
});

const el = (l: Lab, id: string, type: string, i: string) => { l.ta(type, id); l.gjor({ a: 'plasser', id, i }); };
const led = (l: Lab, a: string, b: string) => { const [f, kf] = a.split('.'), [t, kt] = b.split('.'); l.gjor({ a: 'koble', fra: f, til: t, med: 'ledning', kontaktFra: kf, kontaktTil: kt } as Action); };

describe('laben', () => {
  it('en karbonstav er ikke noe metall, og elektronene kommer fra stoffet i løsningen', () => {
    const l = lagLab();
    l.ta('begerglass', 'z', -0.1, 0, [{ sub: 'ZnSO4', M: 0.5, mL: 150 }], { storrelse: '250' });
    l.ta('begerglass', 'k', 0.1, 0, [{ sub: 'KMnO4', M: 0.05, mL: 100 }, { sub: 'MnSO4_H2O', M: 0.05, mL: 20 }, { sub: 'H2SO4', M: 1, mL: 30 }], { storrelse: '250' });
    el(l, 'ez', 'sinkplate', 'z'); el(l, 'ek', 'karbonstav', 'k');
    l.gjor({ a: 'koble', fra: 'z', til: 'k', med: 'saltbro' });
    l.ta('motstand', 'r', 0.5, 0, undefined, { storrelse: '100' });
    led(l, 'ez.klemme', 'r.a'); led(l, 'ek.klemme', 'r.b');
    l.w.step(2); for (let i = 0; i < 30; i++) l.w.step(2);
    const tekst = l.w.journal.linjer.map((q) => q.tekst).join(' ');
    expect(tekst).toContain('karbonstaven');
    expect(tekst).not.toMatch(/Metallet avgir elektroner|på samme metall|ved metallet/);
  });
  it('kobber og aluminium i saltvann gir spenning, men ingen melding om at metallet løses opp', () => {
    const l = lagLab();
    l.ta('begerglass', 'b', 0, 0, [{ sub: 'NaCl', M: 0.5, mL: 200 }], { storrelse: '250' });
    el(l, 'cu', 'kobberplate', 'b');
    l.ta('elektrode', 'al', undefined, undefined, undefined, { storrelse: 'plate', state: { sub: 'Al' } });
    l.gjor({ a: 'plasser', id: 'al', i: 'b' });
    l.ta('multimeter', 'v', 0.6);
    led(l, 'cu.klemme', 'v.pluss'); led(l, 'al.klemme', 'v.minus');
    for (let i = 0; i < 60; i++) l.w.step(2);
    expect(l.w.reading('v')!.verdi!).toBeGreaterThan(0.3);
    expect(Math.abs(l.w.objects.get('cu')!.state.I as number)).toBeLessThan(1e-5);
    expect(l.w.journal.linjer.map((q) => q.tekst).join(' ')).not.toMatch(/løses opp|avsettes/);
  });
  it('titrering til en pH på måleren logges som nådd pH, ikke som omslag', () => {
    const l = lagLab();
    l.ta('stativ', 's', 0); l.ta('byretteklemme', 'k', 0.3); l.gjor({ a: 'plasser', id: 'k', i: 's' });
    l.ta('byrette', 'by', 0.4, 0, [{ sub: 'NaOH', M: 0.5, mL: 50 }]); l.gjor({ a: 'plasser', id: 'by', i: 'k' });
    l.ta('begerglass', 'e', -0.4, 0, [{ sub: 'H3PO4', M: 0.1, mL: 50 }], { storrelse: '250' });
    l.gjor({ a: 'plasser', id: 'e', i: 'by' });
    l.spill({ a: 'titrer', byrette: 'by', til: { t: 'pH', obj: 'e', op: '>', v: 4.6 } }, 900);
    const linje = l.w.journal.linjer.filter((q) => q.type === 'måling').at(-1)!;
    expect(linje.tekst).toMatch(/^pH 4,60 nådd etter/);
    expect(l.w.journal.linjer.some((q) => /Omslag/.test(q.tekst))).toBe(false);
  });
});
