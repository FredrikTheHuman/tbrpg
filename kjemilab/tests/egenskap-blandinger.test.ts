/** Tilfeldige blandinger fra hylla: massen og ladningen er bevart, og ingen tall går over styr uansett hva eleven heller sammen. */
import { describe, expect, it } from 'vitest';
import { blandingsprove } from './egenskap-hjelp.ts';

describe('tilfeldige blandinger', () => {
  for (let del = 0; del < 6; del++) it(`femti blandinger fra hylla, frø ${50 * del} og oppover`, () => { const feil: string[] = []; for (let k = 0; k < 50; k++) feil.push(...blandingsprove(50 * del + k)); expect(feil).toEqual([]); }, 120_000);
});
