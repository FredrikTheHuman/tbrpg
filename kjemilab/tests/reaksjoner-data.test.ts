/** Alle kuraterte reaksjoner: balanse, id-er, tekster og at stoffene finnes i registeret. */
import { describe, expect, it } from 'vitest';
import { REACTIONS } from '../src/chem/data/reactions/index.ts';
import { finnesIRegister, registerFylt, ubalanse } from './redoks-hjelp.ts';

describe('kuraterte reaksjoner', () => {
  it('er minst 120 og har unike id-er', () => {
    expect(REACTIONS.length).toBeGreaterThanOrEqual(120);
    const id = REACTIONS.map((r) => r.id);
    expect(id.filter((q, i) => id.indexOf(q) !== i)).toEqual([]);
  });
  it('er masse- og ladningsbalansert', () => {
    const feil: string[] = [];
    for (const r of REACTIONS) {
      try { const u = ubalanse(r.stoich); if (Object.keys(u).length) feil.push(`${r.id}: ${JSON.stringify(u)}  ${r.ligning}`); } catch (e) { feil.push(`${r.id}: ${(e as Error).message}`); }
    }
    expect(feil).toEqual([]);
  });
  it('har navn, ligning, observasjon og forklaring på bokmål uten engelske rester', () => {
    const feil: string[] = [];
    for (const r of REACTIONS) {
      for (const k of ['navn', 'ligning', 'observasjon', 'forklaring'] as const) if (!r[k] || r[k]!.length < 5) feil.push(`${r.id}: mangler ${k}`);
      if (!/→|⇌/.test(r.ligning)) feil.push(`${r.id}: ligning uten pil`);
      if (/\b(the|and|with|solution|of)\b/i.test(`${r.navn} ${r.observasjon} ${r.forklaring}`)) feil.push(`${r.id}: engelsk?`);
    }
    expect(feil).toEqual([]);
  });
  const f = registerFylt();
  it.skipIf(!f.organisk || !f.uorganisk)('viser bare til stoffer og ioner som finnes i registeret', () => {
    const mangler: Record<string, string[]> = {};
    for (const r of REACTIONS) for (const ref of [...Object.keys(r.stoich), ...(r.krever ?? [])]) if (!finnesIRegister(ref)) (mangler[ref] ??= []).push(r.id);
    expect(mangler).toEqual({});
  });
  it('viser bare til løste ioner og molekyler som finnes', () => {
    const mangler: Record<string, string[]> = {};
    for (const r of REACTIONS) for (const ref of [...Object.keys(r.stoich), ...(r.krever ?? [])]) if (ref.startsWith('aq:') && ref !== 'aq:OH-' && !finnesIRegister(ref)) (mangler[ref] ??= []).push(r.id);
    expect(mangler).toEqual({});
  });
});
