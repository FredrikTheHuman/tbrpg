/** Termisk spalting, avgivelse og opptak av krystallvann, og katalytisk spalting av hydrogenperoksid. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { stor } from '../../tekst.ts';
import { C, cH, enzym, finnes, saape, forlopt, klem, met, rx, spalt, torr, tot, vaat, varmer } from './felles.ts';

/** T0: temperatur (°C) der stoffet spaltes med tidskonstant ca. 100 s. */
/** Når en krutt- eller klorblanding brenner, går det en glødende front gjennom haugen, og sukkeret som er til overs, forkuller i den. */
const front = (x: RateCtx, sub: string) => { if (!(x.mem.front > 0)) return 0; if (sub === 'sakkarose') x.mem.front -= forlopt(x, 'front'); return 0.5; };
interface Spalting { varmeandel?: number; front?: boolean; id: string; navn: string; sub: string; stoich: Record<Ref, number>; T0: number; Ea: number; obs: string; forkl: string; fare?: string; lukt?: string; ekstra?: (x: RateCtx) => number; lyd?: 'fres' | 'sus' }
const SPALTING: Spalting[] = [
  { id: 'spalting-NaHCO3', navn: 'Natron spaltes', sub: 'NaHCO3', stoich: { 's:NaHCO3': -2, 's:Na2CO3': 1, 'g:H2O': 1, 'g:CO2': 1 }, T0: 150, Ea: 100, obs: 'Pulveret ser likt ut, men det «koker» av gass, og {dugg}. Ledes gassen i kalkvann, blir det melkehvitt.', forkl: 'Natriumhydrogenkarbonat spaltes til natriumkarbonat, vann og karbondioksid. Det er CO₂ som får kaker til å heve seg.' },
  { id: 'spalting-CaCO3', navn: 'Kalkbrenning', sub: 'CaCO3', stoich: { 's:CaCO3': -1, 's:CaO': 1, 'g:CO2': 1 }, T0: 850, Ea: 185, obs: 'Kalken gløder, og den blir lettere. Får den vann på seg etterpå, blir den varm.', forkl: 'Karbonationet spaltes til oksid og karbondioksid. Likevektstrykket av CO₂ når 1 bar først ved ca. 900 °C, så det trengs høy temperatur.',
    ekstra: (x) => klem(1 - x.c('g:CO2') / (Math.exp(-(170 / 8.314e-3) * (1 / x.T - 1 / 1170)) + 1e-12)) },
  { id: 'spalting-MgCO3', navn: 'Magnesiumkarbonat spaltes', sub: 'MgCO3', stoich: { 's:MgCO3': -1, 's:MgO': 1, 'g:CO2': 1 }, T0: 450, Ea: 160, obs: 'Pulveret ser likt ut, men det avgir en gass. Ledes gassen i kalkvann, blir det melkehvitt.', forkl: 'Det lille Mg²⁺-ionet polariserer karbonationet sterkere enn Ca²⁺ gjør, så karbonatet spaltes ved lavere temperatur.' },
  { id: 'spalting-CuCO3', navn: 'Kobber(II)karbonat spaltes', sub: 'CuCO3', stoich: { 's:CuCO3': -1, 's:CuO': 1, 'g:CO2': 1 }, T0: 260, Ea: 130, obs: 'Det grønne pulveret blir svart. Ledes gassen i kalkvann, blir det melkehvitt.', forkl: 'Kobberkarbonat er lite varmestabilt og spaltes til svart kobber(II)oksid og karbondioksid.' },
  { id: 'spalting-malakitt', navn: 'Basisk kobberkarbonat spaltes', sub: 'Cu2(OH)2CO3', stoich: { 's:Cu2(OH)2CO3': -1, 's:CuO': 2, 'g:CO2': 1, 'g:H2O': 1 }, T0: 280, Ea: 140, obs: 'Det grønne pulveret blir svart, og {dugg}. Ledes gassen i kalkvann, blir det melkehvitt.', forkl: 'Malakitt spaltes til svart kobber(II)oksid, vann og karbondioksid. Det er det første trinnet i den eldste metoden for å lage kobber.' },
  { id: 'spalting-ZnCO3', navn: 'Sinkkarbonat spaltes', sub: 'ZnCO3', stoich: { 's:ZnCO3': -1, 's:ZnO': 1, 'g:CO2': 1 }, T0: 300, Ea: 140, obs: 'Pulveret blir gult når det er varmt og hvitt igjen når det kjølner.', forkl: 'Sinkoksid mister litt oksygen fra gitteret i varmen og ser derfor gult ut.' },
  { id: 'spalting-PbCO3', navn: 'Blykarbonat spaltes', sub: 'PbCO3', stoich: { 's:PbCO3': -1, 's:PbO': 1, 'g:CO2': 1 }, T0: 320, Ea: 140, obs: 'Det hvite pulveret blir gult.', forkl: 'Det dannes gult bly(II)oksid.', fare: 'Blyforbindelser er giftige.' },
  { id: 'spalting-FeCO3', navn: 'Jern(II)karbonat spaltes', sub: 'FeCO3', stoich: { 's:FeCO3': -1, 's:FeO': 1, 'g:CO2': 1 }, T0: 400, Ea: 140, obs: 'Pulveret mørkner og det utvikles gass.', forkl: 'Karbonatet spaltes til jern(II)oksid og karbondioksid.' },
  { id: 'spalting-Ag2CO3', navn: 'Sølvkarbonat spaltes', sub: 'Ag2CO3', stoich: { 's:Ag2CO3': -1, 's:Ag2O': 1, 'g:CO2': 1 }, T0: 190, Ea: 120, obs: 'Det gule pulveret blir mørkt.', forkl: 'Først dannes sølvoksid, som ved sterkere oppvarming spaltes videre til sølv og oksygen.' },
  { id: 'spalting-(NH4)2CO3', navn: 'Hjortetakksalt spaltes', sub: '(NH4)2CO3', stoich: { 's:(NH4)2CO3': -1, 'g:NH3': 2, 'g:CO2': 1, 'g:H2O': 1 }, T0: 58, Ea: 90, obs: 'Pulveret forsvinner helt, og det lukter sterkt av ammoniakk.', forkl: 'Alle produktene er gasser. Derfor egner hjortetakksalt seg som hevemiddel i tynne, tørre kaker der ammoniakken slipper ut.', lukt: 'ammoniakk' },
  { id: 'spalting-NH4HCO3', navn: 'Hjortetakksalt (hydrogenkarbonat) spaltes', sub: 'NH4HCO3', stoich: { 's:NH4HCO3': -1, 'g:NH3': 1, 'g:CO2': 1, 'g:H2O': 1 }, T0: 60, Ea: 90, obs: 'Pulveret forsvinner helt, og det lukter sterkt av ammoniakk.', forkl: 'Alle produktene er gasser. Derfor egner hjortetakksalt seg som hevemiddel i tynne, tørre kaker der ammoniakken slipper ut.', lukt: 'ammoniakk' },
  { id: 'spalting-NH4Cl', navn: 'Ammoniumklorid spaltes', sub: 'NH4Cl', stoich: { 's:NH4Cl': -1, 'g:NH3': 1, 'g:HCl': 1 }, T0: 320, Ea: 150, obs: 'Det hvite stoffet minker, og det stiger hvit røyk som legger seg som et hvitt belegg der det er kaldere.', forkl: 'Ammoniumklorid spaltes til ammoniakk og hydrogenklorid. Gassene finner sammen igjen der det er kaldere. Reaksjonen er reversibel.' },
  { id: 'spalting-NH4NO3', navn: 'Ammoniumnitrat spaltes', sub: 'NH4NO3', stoich: { 's:NH4NO3': -1, 'g:N2O': 1, 'g:H2O': 2 }, T0: 230, Ea: 150, obs: 'Saltet smelter og bruser. Holder du en glødende flis i gassen, blusser den opp.', forkl: 'Ammonium er reduksjonsmiddel og nitrat er oksidasjonsmiddel i samme salt. Det dannes lystgass, N₂O.', fare: 'Kan eksplodere ved sterk oppvarming eller forurensning.', lyd: 'fres' },
  { id: 'spalting-KNO3', navn: 'Kaliumnitrat spaltes', sub: 'KNO3', stoich: { 's:KNO3': -2, 's:KNO2': 2, 'g:O2': 1 }, T0: 580, Ea: 220, obs: 'Saltet smelter til en klar væske som bobler svakt. Holder du en glødende flis i gassen, tar den fyr.', forkl: 'Alkalinitrater spaltes bare til nitritt og oksygen.' },
  { id: 'spalting-NaNO3', navn: 'Natriumnitrat spaltes', sub: 'NaNO3', stoich: { 's:NaNO3': -2, 's:NaNO2': 2, 'g:O2': 1 }, T0: 560, Ea: 210, obs: 'Saltet smelter og bobler svakt.', forkl: 'Alkalinitrater spaltes bare til nitritt og oksygen.' },
  { id: 'spalting-Cu(NO3)2', navn: 'Kobbernitrat spaltes', sub: 'Cu(NO3)2', stoich: { 's:Cu(NO3)2': -2, 's:CuO': 2, 'g:NO2': 4, 'g:O2': 1 }, T0: 230, Ea: 130, obs: 'Det blå saltet blir svart, og det velter ut brun gass.', forkl: 'Nitrater av mindre reaktive metaller spaltes helt til oksid, nitrogendioksid og oksygen.', fare: 'NO₂ er svært giftig. Avtrekk.' },
  { id: 'spalting-Pb(NO3)2', navn: 'Blynitrat spaltes', sub: 'Pb(NO3)2', stoich: { 's:Pb(NO3)2': -2, 's:PbO': 2, 'g:NO2': 4, 'g:O2': 1 }, T0: 460, Ea: 150, obs: 'Krystallene knitrer, det utvikles brun gass, og det blir igjen et gult pulver.', forkl: 'Nitrationene spaltes til NO₂ og O₂ og etterlater gult bly(II)oksid.', fare: 'NO₂ og blyforbindelser er giftige. Avtrekk.' },
  { id: 'spalting-AgNO3', navn: 'Sølvnitrat spaltes', sub: 'AgNO3', stoich: { 's:AgNO3': -2, 's:Ag': 2, 'g:NO2': 2, 'g:O2': 1 }, T0: 440, Ea: 150, obs: 'Saltet smelter, avgir brun gass og etterlater sølv.', forkl: 'Sølvoksid er så ustabilt at spaltingen går helt til metall.', fare: 'NO₂ er giftig.' },
  { id: 'spalting-Cu(OH)2-toerr', navn: 'Kobber(II)hydroksid spaltes', sub: 'Cu(OH)2', stoich: { 's:Cu(OH)2': -1, 's:CuO': 1, 'g:H2O': 1 }, T0: 150, Ea: 110, obs: 'Det blå pulveret blir svart, og {dugg}.', forkl: 'Hydroksidet avgir vann og blir til kobber(II)oksid.' },
  { id: 'spalting-Ca(OH)2', navn: 'Lesket kalk spaltes', sub: 'Ca(OH)2', stoich: { 's:Ca(OH)2': -1, 's:CaO': 1, 'g:H2O': 1 }, T0: 480, Ea: 150, obs: 'Pulveret ser likt ut, men {dugg}.', forkl: 'Kalsiumhydroksid avgir vann ved sterk oppvarming og blir til brent kalk.' },
  { id: 'spalting-Mg(OH)2', navn: 'Magnesiumhydroksid spaltes', sub: 'Mg(OH)2', stoich: { 's:Mg(OH)2': -1, 's:MgO': 1, 'g:H2O': 1 }, T0: 340, Ea: 130, obs: 'Pulveret ser likt ut, men {dugg}.', forkl: 'Reaksjonen tar opp varme og gir vanndamp. Derfor brukes magnesiumhydroksid som brannhemmer.' },
  { id: 'spalting-Al(OH)3', navn: 'Aluminiumhydroksid spaltes', sub: 'Al(OH)3', stoich: { 's:Al(OH)3': -2, 's:Al2O3': 1, 'g:H2O': 3 }, T0: 270, Ea: 130, obs: 'Pulveret ser likt ut, men {dugg}.', forkl: 'Hydroksidet avgir vann og blir til aluminiumoksid.' },
  { id: 'spalting-Fe(OH)3', navn: 'Jern(III)hydroksid spaltes', sub: 'Fe(OH)3', stoich: { 's:Fe(OH)3': -2, 's:Fe2O3': 1, 'g:H2O': 3 }, T0: 240, Ea: 110, obs: 'Det rustbrune stoffet blir rødere, og {dugg}.', forkl: 'Hydroksidet avgir vann og blir til rødt jern(III)oksid.' },
  { id: 'spalting-Zn(OH)2', navn: 'Sinkhydroksid spaltes', sub: 'Zn(OH)2', stoich: { 's:Zn(OH)2': -1, 's:ZnO': 1, 'g:H2O': 1 }, T0: 125, Ea: 110, obs: '{Dugg}. Pulveret er gult så lenge det er varmt.', forkl: 'Hydroksidet avgir vann og blir til sinkoksid.' },
  { id: 'spalting-Ag2O', navn: 'Sølvoksid spaltes', sub: 'Ag2O', stoich: { 's:Ag2O': -2, 's:Ag': 4, 'g:O2': 1 }, T0: 300, Ea: 140, obs: 'Det mørkebrune pulveret blir til matt, hvitt sølv. Holder du en glødende flis i gassen, tar den fyr.', forkl: 'Sølv er et edelt metall og binder oksygen svakt.' },
  { id: 'spalting-HgO', navn: 'Kvikksølvoksid spaltes', sub: 'HgO', stoich: { 's:HgO': -2, 's:Hg': 2, 'g:O2': 1 }, T0: 470, Ea: 150, obs: 'Det oransje pulveret mørkner, og det legger seg blanke dråper av kvikksølv der det er kaldere.', forkl: 'Det var ved denne reaksjonen Priestley oppdaget oksygen i 1774.', fare: 'Kvikksølvdamp er svært giftig.' },
  { id: 'spalting-KMnO4', navn: 'Kaliumpermanganat spaltes', sub: 'KMnO4', stoich: { 's:KMnO4': -2, 's:K2MnO4': 1, 's:MnO2': 1, 'g:O2': 1 }, T0: 235, Ea: 150, obs: 'Krystallene knitrer og faller sammen til et svart pulver. Holder du en glødende flis i gassen, tar den fyr.', forkl: 'Permanganat spaltes til manganat, brunstein og oksygen. Resten løses i vann med grønn farge.' },
  { id: 'spalting-KClO3', navn: 'Kaliumklorat spaltes', sub: 'KClO3', stoich: { 's:KClO3': -2, 's:KCl': 2, 'g:O2': 3 }, T0: 490, Ea: 220, obs: 'Saltet smelter og bobler. Holder du en glødende flis i gassen, tar den kraftig fyr.', forkl: 'Klorationet avgir alt oksygenet sitt. Med litt brunstein (MnO₂) som katalysator går det ved mye lavere temperatur.', fare: 'Klorat må ikke blandes med brennbare stoffer.' },
  { id: 'spalting-KClO3-MnO2', navn: 'Kaliumklorat spaltes med katalysator', sub: 'KClO3', stoich: { 's:KClO3': -2, 's:KCl': 2, 'g:O2': 3 }, T0: 270, Ea: 140, obs: 'Det bobler livlig før saltet har smeltet. Holder du en glødende flis i gassen, tar den kraftig fyr.', forkl: 'Brunstein senker aktiveringsenergien uten å bli brukt opp.', ekstra: (x) => met(x.n('s:MnO2') / Math.max(x.n('s:KClO3'), 1e-9), 0.03), fare: 'Klorat må ikke blandes med brennbare stoffer.' },
  { id: 'spalting-FeSO4', navn: 'Jern(II)sulfat spaltes', sub: 'FeSO4', stoich: { 's:FeSO4': -2, 's:Fe2O3': 1, 'g:SO2': 1, 'g:SO3': 1 }, T0: 640, Ea: 200, obs: 'Det blekgrønne saltet blir først hvitt og så rødbrunt, og det utvikles stikkende gass.', forkl: 'Slik ble svovelsyre («vitriololje») framstilt i gamle dager.', fare: 'Svoveloksider er giftige. Avtrekk.' },
  { id: 'spalting-CuSO4', navn: 'Kobbersulfat spaltes', sub: 'CuSO4', stoich: { 's:CuSO4': -1, 's:CuO': 1, 'g:SO3': 1 }, T0: 680, Ea: 210, obs: 'Det hvite pulveret blir svart.', forkl: 'Ved sterk gløding spaltes sulfatet til kobber(II)oksid.', fare: 'SO₃ er etsende.' },
  // Smeltet sukker blir gult ved 170, brunt ved 190 og svart ved 230 °C i løpet av minutter. Reaksjonene til rent karbon og vann er mye mer eksoterme enn målt varme fra karamellisering, så bare litt av varmen regnes med
  { id: 'karamellisering', navn: 'Sukker karamelliseres', sub: 'sakkarose', stoich: { 's:sakkarose': -1, 's:sukkerkulor': 1, 'g:H2O': 2 }, T0: 205, Ea: 130, obs: 'Sukkeret smelter, blir gult og så brunt, og det lukter karamell.', forkl: 'I varmen spaltes sukkeret til glukose og fruktose. De mister vann og setter seg sammen til brune stoffer som smaker og lukter karamell.', lukt: 'karamell', varmeandel: 0.2, front: true, ekstra: (x) => 1 + 4 * met(x.n('s:Na2CO3') + x.n('s:NaHCO3'), 0.02 * x.n('s:sakkarose')) }, // base setter fart på bruningen
  { id: 'forkulling-karamell', navn: 'Karamell forkuller', sub: 'sukkerkulor', stoich: { 's:sukkerkulor': -1, 's:C': 12, 'g:H2O': 9 }, T0: 235, Ea: 130, obs: 'Karamellen eser opp, ryker og blir til svart kull. {Dugg}.', forkl: 'Karbohydrater spaltes i sterk varme til karbon og vann.', lukt: 'brent sukker', varmeandel: 0.2, front: true },
  { id: 'forkulling-glukose', navn: 'Glukose forkuller', sub: 'glukose', stoich: { 's:glukose': -1, 's:C': 6, 'g:H2O': 6 }, T0: 220, Ea: 130, obs: 'Stoffet smelter, blir brunt og til slutt svart.', forkl: 'Karbohydrater spaltes i varmen til karbon og vann.', lukt: 'karamell', varmeandel: 0.2 },
  { id: 'forkulling-stivelse', navn: 'Stivelse forkuller', sub: 'stivelse', stoich: { 's:stivelse': -1, 's:C': 6, 'g:H2O': 5 }, T0: 300, Ea: 150, obs: 'Pulveret blir brunt og så svart, og det lukter brent brød.', forkl: 'Karbohydrater spaltes i varmen til karbon og vann.', lukt: 'brent brød', varmeandel: 0.2 },
];
const spaltinger: KineticReaction[] = SPALTING.map((s) => {
  const nu = -s.stoich['s:' + s.sub], fast = Object.keys(s.stoich).find((r) => r.startsWith('s:') && s.stoich[r] > 0);
  return rx({
    id: s.id, navn: s.navn, type: ['spalting', ...(Object.keys(s.stoich).some((r) => r.startsWith('g:') && r !== 'g:H2O') ? ['gassutvikling' as const] : [])], stoich: s.stoich,
    rate: (x) => { if (x.T < 310 && !(x.mem.front > 0)) return 0; const k = Math.max(spalt(x, s.T0, s.Ea), s.front ? front(x, s.sub) : 0); return k < 1e-7 ? 0 : (k * x.n('s:' + s.sub) / nu) * torr(x) * (s.ekstra ? s.ekstra(x) : 1); },
    // Det nye stoffet må utgjøre en del av haugen før noen ser at den skifter farge. Kull i karamell gjør den svart først når det er noen prosent av det.
    iakttas: s.id === 'spalting-NaHCO3' ? (x) => (x.n('s:sakkarose') + x.n('s:sukkerkulor') > x.n('s:NaHCO3') ? null : undefined) : s.id === 'karamellisering' ? (x) => (x.n('s:sukkerkulor') < 0.01 * x.n('s:sakkarose') ? null : x.n('s:Na2CO3') + x.n('s:NaHCO3') > 0.01 * x.n('s:sakkarose') ? 'Sukkeret smelter og bruser opp til et gyllenbrunt skum fullt av bobler. Det lukter karamell.' : undefined) : fast ? (x) => (x.n(fast) / s.stoich[fast] > (fast === 's:C' ? 0.05 : 0.01) * (x.n('s:' + s.sub) / nu) ? undefined : null) : undefined,
    observasjon: s.obs, forklaring: s.forkl, fare: s.fare, varmeandel: s.varmeandel, effekter: { form: 'pulver', ...(s.lukt ? { lukt: s.lukt } : {}), ...(s.lyd ? { lyd: s.lyd } : {}) },
  });
});

