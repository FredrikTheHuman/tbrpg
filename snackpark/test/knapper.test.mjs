// De tre reglene for knapper: fjær, flat og glis. Hvert brett skal følge dem, og utseendet skal si det samme som spillet gjør.
//   node snackpark/test/knapper.test.mjs
import assert from 'node:assert';
import { createState, step, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';

const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: 'x', char: i }));
const rows = (s) => snapshot(s).objects.filter((o) => o.type === 'button' && o.skin === undefined);
const stand = (s, i, b) => { const p = s.players[i]; Object.assign(p, { x: b.x + b.w / 2 - 18, y: b.y + b.h - 40, vx: 0, vy: 0 }); };
const away = (s) => s.players.forEach((p, i) => { Object.assign(p, { x: 90 + 40 * i, y: 200, vx: 0, vy: 0 }); });
const tests = {
  'rosa er alltid en felle, og ingenting annet er det'() {
    let n = 0;
    LEVELS.forEach((L, l) => { if ((L.world || 1) > 2) return; for (const b of rows(createState(l, mk(4)))) { n++; assert.equal(b.art === 'felle', /^#FF8FA[34]$/.test(b.color), `${L.name}: ${b.id}`); } });
    return `${n} knapper`;
  },
  'fjær: oppe igjen når man går. Flat: blir nede, med hake'() {
    let n = 0;
    LEVELS.forEach((L, l) => { if ((L.world || 1) > 2) return; for (const { id } of rows(createState(l, mk(4)))) {
      const s = createState(l, mk(4)), row = () => rows(s).find((b) => b.id === id), b = row(); if (b.art === 'felle' || b.need > 1 || id === 'bunn') continue; // den siste ligger i sjokoladen og er til kaka
      stand(s, 0, b); step(s, {}); assert(row().on, `${L.name}: ${id} går ikke ned`);
      away(s); for (let i = 0; i < 40; i++) step(s, {}); n++;
      assert.equal(row().on, b.art === 'las', `${L.name}: ${id}`); assert.equal(!!row().ferdig, b.art === 'las', `${L.name}: ${id} hake`);
    } });
    return `${n} knapper`;
  },
  'åpner fjærknappene noe for godt, får alle hake'() {
    const s = createState(0, mk(3)), all = rows(s); assert.equal(all.length, 3); assert(all.every((b) => !b.art && !b.ferdig));
    all.forEach((b, i) => stand(s, i, b)); step(s, {}); away(s); for (let i = 0; i < 40; i++) step(s, {});
    assert(rows(s).every((b) => b.ferdig && !b.on));
  },
};
let bad = 0;
for (const [name, f] of Object.entries(tests)) { try { console.log('OK  ', name + ':', f() ?? ''); } catch (e) { bad++; console.log('FEIL', name, e.message); } }
process.exit(bad ? 1 : 0);
