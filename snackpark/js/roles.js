// Verden 3: hvem er du akkurat nå? Én kort linje nederst til den det gjelder. Ren logikk, ingen DOM.
//
// Bare det ingen andre steder sier: at du bærer lykta, og hva det betyr å være stor eller liten. At ting med ansiktet ditt
// bare virker for deg, står i tipset øverst, og pilen viser hvilken som er din. Inni ballen skriver tegneren selv hva man
// styrer (market-art.js), så da er linja tom. Teksten er lik i «Øv alene», der man er den man styrer.
const FAR = 480; // det som er lenger unna enn dette, er knapt på skjermen ennå

// view: bildet, som hos vert og gjest
export function roleLine(view, meId) {
  const me = view.players.find((p) => p.id === meId);
  if (!me || me.done || me.job || me.fly) return '';
  // På familiebildet er det plassen som teller, også for den med lykta
  const pose = view.objects.some((o) => o.type === 'button' && o.skin !== 'lykt' && o.who === meId && !o.on && Math.abs(o.x - me.x) < FAR);
  if (!pose && view.objects.some((o) => o.type === 'lantern' && o.who === meId)) return 'Du bærer lykta. De andre må holde seg i lyset!';
  return me.w > 50 ? 'Du er stor: tung og sterk, men får ikke plass overalt.' : me.w < 30 ? 'Du er liten: kryp inn der ingen andre får plass!' : '';
}