const spesielle: KineticReaction[] = [
  rx({
    id: 'Cu(OH)2-koking', navn: 'Kobber(II)hydroksid svartner i varm væske', type: ['spalting'], stoich: { 's:Cu(OH)2': -1, 's:CuO': 1, H2O: 1 },
    rate: (x) => (vaat(x) && x.T > 305 ? x.n('s:Cu(OH)2') * spalt(x, 80, 105, 0.02) * (x.pH > 11 ? 2 : 1) : 0),
    observasjon: 'Det lyseblå bunnfallet blir svart.', forklaring: 'Kobber(II)hydroksid avgir vann selv under vann når det varmes, og blir til svart kobber(II)oksid.', effekter: { form: 'bunnfall' },
    // Er det mer rødt kobber(I)oksid enn svart oksid i glasset, er ikke bunnfallet svart, og da sies det ikke fra.
    iakttas: (x) => (x.n('s:CuO') > x.n('s:Cu2O') ? undefined : null),
  }),
  rx({
    id: 'vulkan', navn: 'Ammoniumdikromatvulkanen', type: ['spalting', 'redoks', 'gassutvikling'], stoich: { 's:(NH4)2Cr2O7': -1, 's:Cr2O3': 1, 'g:N2': 1, 'g:H2O': 4 },
    rate: (x) => { const k = 'glod:vulkan', n = x.n('s:(NH4)2Cr2O7'); if (n < 1e-7 || torr(x) < 0.5) { x.mem[k] = 0; return 0; } if (x.tent || x.T > 453) x.mem[k] = 1; return x.mem[k] ? Math.max(0.06 * n, 2e-4) : 0; },
    observasjon: 'Den oransje haugen gløder og spruter gnister som en vulkan. Det bygger seg opp en stor haug med luftig, grønn «aske».', forklaring: 'Ammoniumionet oksideres til nitrogengass av dikromationet i samme salt. Reaksjonen er eksoterm og holder seg selv i gang. Den grønne asken er krom(III)oksid.',
    effekter: { gnister: true, flamme: { farge: '#ff8a2a', type: 'fast' }, form: 'pulver', lyd: 'fres' }, varmeandel: 0.4, fare: 'Krom(VI) er kreftframkallende. Forsøket er ikke lenger tillatt for elever.',
  }),
  rx({
    id: 'CaO-vann', navn: 'Lesking av brent kalk', type: ['syre-base', 'syntese'], stoich: { 's:CaO': -1, H2O: -1, 's:Ca(OH)2': 1 },
    rate: (x) => (x.V > 1e-5 ? Math.min(0.03 * x.n('s:CaO') * x.arr(35), 2e-5 * x.area('CaO') * x.arr(35)) : 0),
    observasjon: 'Kalken sveller, sprekker opp og freser, og det blir varmt.', forklaring: 'Brent kalk reagerer med vann til lesket kalk, Ca(OH)₂. Reaksjonen avgir 64 kJ per mol.', effekter: { lyd: 'fres', form: 'pulver' }, fare: 'Etsende. Kan sprute.',
  }),
];

