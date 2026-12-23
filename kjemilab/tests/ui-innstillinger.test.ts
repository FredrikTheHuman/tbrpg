import { describe, expect, it } from 'vitest';
import { config } from '../src/chem/config.ts';
import { finnForsok } from '../src/handbook/index.ts';
import { Runner } from '../src/handbook/runner.ts';
import { World } from '../src/lab/world.ts';
import { lagredeInnstillinger, STANDARD } from '../src/ui/innstillinger.ts';

describe('innstillinger', () => {
  it('appen starter med den kjemimodellen håndboka er prøvd med', () => { expect(STANDARD.skolemodell).toBe(config.ideell); });
  it('et lagret oppsett fra før lærebokmodellen sluttet å være forvalgt, endrer bare modellen', () => {
    const i = lagredeInnstillinger({ skolemodell: true, tema: 'mørk', volum: 0.2 }); expect(i).toMatchObject({ skolemodell: false, tema: 'mørk', volum: 0.2 });
  });
  it('et nytt valg av lærebokmodellen huskes', () => { expect(lagredeInnstillinger({ ...STANDARD, skolemodell: true }).skolemodell).toBe(true); });
  it('koboltrøret i vannbadet er blått og det i isvannet rosa med appens egne innstillinger', () => {
    const foer = config.ideell; config.ideell = STANDARD.skolemodell;
    try {
      const w = new World(), r = new Runner(w); r.start(finnForsok('likevekt-kobolt')!, 'demo'); for (let i = 0; i < 200000 && !r.utfort[3] && !r.feil; i++) r.kjor(0.25, { budsjettMs: 1e9 });
      const [rod, , blaa] = w.visuell('ror1').lag[0].sigma, kald = w.visuell('ror2').lag[0].sigma; expect(r.feil).toBeNull(); expect(rod).toBeGreaterThan(4 * blaa); expect(kald[0]).toBeLessThan(kald[2]);
    } finally { config.ideell = foer; }
  }, 120_000);
});
