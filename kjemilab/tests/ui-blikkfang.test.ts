/** «Vis meg»: det som skjer, skal skje i bildet, og lyset slukkes i forsøk som må ses i mørke. */
import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import { blikkfang, Runner } from '../src/handbook/runner.ts';
import { World } from '../src/lab/world.ts';
import { spillMedKamera } from './kamera-hjelp.ts';

const forsok = (id: string) => FORSOK.find((f) => f.id === id)!;
describe('Vis meg', () => {
  // Kameraet styres nå av regissøren i handbook/regi.ts, så testen spiller med den i stedet for å regne på kamerahandlingene selv.
  it('følger kolben når den løftes av varmeplata i gyllent regn', () => {
    const r = spillMedKamera(forsok('gyllent-regn'), undefined, Infinity); expect(r.grunn).toBeUndefined(); expect(r.ferdig).toBe(true); expect(r.flytt).toBeGreaterThan(0); expect(r.feil).toEqual([]);
  }, 120000);
  it('ser etter glasset som flyttes, men ikke etter måleren som legges fra seg', () => {
    const w = new World(); new Runner(w).settOpp(forsok('gyllent-regn')); expect(blikkfang(w, { a: 'løsne', id: 'kolbe', til: [0, 0] }, 'slutt')).toEqual(['kolbe']); expect(blikkfang(w, { a: 'løsne', id: 'sensor', til: [0, 0] }, 'slutt')).toEqual([]);
  });
  it('slukker lyset i luminolforsøket, og tenner det igjen etterpå', () => {
    const f = FORSOK.find((x) => x.id === 'luminol')!, w = new World(), r = new Runner(w), sett: string[] = []; r.start(f, 'demo');
    for (let i = 0; i < 40000 && !r.ferdig && !r.feil; i++) { r.kjor(0.25, { budsjettMs: Infinity }); const t = `${r.steg + 1}${r.morkt ? 'mørkt' : 'lyst'}`; if (sett.at(-1) !== t) sett.push(t); }
    expect(f.steg[2].tekst).toMatch(/slukk lyset/); expect(sett).toEqual(['1lyst', '2lyst', '3lyst', '3mørkt', '4mørkt', '5mørkt', '6mørkt', '7lyst']);
    r.start(f, 'veiledet'); r.gaTil(3); r.spolFerdig(); expect(r.steg).toBe(3); expect(r.morkt).toBe(false);
  }, 120000);
});