// ------------------------------------------------------------------ ammoniumsalt + fast base
/** [ammoniumsalt, base, NH₃ per reaksjonsomgang, antall salt, antall base, faste produkter, vann] */
const AMMONIUM: [string, string, number, number, number, Record<Ref, number>, number][] = [
  ['NH4Cl', 'Ca(OH)2', 2, 2, 1, { 's:CaCl2': 1 }, 2], ['NH4Cl', 'CaO', 2, 2, 1, { 's:CaCl2': 1 }, 1], ['NH4Cl', 'NaOH', 1, 1, 1, { 's:NaCl': 1 }, 1], ['NH4Cl', 'KOH', 1, 1, 1, { 's:KCl': 1 }, 1],
  ['(NH4)2SO4', 'Ca(OH)2', 2, 1, 1, { 's:CaSO4': 1 }, 2], ['(NH4)2SO4', 'CaO', 2, 1, 1, { 's:CaSO4': 1 }, 1], ['(NH4)2SO4', 'NaOH', 2, 1, 2, { 's:Na2SO4': 1 }, 2], ['(NH4)2SO4', 'KOH', 2, 1, 2, { 's:K2SO4': 1 }, 2],
  ['NH4NO3', 'NaOH', 1, 1, 1, { 's:NaNO3': 1 }, 1], ['NH4Cl', 'Na2CO3', 2, 2, 1, { 's:NaCl': 2, 'g:CO2': 1 }, 1], ['(NH4)2SO4', 'Na2CO3', 2, 1, 1, { 's:Na2SO4': 1, 'g:CO2': 1 }, 1],
];
const ammoniakk: KineticReaction[] = AMMONIUM.map(([salt, base, nh3, a, b, fast, vann]) => rx({
  id: `ammoniakk-${salt}-${base}`, navn: 'Ammoniumsalt og fast base gir ammoniakk', type: ['syre-base', 'gassutvikling'],
  stoich: { ['s:' + salt]: -a, ['s:' + base]: -b, ...fast, 'g:NH3': nh3, 'g:H2O': vann },
  // Kornene berører hverandre bare noen steder, så det går tregt i romtemperatur og raskt i brennerflammen.
  rate: (x) => { const xi = Math.min(x.n('s:' + salt) / a, x.n('s:' + base) / b); return xi < 1e-8 ? 0 : Math.min(0.1, spalt(x, 110, 75)) * xi * torr(x); },
  observasjon: 'Det lukter sterkt av ammoniakk. Holder du fuktig, rødt lakmuspapir over åpningen, blir det blått.',
  iakttas: (x) => (x.T > 363 ? 'Det kommer mye ammoniakk, og {dugg}. Holder du fuktig, rødt lakmuspapir over åpningen, blir det blått.' : undefined),
  forklaring: 'Basen (hydroksid-, oksid- eller karbonationet) tar et proton fra ammoniumionet, og det dannes ammoniakk og vann. Slik lager man ammoniakk på laboratoriet, og slik påviser man ammoniumsalter.',
  effekter: { lukt: 'ammoniakk', form: 'pulver' }, fare: 'Ammoniakk irriterer øyne og luftveier. Avtrekk.',
}));

