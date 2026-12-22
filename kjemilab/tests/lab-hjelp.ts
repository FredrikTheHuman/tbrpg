/** Felles for testene av labverdenen: korte måter å sette opp benken på og samle opp det som skjer. */
import { expect } from 'vitest';
import type { Mixture } from '../src/chem/mixture.ts';
import type { Reagens } from '../src/chem/types.ts';
import type { Action, Activity, WorldEvent } from '../src/lab/types.ts';
import { World, type WorldValg } from '../src/lab/world.ts';

export interface Lab {
  w: World; hendt: WorldEvent[];
  /** Gjør handlingen ferdig på et øyeblikk og krev at den lyktes. */
  gjor(a: Action): Activity;
  /** Gjør handlingen i sanntid. */
  spill(a: Action, maks?: number): Activity;
  /** Handlingen skal bli avbrutt. Gir forklaringen. */
  nekt(a: Action): string;
  ta(type: string, id: string, x?: number, z?: number, innhold?: Reagens[], mer?: Partial<Extract<Action, { a: 'ta-fram' }>>): void;
  mix(id: string): Mixture;
  T(id: string): number;
  meldinger(): string[];
  kjemi(): string[];
}
export function lagLab(v: WorldValg = {}): Lab {
  const w = new World(v), hendt: WorldEvent[] = [];
  w.on((e) => { hendt.push(e); });
  const lab: Lab = {
    w, hendt,
    gjor(a) { const x = w.do(a, { straks: true }); expect(x.avbrutt, JSON.stringify(a)).toBeUndefined(); expect(x.ferdig).toBe(true); return x; },
    spill(a, maks = 3600) { const x = w.do(a); w.kjor(x, { maks }); expect(x.avbrutt, JSON.stringify(a)).toBeUndefined(); return x; },
    nekt(a) { const x = w.do(a); if (!x.ferdig) w.kjor(x); expect(x.avbrutt, JSON.stringify(a)).toBeTruthy(); return x.avbrutt!; },
    ta(type, id, x, z = 0, innhold, mer = {}) { lab.gjor({ a: 'ta-fram', type, id, ...(x === undefined ? {} : { at: [x, z] as [number, number] }), innhold, ...mer }); },
    mix: (id) => w.objects.get(id)!.mix!,
    T: (id) => w.objects.get(id)!.mix!.state.T - 273.15,
    meldinger: () => hendt.flatMap((e) => (e.type === 'melding' ? [e.tekst] : [])),
    kjemi: () => hendt.flatMap((e) => (e.type === 'kjemi' ? [e.ev.id] : [])),
  };
  return lab;
}
