// Vanlige ting på hotellet: tepper, skamler, puter, lenestoler, og ristene over heissjakta og kjelleren.

// solid: 'wall' (fast), 'deck' (man lander på den ovenfra), eller ingenting (bare til å se på). Med room, from og to finnes den
// bare mens rommet er på de trinnene (rom.js).
export const THING = {
  base: { solid: '', skin: '' },
  build(s, o) { o.wall = o.q.solid === 'wall'; o.skin = o.q.skin; },
  deck: o => o.q.solid === 'deck',
  row: o => ({ skin: o.q.skin }),
};

// holds: 'folk' bærer folk, og bare senga synker gjennom. 'seng' bærer senga, og folk faller gjennom.
// by: fargen på knappen som ruller et teppe over, så den bærer begge. st 3 når teppet ligger.
export const GRATE = {
  base: { holds: 'folk' },
  start: () => ({ on: 0 }),
  settle(s, o, ps, pressed) {
    if (!o.q.by || o.m.on) return;
    if (pressed(o, o.q.by)) { o.m.on = 1; o.st = 3; }
  },
  deck: o => o.q.holds === 'folk' || o.m.on === 1,
  row: o => ({ holds: o.q.holds }),
};
// Bærer den senga?
export const holdsBed = o => o.type === 'rist' && !o.off && (o.q.holds === 'seng' || o.m.on === 1);