/** Åpen krukke i romtemperatur: massetapet tar uker, men lukten er sterk fra første stund. */
const luktesalt: KineticReaction[] = ([['(NH4)2CO3', 2], ['NH4HCO3', 1]] as const).map(([s, n]) => rx({
  id: `lukt-${s}`, navn: 'Hjortetakksalt avgir ammoniakk', type: ['spalting'], stoich: { ['s:' + s]: -1, 'g:NH3': n, 'g:CO2': 1, 'g:H2O': 1 },
  rate: (x) => (x.T < 310 ? 3e-6 * x.n('s:' + s) * x.arr(90) * torr(x) : 0),
  observasjon: 'Det lukter tydelig av ammoniakk, men man ser ingen endring.', forklaring: 'Saltet spaltes langsomt til gasser allerede i romtemperatur. Derfor må boksen være tett. Når det varmes, går det raskt.', effekter: { lukt: 'ammoniakk' },
}));

// ------------------------------------------------------------------ krystallvann
/** dH: varmen per mol vann (kJ) når saltet mister alt krystallvannet som damp, fra dannelsesvarmene i stoffdataene. */
interface Hydrat { /** Over denne temperaturen (°C) finnes ikke hydratet som fast stoff. */ smelter?: number; vaat: string; toerr: string; n: number; dH: number; T0: number; Ea: number; navn: string; fv: string; ft: string; opptak: number; forkl?: string }
/**
 * Hvor langt unna likevekt avgivelsen av krystallvann er (0–1). Damptrykket over et hydrat følger ln p = 17,8 − ΔH/RT, der 148 J/(mol·K)
 * passer for alle vanlige hydrater. I fuktig luft (minst 10 mbar) eller damp gir blåstein derfor ikke fra seg vann før det er varmt nok.
 */
