/** Trykk på utstyret i utstyr-fag.glb. Alt i mm. */
import { strek, tekst, type C, type Tegner } from './equipment-trykk.ts';

const SVART = '#15171a';
/** Delingen langs en kant av linjalen: x = 0 er 157,1 mm fra midten, som ankeret «null» ligger 7,5 mm innenfor. */
function deling(c: C, b: number, y: number, ned: number, tall: (cm: number, x: number) => void): void {
  for (let mm = 0; mm <= 300; mm++) { const x = b / 2 - 150 + mm, L = mm % 10 === 0 ? 6.4 : mm % 5 === 0 ? 4.7 : 3.1; strek(c, x, y, x, y + ned * L, mm % 10 === 0 ? 0.2 : 0.15, SVART); if (mm % 10 === 0) tall(mm / 10, x); }
}
export const MERKE_FAG: Record<string, Tegner<string | undefined>> = {
  linjal(c, b, h) {
    deling(c, b, 0.1, 1, (cm, x) => tekst(c, String(cm), x + (cm === 30 ? -2.2 : 0), 8.3, 2.5, SVART, { v: 600 }));
    deling(c, b, h - 0.1, -1, () => {});
    tekst(c, 'KJEMILAB', b / 2 - 132, h - 9.3, 1.9, SVART, { a: 'left', v: 700, sperr: 0.5 }); tekst(c, 'rustfritt stål   mm', b / 2 + 134, h - 9.3, 1.7, SVART, { a: 'right' });
  },
};
