/** «Vis meg»: det som skjer, skal skje i bildet, og lyset slukkes i forsøk som må ses i mørke. */
import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import { blikkfang, medAlle, Runner, siktMot, utenforBildet, utsnitt } from '../src/handbook/runner.ts';
import type { Vec3 } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';

const v = { fov: 23.4, aspekt: 2.27 }; // 1280 × 720 med avspilleren framme
const forsok = (id: string) => FORSOK.find((f) => f.id === id)!;
/** Spiller et helt forsøk slik appen gjør. Kameraet følger med når `folg` er på. Svaret er det som skjedde utenfor bildet. */
function spill(id: string, folg: boolean): string[] {
  const w = new World(), r = new Runner(w), ute: string[] = []; let u: { pos: Vec3; mot: Vec3 } | null = null;
  r.on('kamera', (k) => { const ider = (Array.isArray(k.mot) ? k.mot : [k.mot]).filter((x): x is string => typeof x === 'string' && !!w.objekt(x)); u = utsnitt(w, k, v); if (k.avstand && ider.length > 1) u = medAlle(w, ider, u, v); });
  r.on('handling', (h) => { const L = blikkfang(w, h.activity.action, h.fase).filter((x) => w.objekt(x)); if (!u || !L.length || !utenforBildet(w, L, u, v)) return; if (folg) u = siktMot(w, L, u, v); if (utenforBildet(w, L, u, v)) ute.push(`steg ${h.steg + 1}: ${h.activity.action.a} ${L}`); });
  r.start(forsok(id), 'demo'); for (let i = 0; i < 40000 && !r.ferdig && !r.feil; i++) r.kjor(0.25, { budsjettMs: Infinity });
  expect(r.ferdig).toBe(true); return ute;
}
describe('Vis meg', () => {
  it('følger kolben når den løftes av varmeplata i gyllent regn', () => {
    expect(spill('gyllent-regn', false).length).toBeGreaterThan(0); expect(spill('gyllent-regn', true)).toEqual([]);
  }, 120000);
  it('ser etter glasset som flyttes, men ikke etter måleren som legges fra seg', () => {
    const w = new World(); new Runner(w).settOpp(forsok('gyllent-regn')); expect(blikkfang(w, { a: 'løsne', id: 'kolbe', til: [0, 0] }, 'slutt')).toEqual(['kolbe']); expect(blikkfang(w, { a: 'løsne', id: 'sensor', til: [0, 0] }, 'slutt')).toEqual([]);
  });
  it('slukker lyset i luminolforsøket, og tenner det igjen etterpå', () => {
    const f = FORSOK.find((x) => x.steg.some((s) => s.mørkt))!, w = new World(), r = new Runner(w), sett: string[] = []; r.start(f, 'demo');
    for (let i = 0; i < 40000 && !r.ferdig && !r.feil; i++) { r.kjor(0.25, { budsjettMs: Infinity }); const t = `${r.steg + 1}${r.morkt ? 'mørkt' : 'lyst'}`; if (sett.at(-1) !== t) sett.push(t); }
    expect(f.steg[2].tekst).toMatch(/slukk lyset/); expect(sett).toEqual(['1lyst', '2lyst', '3lyst', '3mørkt', '4mørkt', '5mørkt', '6mørkt', '7lyst']);
    r.start(f, 'veiledet'); r.gaTil(3); r.spolFerdig(); expect(r.steg).toBe(3); expect(r.morkt).toBe(false);
  }, 120000);
});