const likevektstrykk = (dH: number, T: number) => Math.exp(17.8 - (dH * 1000) / (8.314 * T));
const avgivelse = (x: RateCtx, dH: number) => klem(1 - Math.max(x.c('g:H2O'), 0.01) / likevektstrykk(dH, x.T));
const HYDRATER: Hydrat[] = [
  { vaat: 'CuSO4_5H2O', toerr: 'CuSO4', n: 5, dH: 59.9, T0: 140, Ea: 95, navn: 'kobbersulfat', fv: 'blå', ft: 'hvit', opptak: 0.3, forkl: 'I blåstein er vannmolekylene bundet til Cu²⁺-ionet, og det er det som gir blåfargen. Når vannet drives ut, blir saltet hvitt. Reaksjonen er reversibel, og hvitt kobbersulfat brukes til å påvise vann.' },
  { vaat: 'CoCl2_6H2O', toerr: 'CoCl2', n: 6, dH: 58.7, T0: 105, Ea: 90, navn: 'koboltklorid', fv: 'rosa', ft: 'blå', opptak: 0.3, forkl: 'I hydratet er Co²⁺ omgitt av vannmolekyler og er rosa. Uten vann sitter kloridioner rundt ionet, og fargen er blå. Slik virker koboltkloridpapir som fuktindikator.' },
  { vaat: 'FeSO4_7H2O', toerr: 'FeSO4', n: 7, dH: 56.2, T0: 120, Ea: 90, navn: 'jern(II)sulfat', fv: 'blågrønn', ft: 'hvit', opptak: 0.1 },
  { vaat: 'MgSO4_7H2O', toerr: 'MgSO4', n: 7, dH: 58.7, T0: 140, Ea: 90, navn: 'magnesiumsulfat', fv: 'glassklar', ft: 'hvit', opptak: 0.1 },
  { smelter: 33, vaat: 'Na2CO3_10H2O', toerr: 'Na2CO3', n: 10, dH: 53.3, T0: 85, Ea: 80, navn: 'natriumkarbonat', fv: 'glassklar', ft: 'hvit', opptak: 0.1 },
  { smelter: 32.4, vaat: 'Na2SO4_10H2O', toerr: 'Na2SO4', n: 10, dH: 52.2, T0: 85, Ea: 80, navn: 'natriumsulfat', fv: 'glassklar', ft: 'hvit', opptak: 0.05 },
  { vaat: 'ZnSO4_7H2O', toerr: 'ZnSO4', n: 7, dH: 57.5, T0: 130, Ea: 90, navn: 'sinksulfat', fv: 'glassklar', ft: 'hvit', opptak: 0.05 },
  { vaat: 'NiSO4_6H2O', toerr: 'NiSO4', n: 6, dH: 59.8, T0: 160, Ea: 95, navn: 'nikkelsulfat', fv: 'grønn', ft: 'gul', opptak: 0.05 },
  { vaat: 'BaCl2_2H2O', toerr: 'BaCl2', n: 2, dH: 60.8, T0: 115, Ea: 90, navn: 'bariumklorid', fv: 'hvit', ft: 'hvit', opptak: 0.05 },
  { smelter: 30, vaat: 'CaCl2_6H2O', toerr: 'CaCl2', n: 6, dH: 60.3, T0: 150, Ea: 85, navn: 'kalsiumklorid', fv: 'hvit', ft: 'hvit', opptak: 0.3 },
  { vaat: 'Na2S2O3_5H2O', toerr: 'Na2S2O3', n: 5, dH: 55.2, T0: 110, Ea: 80, navn: 'natriumtiosulfat', fv: 'glassklar', ft: 'hvit', opptak: 0.05 },
];
/** Er det mindre enn seks vannmolekyler for hver CaCl₂, løst og fast til sammen? Da er det dihydratet som dannes, for det løser seg ikke mer. */
const litevann = (x: RateCtx) => x.n('H2O') < 6 * (x.n('s:CaCl2') + Math.min(tot(x, 'aq:Ca+2'), tot(x, 'aq:Cl-') / 2) * x.V);
const hydrater: KineticReaction[] = HYDRATER.flatMap((h) => [
  rx({
    id: `avvanning-${h.toerr}`, navn: `Krystallvann drives ut av ${h.navn}`, type: ['spalting'], stoich: { ['s:' + h.vaat]: -1, ['s:' + h.toerr]: 1, 'g:H2O': h.n },
    rate: (x) => { if (x.T < 313) return 0; const k = spalt(x, h.T0, h.Ea); return k < 1e-7 ? 0 : k * x.n('s:' + h.vaat) * torr(x) * avgivelse(x, h.dH); },
    // Tørt salt kan ha ligget der fra før (vann på vannfritt salt). Det må også gå så fort at øyet ser det: minst 1 % i minuttet.
    iakttas: (x, r) => (x.n('s:' + h.toerr) > 0.03 * x.n('s:' + h.vaat) && r > 1.7e-4 * x.n('s:' + h.vaat) ? undefined : null),
    observasjon: h.fv === h.ft ? 'Krystallene blir matte og smuldrer til pulver, og {dugg}.' : `De ${h.fv === 'blå' || h.fv === 'rosa' ? h.fv : h.fv + 'e'} krystallene blir ${h.ft === 'blå' ? 'blå' : h.ft + 'e'} og smuldrer, og {dugg}.`,
    forklaring: h.forkl ?? 'Krystallvannet er bundet i gitteret. Når saltet varmes, forsvinner vannet som damp, og massen minker. Av massetapet kan man regne ut hvor mange vannmolekyler det er per formelenhet.', effekter: { form: 'pulver' },
  }),
  rx({
    id: `hydrering-${h.toerr}`, navn: `Vannfritt ${h.navn} tar opp vann`, type: ['syntese'], stoich: { ['s:' + h.toerr]: -1, H2O: -h.n, ['s:' + h.vaat]: 1 },
    // Bare når det er lite vann: med mye vann løses saltet i stedet (løselighetsmodellen tar seg av det).
    rate: (x) => { const n = x.n('s:' + h.toerr), w = x.n('H2O'); return n < 1e-8 || w < 1e-7 || (h.toerr === 'CaCl2' && litevann(x)) || x.T > C(h.smelter ?? 90) || x.c('aq:HSO4-') > 12 ? 0 : h.opptak * Math.min(n, w / h.n) * klem(1.2 - w / (40 * n)); },
    observasjon: h.fv === h.ft ? 'Pulveret klumper seg og blir varmt.' : `Pulveret blir ${h.fv === 'blågrønn' ? 'blågrønt' : h.fv === 'glassklar' ? 'klumpete' : h.fv === 'grønn' ? 'grønt' : h.fv === 'blå' ? 'blått' : h.fv} og varmt av vannet.`,
    forklaring: `Vannmolekylene går inn i saltgitteret igjen. Det frigis energi når ionene hydratiseres.${h.forkl ? ' Fargeskiftet brukes til å påvise vann.' : ''}`, effekter: { form: 'krystaller' },
  }),
  // Tørt salt trekker til seg vanndamp når lufta er fuktigere enn likevekten over hydratet. Dampen må diffundere fram til kornene, rundt 1 cm/s gjennom det nærmeste luftlaget (anslag).
  rx({
    id: `fuktopptak-${h.toerr}`, navn: `Vannfritt ${h.navn} tar opp vann fra lufta`, type: ['syntese'], stoich: { ['s:' + h.toerr]: -1, 'g:H2O': -h.n, ['s:' + h.vaat]: 1 },
    rate: (x) => { if (x.T > 343 || x.n('H2O') > 1e-7) return 0; const over = x.c('g:H2O') - likevektstrykk(h.dH, x.T); return over <= 1e-4 ? 0 : (Math.min(10, 0.05 * x.area(h.toerr)) * over) / (83.14 * x.T) / h.n; },
    iakttas: (x) => { const v = x.n('s:' + h.vaat), t = x.n('s:' + h.toerr); return v > 0.05 * t && t > 1e-5 ? undefined : null; },
    observasjon: h.fv === h.ft || h.fv === 'glassklar' ? 'Pulveret tar langsomt til seg fuktighet fra lufta og klumper seg.' : `Pulveret får langsomt et ${h.fv === 'blågrønn' ? 'blågrønt' : h.fv === 'grønn' ? 'grønt' : h.fv === 'blå' ? 'blått' : h.fv} skjær fordi det tar opp fuktighet fra lufta.`,
    forklaring: 'Vannfrie salter er hygroskopiske. Vil du veie dem, må de avkjøles i en eksikkator, der lufta er tørr.', effekter: { form: 'pulver' },
  }),
]);
hydrater.push(
  // Er det for lite vann til heksahydratet, blir kalsiumklorid til dihydrat. Det finnes opp til 175 °C, så tørkemiddelet holder på vannet selv om esteren er lunken.
  rx({
    id: 'hydrering-CaCl2_2H2O', navn: 'Vannfritt kalsiumklorid tar opp vann', type: ['syntese'], stoich: { 's:CaCl2': -1, H2O: -2, 's:CaCl2_2H2O': 1 },
    rate: (x) => { const n = x.n('s:CaCl2'), w = x.n('H2O'); return n < 1e-8 || w < 1e-7 || !litevann(x) || x.T > 440 || x.c('aq:HSO4-') > 12 ? 0 : 0.3 * Math.min(n, w / 2); },
    iakttas: (x) => { const v = x.n('s:CaCl2_2H2O'); return v < 1e-4 ? null : varmer(x, v, 45) ? undefined : 'Kornene klumper seg.'; },
    observasjon: 'Kornene klumper seg og blir varme.', forklaring: 'Vannfritt kalsiumklorid binder vannet i krystallene. Derfor brukes det som tørkemiddel.', effekter: { form: 'krystaller' },
  }),
  rx({
    id: 'avvanning-CaCl2_2H2O', navn: 'Krystallvann drives ut av kalsiumklorid', type: ['spalting'], stoich: { 's:CaCl2_2H2O': -1, 's:CaCl2': 1, 'g:H2O': 2 },
    rate: (x) => { if (x.T < 373) return 0; const k = spalt(x, 200, 90); return k < 1e-7 ? 0 : k * x.n('s:CaCl2_2H2O') * torr(x) * avgivelse(x, 62); },
    iakttas: (x) => (x.n('s:CaCl2') > 0.03 * x.n('s:CaCl2_2H2O') ? undefined : null),
    observasjon: 'Krystallene blir matte, og {dugg}.', forklaring: 'Krystallvannet er bundet i gitteret. Når saltet varmes, forsvinner vannet som damp, og massen minker.', effekter: { form: 'pulver' },
  }),
  // Konsentrert svovelsyre tar krystallvannet uten oppvarming. Farten er et anslag: hvitt i løpet av et par minutter.
  ...HYDRATER.filter((h) => h.vaat === 'CuSO4_5H2O').map((h) => rx({
    id: `svovelsyre-avvanner-${h.toerr}`, navn: 'Konsentrert svovelsyre tar krystallvannet', type: ['spalting'], stoich: { ['s:' + h.vaat]: -1, ['s:' + h.toerr]: 1, H2O: h.n },
    rate: (x) => (x.c('aq:HSO4-') < 12 ? 0 : 0.03 * klem((x.c('aq:HSO4-') - 12) / 4) * x.n('s:' + h.vaat) * x.arr(50) * (0.4 + 0.6 * x.stir)),
    observasjon: 'De blå krystallene blir hvite i syra.', forklaring: 'Konsentrert svovelsyre binder vann så sterkt at den trekker krystallvannet ut av blåsteinen. Uten vannmolekyler rundt Cu²⁺ er saltet hvitt.', effekter: { form: 'pulver' },
  })),
  rx({
    id: 'avvanning-gips', navn: 'Gips brennes', type: ['spalting'], stoich: { 's:CaSO4_2H2O': -2, 's:CaSO4_0.5H2O': 2, 'g:H2O': 3 },
    rate: (x) => (x.T < 340 ? 0 : 0.5 * spalt(x, 130, 100) * x.n('s:CaSO4_2H2O') * torr(x) * avgivelse(x, 56.8)), observasjon: 'Pulveret «koker» når vanndampen slipper ut.', forklaring: 'Gips mister tre firedeler av krystallvannet og blir til brent gips (stukkgips).', effekter: { form: 'pulver' },
  }),
  rx({
    id: 'herding-gips', navn: 'Gips herder', type: ['syntese'], stoich: { 's:CaSO4_0.5H2O': -2, H2O: -3, 's:CaSO4_2H2O': 2 },
    rate: (x) => { const n = x.n('s:CaSO4_0.5H2O'), k = 'gips'; if (n < 1e-8 || x.n('H2O') < 1e-6) { x.mem[k] = 0; return 0; } x.mem[k] = (x.mem[k] ?? 0) + forlopt(x, k); return 0.5 * 0.004 * n / (1 + Math.exp(-(x.mem[k] - 480) / 90)); },
    iakttas: (x) => ((x.mem.gips ?? 0) < 360 ? null : undefined),
    observasjon: 'Grøten stivner og blir varm.', forklaring: 'Brent gips tar opp vann igjen. Nålformede krystaller vokser inn i hverandre og gjør massen hard.', effekter: { form: 'klump' },
  }),
  // Litt reagerer straks, så hviler sementen et par timer før det tar fart (Taylor, Cement Chemistry: hviletid 2–3 h, halvparten omsatt etter et døgn).
  rx({
    id: 'herding-sement', navn: 'Sement herder', type: ['syntese'], stoich: { 's:klinker': -2, H2O: -6, 's:Ca3Si2O7_3H2O': 1, 's:Ca(OH)2': 3 },
    rate: (x) => {
      const n = x.n('s:klinker'), k = 'sement'; if (n < 1e-8 || x.n('H2O') < 1e-6) { x.mem[k] = 0; return 0; }
      x.mem[k] = (x.mem[k] ?? 0) + forlopt(x, k) * x.arr(40);
      const t = x.mem[k] / 3600; return 0.5 * n * (4e-5 * Math.exp(-t / 0.15) + 1.2e-5 / (1 + Math.exp(-(t - 4) / 0.6)));
    },
    iakttas: (x) => (2 * x.n('s:Ca3Si2O7_3H2O') < 0.06 * x.n('s:klinker') ? null : undefined),
    observasjon: 'Grøten har stivnet og blir hardere og hardere.', forklaring: 'Kalsiumsilikatene i sementen reagerer med vann. Det vokser fine nåler av kalsiumsilikathydrat ut fra kornene, og de fletter sementen, sanden og steinen sammen. Vannet damper altså ikke bort, det blir en del av steinen. Etter et døgn er rundt halvparten omsatt.', effekter: { form: 'klump' },
  }),
);

