/** STUBB – eies av kjemikjerne-agenten. Signaturene er kontrakt; implementasjonen kommer. */
import type { Analysis, MixEnv, MixtureState, Reagens, StepResult, VesselVisual, SubstanceId, Ref } from './types.ts';

export class Mixture {
  state: MixtureState;
  constructor(state?: Partial<MixtureState>) {
    this.state = { T: 293.15, water: 0, aq: {}, org: {}, solids: [], gas: {}, mem: {}, ...state };
  }
  /** Tilsett reagens (blander inn, justerer T etter varmekapasitet). */
  add(_r: Reagens): void { throw new Error('ikke implementert'); }
  /** Ta ut `mL` homogent (svevende fast stoff følger med etter andel). */
  takeVolume(_mL: number, _opt?: { fase?: 'polar' | 'upolar' | 'topp' | 'bunn'; medFast?: boolean }): Mixture { throw new Error('ikke implementert'); }
  /** Ta ut fast stoff (g utelatt = alt). */
  takeSolid(_sub: SubstanceId, _g?: number): Mixture { throw new Error('ikke implementert'); }
  /** Slå sammen med en annen blanding. */
  merge(_m: Mixture): void { throw new Error('ikke implementert'); }
  addGas(_sub: SubstanceId, _mol: number, _T?: number): void { throw new Error('ikke implementert'); }
  step(_dt: number, _env: Partial<MixEnv>): StepResult { throw new Error('ikke implementert'); }
  analyse(): Analysis { throw new Error('ikke implementert'); }
  visual(_cm: number, _env?: Partial<MixEnv>): VesselVisual { throw new Error('ikke implementert'); }
  /** Fri konsentrasjon (aq/org mol/L), partialtrykk (g:, bar) */
  conc(_ref: Ref): number { throw new Error('ikke implementert'); }
  mol(_ref: Ref): number { throw new Error('ikke implementert'); }
  get volume(): number { throw new Error('ikke implementert'); } // mL væske
  get isEmpty(): boolean { throw new Error('ikke implementert'); }
  clone(): Mixture { return new Mixture(structuredClone(this.state)); }
}
