/**
 * Effektene i laboratoriet. Alle har { object, update(dt, params), dispose() } og er deterministiske i dt.
 *
 *   const f = new Bunsenflamme(); brenner.add(f.object);        // origo i rørmunningen
 *   f.update(dt, { paa: true, luft: 0.9, gass: 1, saltfarge: 'Cu', salt: 1 });
 *
 *   const b = new Bobler(new Profil(glass.inner)); kar.group.add(b.object);   // samme origo som beholderen
 *   b.update(dt, { kilde: 'koking', rate: 2, overflate: kar.flate.y });
 *
 * Posisjoner er i meter. Volumeffektene leser FX-uniformene (dybde, romlys, lysskala) som pipelinen fyller. Uten pipeline
 * må kameraet få `layers.enable(FX_LAG.effekt)`.
 */
export * from './felles.ts';
export * from './flammer.ts';
export * from './gass.ts';
export * from './bobler.ts';
export * from './vaeske.ts';
export * from './felling.ts';
export * from './metall.ts';
export * from './skum.ts';
export * from './metallvekst.ts';
export * from './karbonsoyle.ts';
export * from './uhell.ts';