// ------------------------------------------------------------------ hydrogenperoksid
const H2O2st = { 'aq:H2O2': -2, H2O: 2, 'g:O2': 1 };
/** Når det bruser svært kraftig, dekker gassen kornene og løfter dem opp av væska. Mer enn rundt 5 mL O₂ per mL væske i sekundet blir det ikke (anslag). mol O₂/s inn og ut. */
const gassdekt = (x: RateCtx, r: number): number => r / (1 + r / (0.21 * x.V + 1e-12));
const perokr = (id: string, navn: string, krev: Ref, rate: (x: RateCtx) => number, obs: string, forkl: string, type: KineticReaction['type'] = ['spalting', 'redoks', 'gassutvikling']): KineticReaction =>
  rx({ id, navn, type, stoich: H2O2st, krever: ['aq:H2O2', krev], rate, observasjon: obs, forklaring: forkl, effekter: { lyd: 'fres' }, fare: 'Hydrogenperoksid over 8 % gir alvorlig øyeskade.', fareVed: (x) => x.c('aq:H2O2') > 2.2,
    iakttas: (x) => {
      const c = x.c('aq:H2O2'), KI = krev === 'aq:I-', kraftig = KI || /voldsomt|kraftig/.test(obs);
      if (krev === 'aq:Fe+3' && finnes(x, 'aq:SCN-')) return 'Det bruser av oksygen.';
      // Jodfargen kommer etter hvert som det samler seg jod, og ikke når det er stivelse eller tiosulfat i glasset.
      const gul = KI && x.n('aq:I2') > 4e-5 * x.V && !finnes(x, 'aq:stivelse') ? 'løsningen blir svakt gul, og ' : '';
      if (kraftig && saape(x)) return stor(`${gul}det ${c < 2 ? 'bygger seg opp et tykt skum av oksygenbobler i såpa' : 'velter opp en tykk skumsøyle av oksygenbobler: «elefanttannkrem»'}.`);
      return /voldsomt/.test(obs) && c < 1.5 ? 'Det bruser jevnt av oksygen.' : KI ? stor(`${gul}det bruser ${c > 2 ? 'stadig raskere etter hvert som væsken blir varm' : 'jevnt'}.`) : undefined;
    } });
const KAT = 'En katalysator gir reaksjonen en ny vei med lavere aktiveringsenergi, og blir ikke brukt opp. Produktene er vann og oksygen. Oksygenet får en glødende flis til å ta fyr.';
const peroksid: KineticReaction[] = [
  perokr('H2O2-CoOOH', 'Hydrogenperoksid og kobolt(III)oksidhydroksid', 's:CoOOH', (x) => gassdekt(x, 5e-6 * x.area('CoOOH') * tot(x, 'aq:H2O2') * x.arr(45) * (0.5 + 0.5 * x.stir)), 'Det bruser kraftig fra det brunsvarte bunnfallet.', 'Kobolt(III)oksidhydroksid er en katalysator. ' + KAT),
  perokr('H2O2-MnO2', 'Hydrogenperoksid og brunstein', 's:MnO2', (x) => gassdekt(x, 5e-6 * x.area('MnO2') * x.c('aq:H2O2') * x.arr(45) * (0.5 + 0.5 * x.stir) * (x.pH < 2 ? 0.3 : 1)), 'Det bruser voldsomt fra det svarte pulveret, og blandingen blir varm.', 'Brunstein, MnO₂, er en katalysator. ' + KAT),
  perokr('H2O2-KI', 'Hydrogenperoksid og kaliumjodid', 'aq:I-', (x) => (x.pH < 3 ? 0 : 0.0115 * x.V * x.c('aq:H2O2') * x.n('aq:I-') / x.V * x.arr(56)), 'Det bruser jevnt.', 'Jodidionet er en homogen katalysator. Det oksideres først til hypojoditt, IO⁻, som så oksiderer et nytt peroksidmolekyl til O₂ og blir jodid igjen. ' + KAT),
  perokr('H2O2-Fe3', 'Hydrogenperoksid og jern(III)', 'aq:Fe+3', (x) => (x.pH > 7 ? 0 : 0.04 * x.V * x.c('aq:H2O2') * (x.n('aq:Fe+3') / x.V) * x.arr(80) * met(0.05, cH(x))), 'Den gule løsningen mørkner til brunt og bruser.', 'Jern(III)ioner katalyserer spaltingen. Mørkfargen kommer av mellomproduktet, og at den gule fargen kommer tilbake viser at katalysatoren ikke er brukt opp.'),
  perokr('H2O2-katalase', 'Hydrogenperoksid og katalase', 'aq:katalase', (x) => 8e5 * enzym(x, 'enz:katalase') * x.n('aq:katalase') * met(x.c('aq:H2O2'), 0.5) * x.arr(12) * Math.exp(-Math.pow((x.pH - 7) / 2.2, 2)), 'Det skummer kraftig med en gang.', 'Enzymet katalase finnes i nesten alle levende celler og beskytter dem mot hydrogenperoksid. Kokt eller sterkt surt materiale virker ikke, fordi enzymet er denaturert.', ['enzym', 'spalting', 'gassutvikling']),
  perokr('H2O2-gjaer', 'Hydrogenperoksid og gjær', 's:gjaer', (x) => 0.015 * enzym(x, 'enz:gjaer') * x.n('s:gjaer') * Math.min(1, x.area('gjaer') / (7400 * x.n('s:gjaer'))) * met(x.c('aq:H2O2'), 0.5) * 2 * x.arr(12) * Math.exp(-Math.pow((x.pH - 7) / 2.5, 2)), 'Gjæren skummer kraftig straks.', 'Gjærceller inneholder enzymet katalase, som spalter hydrogenperoksid svært raskt. Kokt gjær virker ikke.', ['enzym', 'spalting', 'gassutvikling']),
  ...([['potetvev', 'rå potet', 1.4e-7, 'Det stiger små bobler fra snittflatene, og det legger seg skum på overflaten.'], ['levervev', 'rå lever', 3e-6, 'Det skummer kraftig med en gang, og blandingen blir varm.']] as const).map(([v, navn, k, obs]) =>
    // Overflaten avgjør: enzymet sitter i cellene, og bare de oppskårne kommer i kontakt med peroksidet. Tallet er for 3 % (0,9 mol/L)
    perokr(`H2O2-${v}`, `Hydrogenperoksid og ${navn}`, 's:' + v, (x) => (enzym(x, 'enz:' + v) * k * x.area(v) * met(x.c('aq:H2O2'), 0.5) * x.arr(12) * Math.exp(-Math.pow((x.pH - 7) / 2.5, 2))) / 0.64, obs, 'Celler i planter og dyr inneholder enzymet katalase, som beskytter dem mot hydrogenperoksid. Lever har mye mer av det enn potet. Kokte biter virker ikke, fordi enzymet er denaturert.', ['enzym', 'spalting', 'gassutvikling'])),
  // Uten katalysator er det spor av metaller i vannet som spalter peroksidet, raskest rundt pH 11,6. Halveringstid rundt en time ved 60 °C og døgn ved 20 °C (anslag)
  rx({
    id: 'H2O2-base', navn: 'Hydrogenperoksid i varm, basisk løsning', type: ['spalting', 'redoks', 'gassutvikling'], stoich: H2O2st, krever: ['aq:H2O2'],
    rate: (x) => { const c = tot(x, 'aq:H2O2'), f = c > 1e-3 ? x.c('aq:HO2-') / c : 0; return 0.5 * 4 * f * (1 - f) * 4e-4 * Math.exp(-(75 / 8.314e-3) * (1 / x.T - 1 / C(60))) * x.n('aq:H2O2'); },
    iakttas: (x, r) => (r > 1e-5 * x.V ? undefined : null),
    observasjon: 'Det stiger små bobler av oksygen gjennom hele løsningen.', forklaring: 'I basisk løsning er noe av hydrogenperoksidet HO₂⁻, som spaltes lettere. Jo varmere vannet er, desto fortere går det. Derfor virker oksygenblekemidler best i varmt vann.',
  }),
  rx({
    id: 'H2O2-Ag2O', navn: 'Hydrogenperoksid og sølvoksid', type: ['redoks', 'gassutvikling'], stoich: { 's:Ag2O': -1, 'aq:H2O2': -1, 's:Ag': 2, H2O: 1, 'g:O2': 1 },
    rate: (x) => 1.5e-6 * x.area('Ag2O') * x.c('aq:H2O2') * x.arr(45),
    observasjon: 'Det bruser kraftig, og det brune bunnfallet blir grått.', forklaring: 'Her er hydrogenperoksid reduksjonsmiddel: sølvionene i oksidet reduseres til metall, og oksygen med oksidasjonstall −1 oksideres til O₂. Sølvet som dannes, katalyserer spaltingen av resten.', effekter: { form: 'bunnfall', lyd: 'fres' }, fare: 'Hydrogenperoksid over 8 % gir alvorlig øyeskade.',
  }),
  ...(['Pt', 'Ag', 'PbO2', 'CuO', 'Fe2O3'] as const).map((k) => perokr(`H2O2-${k}`, `Hydrogenperoksid og ${({ Pt: 'platina', Ag: 'sølv', PbO2: 'bly(IV)oksid', CuO: 'kobber(II)oksid', Fe2O3: 'jern(III)oksid' })[k]}`, 's:' + k,
    (x) => ({ Pt: 8e-6, Ag: 5e-6, PbO2: 4e-6, CuO: 2e-8, Fe2O3: 1e-8 })[k] * x.area(k) * x.c('aq:H2O2') * x.arr(50), k === 'CuO' || k === 'Fe2O3' ? 'Det stiger bare noen få bobler.' : 'Det bobler livlig fra overflaten.', KAT)),
];

export const SPALTING_ALLE: KineticReaction[] = [...spaltinger, ...spesielle, ...ammoniakk, ...luktesalt, ...hydrater, ...peroksid];
