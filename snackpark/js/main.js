// Snack Park: binder sammen skjermer, nett, spill, tegning og lyd.
//
// Én av tre roller er i gang om gangen (session): vert, gjest eller øving alene. Alle gir en
// romtilstand (se host.js), og showRoom() er det eneste stedet som bestemmer hva som vises.
import { LEVELS, lastInWorld } from './levels.js';
import { hostRoom, joinRoom, cleanName, normalizeCode } from './net.js';
import { createRenderer } from './render.js';
import { audio } from './audio.js';
import { createInput, isTyping } from './input.js';
import { createHost } from './host.js';
import { createGuest } from './guest.js';
import { $, times, buildPicker, showPlayers, showBoard, showParade, portrait, animatePortraits, toast, ask, askOpen, closeAsk, askedLevel, fillLevels, worldOf, say, hush } from './ui.js';
import { byTotal } from './causes.js';
import { createFilmScreen } from './film/scene.js';
import { RULES } from './knapper.js';
import { filmBefore } from './film/filmer.js';
import { swish, winDance, startPage } from './flair-ui.js';
import { roleLine } from './roles.js';
import { together } from './deeds.js';

const ME = 'snackpark-meg', // i fanen: den du er i rommet her. I nettleseren: forslaget neste gang
   IN_ROOM = 'snackpark-inne', HOSTING = 'snackpark-vert', SOLO_LEVEL = 'snackpark-ovelse', MORNING = 'snackpark-morgen';
const body = document.body;
const query = new URLSearchParams(location.search);
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const store = { // lagring kan være slått av
  get(s, k) { try { return s.getItem(k); } catch { return null; } },
  set(s, k, v) { try { if (v === null) s.removeItem(k); else s.setItem(k, v); } catch { /* da huskes det ikke */ } },
};
const local = (f) => { try { return f(); } catch { return null; } };
const LOCAL = local(() => localStorage), TAB = local(() => sessionStorage);

let session = null;
let shown = null; // romtilstanden som vises nå
let code = '';
let attempt = 0; // øker når noen avbryter en oppkobling
let joining = null; // AbortController for forsøket på å bli med som pågår
let trouble = ''; // '' eller en av TROUBLE

// ---------------------------------------------------------------- meg

const saved = (() => { try { return JSON.parse(store.get(TAB, ME) || store.get(LOCAL, ME)) || {}; } catch { return {}; } })();
const me = {
  name: typeof saved.name === 'string' ? saved.name.slice(0, 12) : '',
  char: Number.isInteger(saved.char) && saved.char >= 0 && saved.char < 12 ? saved.char : Math.floor(Math.random() * 12),
};
const remember = () => { for (const s of [LOCAL, TAB]) store.set(s, ME, JSON.stringify(me)); }; // to faner i samme nettleser er to spillere

// ---------------------------------------------------------------- skjermene

const OLD_SOUNDS = 'snackpark-gamle-lyder';
audio.classic = store.get(LOCAL, OLD_SOUNDS) === '1'; // hver spiller velger med lydknappen: av, og så på igjen med de andre lydene
const sunrise = () => $('start').classList.toggle('is-morning', store.get(LOCAL, MORNING) === '1'); // har du fått sola opp, er det morgen på forsiden også
sunrise();
const SCREENS = ['start', 'lobby', 'play', 'finale', 'film'];
// Filmene mellom verdenene. ?film=0 slår dem av. Testene (?peer=) er uten, om de ikke ber om dem med ?film=1.
const FILMS_ON = query.has('peer') ? query.get('film') === '1' : query.get('film') !== '0';
const film = createFilmScreen({ audio, onSkip: () => session?.isHost && !askOpen() && session.skipFilm(), onMute: () => $('mute').click() });
function go(screen) {
  if (session || !$('lobby').hidden || !$('finale').hidden) { if ($(screen).hidden && screen !== 'play' && screen !== 'film') swish(); } // snø som sklir av
  for (const s of SCREENS) $(s).hidden = s !== screen;
  const playing = screen === 'play';
  if (!playing) { $('win').hidden = true; $('wait').hidden = true; showScores(false); clearTimeout(winTimer); }
  body.classList.toggle('is-playing', playing || screen === 'film');
  steer();
}

const tried = { walk: false, jump: false }; // har du prøvd knappene på dette brettet?
const renderer = createRenderer($('canvas'));
const input = createInput($('play'), {
  onChange(i) {
    if (i.left || i.right) tried.walk = true;
    if (i.jump) tried.jump = true;
    session?.input(i);
  },
  onDevice(kind) {
    body.classList.toggle('has-touch', kind === 'touch');
    body.classList.toggle('has-keys', kind === 'keys');
  },
});
// Styringen er på bare når det er noe å styre og ingenting ligger over spillet.
function steer() {
  input.active = !!session && shown?.phase === 'play' && !$('play').hidden && !askOpen() && !trouble;
}

let winTimer = 0;

// Tipset. Tiden går bare når man faktisk ser brettet, ikke bak "Snu telefonen" eller et spørsmål.
// På det første brettet blir det stående til man har både gått og hoppet. Hvert tips kommer av seg selv bare
// én gang. Står gruppa fast, kommer et nytt tips hvis brettet har ett, ellers vinker spørsmålstegnet: der ligger det.
const STUCK = 75000;
let hintLeft = 0, keysLeft = 0, best = null, stuckFor = 0, tip = null, tipped = new Set();
let hintEdge = 0; // underkanten av tipset, så tegneren kan legge ting under det
let helpless = false; // gruppa har stått fast siden sist den kom videre
const upright = matchMedia('(orientation: portrait) and (max-width: 700px)'); // samme regel som .rotate i style.css
const turning = () => upright.matches && !body.classList.contains('portrait-ok');
const hintShown = () => !$('hint').classList.contains('is-gone');
const told = new Set(); // tips som alt har vist seg her
function hintText() {
  // stuckHint: når noen er kommet til det siste i brettet (stuckFrom). Står ikke det på brettet: et stykke ut, eller når gruppa står fast
  const L = LEVELS[shown.level], late = L.stuckHint && (L.stuckFrom ? best?.right > L.stuckFrom : helpless || best?.right > 800);
  return tip || (late && L.stuckHint) || (session.solo && L.soloHint) || L.hint;
}
function showHint(ms) {
  const text = hintText();
  told.add(text);
  $('hint').textContent = text;
  $('hint').classList.remove('is-gone');
  hintEdge = $('hint').getBoundingClientRect().bottom;
  hintLeft = ms;
}
function offerHint(ms) { // av seg selv: bare det som ikke er sagt før
  $('hint').textContent = hintText(); // plassen er den samme selv om det ikke vises: tittelen legger seg under
  if (!told.has(hintText())) showHint(ms);
}
// Verden 4 og 5 forklarer aldri med ord: verten sier fra når hintet skal vises (én gang), og spørsmålstegnet viser det i stedet (session.demo).
const wordless = () => worldOf(shown.level) > 3;
function waveHelp() {
  const i = $('level').querySelector('.hud__help');
  i.classList.remove('is-waving'); void i.offsetWidth; i.classList.add('is-waving');
  setTimeout(() => i.classList.remove('is-waving'), 2900);
}
let keysTold = false;
function showKeys(ms) { // hvilke taster som gjør hva, bare der det er tastatur
  $('keys').classList.remove('is-gone');
  keysLeft = ms;
}
function hideHint() {
  $('hint').classList.add('is-gone');
  hintLeft = 0;
}
function watchHint(view, dt) {
  if (shown?.phase !== 'play' || turning() || trouble || askOpen()) return;
  const knows = shown.level > 0 || (tried.walk && tried.jump);
  hintLeft -= dt;
  keysLeft -= dt;
  if (hintShown() && hintLeft <= 0 && knows) hideHint();
  if (keysLeft <= 0 && knows) $('keys').classList.add('is-gone');
  // Verden 3: et kort tips første gang jeg kommer til noe nytt. Det er også det som vises igjen om vi står fast der.
  const me = LEVELS[shown.level].tips && view.players.find((p) => p.id === session.id && !p.done);
  if (me?.fly) hideHint(); // fyrverkeriet går: nå er det bare å se
  else if (me) {
    const x = (me.x + (me.w || 36) / 2) / 40, y = (me.y + (me.h || 40)) / 40, k = LEVELS[shown.level].tips.map((q) => q.at(x, y)).lastIndexOf(true);
    if (k >= 0 && !tipped.has(k) && $('scores').hidden) {
      const q = LEVELS[shown.level].tips[k];
      tipped.add(k);
      if (!session.solo || q.solo !== '') { tip = (session.solo && q.solo) || (view.players.length >= (q.from || 4) && q.many) || q.text; offerHint(7500); }
    }
  }
  // Framgang: noen kom lenger enn før, til en av sidene, tok nøkkelen, åpnet døra eller gikk inn.
  const xs = view.players.filter((p) => !p.done).map((p) => p.x);
  if (!xs.length) return;
  const now = { right: Math.max(...xs), left: -Math.min(...xs), steps: (view.key?.holder ? 1 : 0) + (view.door?.open ? 20 : 0) + view.players.length - xs.length };
  if (!best || now.right > best.right + 120 || now.left > best.left + 120 || now.steps > best.steps) {
    best = best ? { right: Math.max(now.right, best.right), left: Math.max(now.left, best.left), steps: Math.max(now.steps, best.steps) } : now;
    stuckFor = 0;
    helpless = false;
  } else if ((stuckFor += dt) > STUCK) {
    stuckFor = 0;
    helpless = true;
    if ($('scores').hidden) { if (wordless() || told.has(hintText())) waveHelp(); else showHint(9000); }
  }
}

function showRoom(room) {
  const old = shown;
  shown = room;
  const host = session.isHost, last = lastInWorld(room.level), evil = worldOf(room.level) === 2, market = worldOf(room.level) === 3, hotel = worldOf(room.level) === 4, sky = worldOf(room.level) === 5;
  for (const i of document.querySelectorAll('#deaths .ico, .scores .ico')) i.className = `ico ico--${hotel ? 'moon' : 'ghost'}`; // på hotellet er det overnattinger som telles
  setTrouble(trouble === 'pause' ? '' : trouble); // verten sier noe, altså er verten her

  if (room.phase === 'lobby') {
    if (old?.phase !== 'lobby') { go('lobby'); closeAsk(); }
    const mine = room.players.find((p) => p.id === session.id);
    $('room-code').textContent = code;
    audio.music(false);
    showPlayers($('players'), room.players, session.id, 'p1');
    lobbyPicker(mine?.char, new Map(room.players.filter((p) => p !== mine).map((p) => [p.char, p.name])));
    if (mine && mine.char !== me.char) { me.char = mine.char; remember(); }
    if (old?.phase === 'lobby' && room.players.length > old.players.length) audio.play('join');
    if (old?.phase === 'lobby' && room.players.length < old.players.length) audio.play('leave');
    $('host-go').hidden = !host;
    $('guest-wait').hidden = host;
    $('guest-wait').textContent = 'Venter på at verten starter …';
    if (host) showBegin();
    $('tip').textContent = host && session.resume !== null ? 'Dødstallene er tatt vare på. Velger dere et annet brett, begynner et nytt spill fra null.' : host && room.pc ? 'La dette vinduet stå synlig så lenge dere spiller, ellers tar spillet pause.'
      : 'Mange med? La en PC som står i strøm lage rommet, så går det jevnest.';
    $('tip').parentElement.hidden = room.pc && !host;
  }

  if (room.phase === 'film') {
    if (old?.phase !== 'film') { closeAsk(); clearTimeout(winTimer); hush(); audio.music(false); go('film'); }
    film.show({ host });
    if (session.solo && filmBefore(room.level) === room.film.name) store.set(LOCAL, SOLO_LEVEL, room.level); // verdenen man er på vei inn i
  }

  if (room.phase === 'play') {
    if (old?.run !== room.run) {
      $('win').hidden = true;
      clearTimeout(winTimer);
      if (old?.phase !== 'play') closeAsk();
      $('level-no').textContent = room.level + 1;
      $('level-name').textContent = LEVELS[room.level].name;
      go('play');
      tried.walk = tried.jump = false;
      best = tip = null;
      tipped.clear();
      stuckFor = 0;
      helpless = false;
      hush();
      showRole(null);
      hideHint();
      if (!wordless()) offerHint(11000); else { $('hint').textContent = LEVELS[room.level].hint || ''; if (room.tip) showHint(9000); }
      renderer.enter($('hint').getBoundingClientRect().bottom); // tittelen under tipset, og blenden, se flair.js
      audio.music(host); // bare hos verten: ti telefoner med hver sin julesang i utakt blir ikke koselig
      if (!keysTold) showKeys(14000);
      keysTold = true;
      deathsShown = null;
    } else if (wordless() && room.tip && !old?.tip) showHint(9000); // hintet som venter til det betyr noe (brett 25)
    $('pad').classList.remove('is-hidden');
    $('restart').hidden = !host;
    $('swap').hidden = $('keys-swap').hidden = !session.solo;
    $('skip').classList.toggle('skip--low', !!session.solo); // under «Bytt»
    if (session.solo) { showSwap(); store.set(LOCAL, SOLO_LEVEL, room.level); }
  }

  if (room.phase === 'win') {
    if (old?.phase !== 'win') {
      closeAsk();
      go('play');
      hideHint();
      hush();
      showRole(null);
      $('keys').classList.add('is-gone');
      clearTimeout(winTimer);
      winTimer = setTimeout(() => { $('win').hidden = false; showScores(false); winDance(room.players.filter((p) => p.on).map((p) => p.char)); audio.play('tally', { n: room.players.length }); }, old?.phase === 'play' ? 1500 : 0);
    }
    $('pad').classList.add('is-hidden');
    $('restart').hidden = true;
    $('swap').hidden = true;
    $('win-title').textContent = sky ? 'Høyere og høyere!' : hotel ? 'Alle våknet på riktig side!' : last ? 'Hele veien i mål!' : evil ? 'Alle slapp unna!' : 'Alle kom i mål!';
    $('win-total').textContent = times(room.total);
    $('win-here').textContent = room.here;
    $('win-here').parentElement.hidden = sky; // ingen dør på brettene her oppe
    document.querySelector('.win__sum').hidden = sky && !room.total; // og begynte dere her, er det ingenting å telle
    showBoard($('win-board'), room.players, session.id, { here: true, evil, count: !sky });
    winDance(room.players.filter((p) => p.on).map((p) => p.char));
    $('win-host').hidden = !host;
    $('win-guest').hidden = host;
    $('next').textContent = last ? 'Til premieutdelingen' : 'Neste brett';
    $('win-guest').textContent = last ? 'Verten tar dere til premieutdelingen …' : 'Verten tar dere videre til neste brett …';
  }

  if (room.phase === 'final') {
    if (old?.phase !== 'final') {
      if (old?.phase === 'film') audio.music(host); // den var av mens filmen gikk
      closeAsk();
      go('finale');
      if (session.solo) store.set(LOCAL, SOLO_LEVEL, null);
      showParade($('parade'), room.players.filter((p) => p.on).map((p) => p.char));
      audio.play('win');
      setTimeout(() => shown?.phase === 'final' && audio.play('award'), 2500); // når fanfaren er ferdig
    }
    const did = room.from === 0 ? 'Dere klarte alle brettene' : 'Dere kom helt i mål';
    $('finale-lead').textContent = room.total === 0 ? `${did} uten å dø en eneste gang. Imponerende, og litt mistenkelig.` : `${did}, og døde bare ${times(room.total)} på veien.`;
    if (evil) $('finale-lead').textContent = evilLead(byTotal(room.players), room.total);
    if (market) $('finale-lead').textContent = marketLead(room);
    if (hotel) $('finale-lead').textContent = 'Hotellet savner dere allerede.';
    if (sky) $('finale-lead').textContent = room.total ? `Dere døde ${times(room.total)}. Verdt det!` : room.from >= 20 ? 'Dere var oppe hele natta. Verdt det!' : 'Dere døde ikke en eneste gang. Hvordan?!';
    $('finale').classList.toggle('is-evil', evil);
    $('finale').classList.toggle('is-market', market);
    $('finale').classList.toggle('is-hotel', hotel);
    $('finale').classList.toggle('is-sky', sky);
    if (sky) { store.set(LOCAL, MORNING, '1'); sunrise(); }
    $('finale-title').textContent = evil ? 'Dere slapp ut!' : market ? 'For et fyrverkeri!' : hotel ? 'Dere sjekket ut!' : sky ? 'Sola er oppe!' : 'God jul!';
    const more = host && !!LEVELS[room.level + 1]; // det finnes en verden til
    $('onward').hidden = !more;
    $('onward').textContent = evil ? 'Videre til Nattmarkedet' : market ? 'Videre til Hotell Bare Hyggelig' : hotel ? 'Videre over skyene' : 'Klar for det onde kjøkkenet?';
    $('to-market').hidden = !more || worldOf(room.level) !== 1; // fra verden 1 kan man velge: det slemme, eller mer samarbeid
    $('again').textContent = more ? 'Til rommet' : 'Tilbake til rommet';
    $('again').classList.toggle('btn--primary', !more);
    showBoard($('finale-board'), room.players, session.id, { titles: true, evil, market, hotel, sky, count: !sky || room.total > 0 });
    $('again').hidden = !host || session.solo;
    $('finale-guest').hidden = host;
    $('finale-guest').textContent = 'Verten kan starte en ny runde.';
    if (FILMS_ON && worldOf(room.level) === 1 && LEVELS[room.level + 1]) { // stjerna er ikke på treet ennå. «God jul!» hører til den siste filmen
      $('finale-title').textContent = 'Godt jobbet!';
      $('finale-lead').textContent += ' Men den grønne døra har fortsatt stjerna til juletreet!';
    }
  }
  steer();
}

function marketLead(room) {
  const did = together(room.players);
  return `Dere kom gjennom hele Nattmarkedet sammen${room.total === 0 ? ', uten å dø en eneste gang' : ''}.${did ? ` Underveis ${did.replace(/^\S+/, '$& dere')}.` : ''}`;
}

// here: døde i det onde kjøkkenet. total: alle, også fra verden 1 når de gikk rett videre derfra.
function evilLead(here, total) {
  if (!here) return 'Dere kom dere gjennom det onde kjøkkenet uten å dø. Kjøkkenet er dypt såret.';
  const extra = total > here ? ` Med verden 1 er det ${total}.` : '';
  return here === 1 ? `Det onde kjøkkenet er rundet, og det kostet bare én snack.${extra}` : `Det onde kjøkkenet er rundet. Det kostet bare ${here} snacks.${extra}`;
}

// Startknappen hos verten. Ble spillet avbrutt fordi siden ble lastet på nytt, er det å fortsette førstevalget.
function showBegin() {
  const list = $('from-level'), left = session.resume, option = list.querySelector('[value=fortsett]');
  if (left === null) option?.remove();
  else if (!option) {
    list.prepend(new Option(`Fortsett på brett ${left + 1}`, 'fortsett'));
    list.value = 'fortsett';
  }
  $('begin').disabled = !session.canStart();
  $('begin').textContent = !session.canStart() ? 'Venter på flere' : list.value === 'fortsett' ? 'Fortsett spillet' : 'Start spillet';
}

// ---------------------------------------------------------------- dødstelleren under spillet

let deathsShown = null;
function showDeaths(view) {
  const key = view.players.map((p) => p.id + p.name + p.char + ':' + p.deaths + ':' + p.top).join('|') + view.deathsTotal + $('scores').hidden;
  if (key === deathsShown) return;
  deathsShown = key;
  const n = String(view.deathsTotal ?? 0);
  if ($('deaths-n').textContent !== n) {
    if (Number(n) > Number($('deaths-n').textContent)) {
      $('deaths').classList.remove('is-bump');
      void $('deaths').offsetWidth; // start animasjonen på nytt
      $('deaths').classList.add('is-bump');
    }
    $('deaths-n').textContent = n;
    $('deaths').setAttribute('aria-label', `Dødd ${times(Number(n))} til sammen. Vis hvem`);
  }
  if ($('scores').hidden) return;
  $('scores-n').textContent = times(Number(n));
  const picks = session.isHost && !session.solo && view.players.length > 1;
  $('scores-tip').hidden = !picks;
  showBoard($('scores-list'), view.players, session.id, { onPick: picks ? giveRest : null, evil: worldOf(view.level) === 2 });
}
async function giveRest(p) {
  if (await question({ title: `La ${p.name} ta en pause?`, text: 'Da slipper dere å vente. Plassen og dødstallet står klart når som helst, med samme kode.', yes: 'Gi en pause', no: 'Nei' })) session?.rest(p.id);
}
function showScores(on) {
  $('scores').hidden = !on;
  $('deaths').setAttribute('aria-expanded', String(on));
  $('scores').parentElement.classList.toggle('is-open', on);
  if (on) hideHint(); // samme plass på små skjermer
}
for (const id of ['deaths', 'scores']) $(id).addEventListener('click', () => showScores($('scores').hidden));

// ---------------------------------------------------------------- når nettet eller verten er borte

const TROUBLE = {
  net: ['Mistet kontakten', 'Prøver å koble deg til igjen. Du beholder snacksen din og alt som er telt.'],
  pause: ['Verten er borte et øyeblikk', 'Verten har låst skjermen eller åpnet noe annet. Spillet fortsetter når verten er tilbake.'],
  gone: ['Verten er borte et øyeblikk', 'Verten har lukket siden eller lastet den på nytt. Kommer verten tilbake, er du med igjen av deg selv.'],
  silent: ['Venter på verten', 'Det kommer ingenting fra verten akkurat nå. Sjekk at verten har spillet åpent på skjermen.'],
};
function setTrouble(kind) {
  trouble = kind;
  const over = !!kind && shown && (!$('play').hidden || !$('film').hidden);
  $('wait').hidden = !over;
  if (kind) {
    $('wait-title').textContent = TROUBLE[kind][0];
    $('wait-text').textContent = TROUBLE[kind][1];
    if (shown?.phase === 'lobby') $('guest-wait').textContent = `${TROUBLE[kind][0]} …`;
    if (shown?.phase === 'final') $('finale-guest').textContent = `${TROUBLE[kind][0]} …`;
  } else if (shown?.phase === 'final') $('finale-guest').textContent = 'Verten kan starte en ny runde.';
  else if (shown?.phase === 'lobby') $('guest-wait').textContent = 'Venter på at verten starter …';
  steer();
}

// ---------------------------------------------------------------- inn og ut av rom

function showError(text) {
  $('error').textContent = text;
  if (text) $('error').scrollIntoView({ block: 'nearest' }); // på små telefoner ligger den ellers under kanten
}
function readForm() {
  me.name = $('name').value.trim() ? cleanName($('name').value) : '';
  remember();
  $('error').textContent = '';
  if (me.name) return true;
  showError('Skriv navnet ditt først, så de andre ser hvem du er.');
  $('name').focus();
  return false;
}
function setUrl(room) { // lenken i adresselinja skal kunne lastes på nytt og deles
  const q = new URLSearchParams(location.search);
  if (room) q.set('rom', room); else q.delete('rom');
  history.replaceState(null, '', location.pathname + (q.size || String(q) ? `?${q}` : ''));
}
const loading = (text) => { $('loading').hidden = !text; $('loading-text').textContent = text; };

// Rommet er borte, men sluttlista er det alle vil se på. Den blir stående til man selv går videre.
function stayAtFinal(why) {
  session.close();
  session = null;
  trouble = '';
  store.set(TAB, IN_ROOM, null);
  setUrl('');
  $('finale-guest').textContent = `${why === 'closed' ? 'Verten har lukket rommet.' : 'Verten er gått.'} Takk for spillet!`;
  closeAsk();
  keepAwake();
}

function leave(error = '', prefill = '') {
  attempt++;
  session?.close();
  session = null;
  shown = null;
  trouble = '';
  store.set(TAB, IN_ROOM, null);
  store.set(TAB, HOSTING, null);
  audio.music(false);
  loading('');
  closeAsk();
  setUrl(prefill);
  invite(prefill);
  startPicker(me.char);
  go('start');
  showError(error);
  keepAwake();
}

const callbacks = {
  onRoom: showRoom,
  onNote(text) { if (shown && shown.phase !== 'lobby') { toast(text); audio.play(/(tilbake|med)$/.test(text) ? 'join' : /(gikk|kontakten|pause)$/.test(text) ? 'leave' : ''); } },
};

async function create() {
  audio.unlock();
  if (!readForm()) return;
  try {
    await openRoom();
  } catch (err) {
    showError(`${err.message} Du kan øve alene så lenge.`);
  }
}

// Gir false hvis noen avbrøt. saved: rommet og spillet slik det var før siden ble lastet på nytt.
async function openRoom(saved = null) {
  const mine = ++attempt;
  loading(saved ? 'Åpner rommet igjen …' : 'Åpner rommet …');
  const host = createHost(me, { ...callbacks, pc: mouse.matches, films: FILMS_ON, saved, onSave: (now) => store.set(TAB, HOSTING, JSON.stringify({ ...now, at: Date.now() })) });
  try {
    const net = await hostRoom({
      onJoin: host.onJoin, onLeave: host.onLeave, onInput: host.onInput, onMessage: host.onMessage,
      onStatus: (text, kind) => { if (kind === 'warn' || (kind === 'ok' && session === host)) toast(text, 4000); },
      resume: saved?.net,
    });
    if (mine !== attempt) { net.close(); return false; }
    loading('');
    code = net.code;
    setUrl(code); // mange kopierer adressen i stedet for å trykke på "Del lenken"
    session = host;
    host.attach(net);
    keepAwake();
    return true;
  } catch (err) {
    if (mine !== attempt) return false;
    loading('');
    throw err;
  }
}

function hostedBefore() {
  try {
    const kept = JSON.parse(store.get(TAB, HOSTING));
    return Math.abs(Date.now() - kept.at) < 6 * 3600e3 && kept.people.length && kept.net.code ? kept : null;
  } catch { return null; }
}
// Vertens side ble lastet på nytt, eller krasjet og kom tilbake: samme kode, samme folk, samme dødstall.
async function reopen(saved) {
  const mine = saved.people[0];
  me.name = mine.name; me.char = mine.char;
  $('name').value = me.name;
  for (;;) {
    try {
      if (await openRoom(saved)) return;
      break; // avbrutt
    } catch (err) {
      if (!await ask({ title: 'Rommet ble ikke åpnet igjen', text: err.message, yes: 'Prøv igjen', no: 'Til forsiden' })) break;
    }
  }
  store.set(TAB, HOSTING, null);
  setUrl('');
}

async function join() {
  audio.unlock();
  if (!readForm()) return;
  const wanted = normalizeCode($('code').value);
  if (wanted.length !== 4) {
    showError('Skriv romkoden på fire bokstaver. Den står på skjermen hos verten.');
    $('code').focus();
    return;
  }
  const mine = ++attempt;
  joining = new AbortController();
  loading('Kobler til rommet …');
  $('name').blur(); $('code').blur(); // skjermtastaturet bort
  const guest = createGuest({
    ...callbacks,
    onPause: (on) => session === guest && setTrouble(on ? 'pause' : ''),
  });
  try {
    const net = await joinRoom(wanted, me, {
      signal: joining.signal,
      onMessage: guest.onMessage,
      onStatus(text, kind, why) {
        if (session !== guest) { if (mine === attempt) $('loading-text').textContent = text; return; }
        if (kind === 'warn' && why === 'host') setTrouble('gone');
        else if (kind === 'warn' && trouble !== 'pause') setTrouble('net'); // har verten sagt fra om pause, er det den vi venter på
        if (kind === 'ok') setTrouble('');
      },
      onClose(text, why) { if (session !== guest) return; if (shown?.phase === 'final' && ['closed', 'gone', 'lost'].includes(why)) stayAtFinal(why); else leave(text, ['lost', 'gone', 'taken', 'paused'].includes(why) ? wanted : ''); },
    });
    if (mine !== attempt) return net.close();
    loading('');
    code = wanted;
    setUrl(code);
    store.set(TAB, IN_ROOM, code);
    session = guest;
    guest.attach(net);
    keepAwake();
  } catch (err) {
    if (mine !== attempt) return;
    loading('');
    store.set(TAB, IN_ROOM, null);
    showError(err.message);
  }
}

async function practise() {
  audio.unlock();
  me.name = $('name').value.trim() ? cleanName($('name').value) : '';
  remember();
  // Første gang er det rett på brett 1. Siden velger man, og det man kom til sist, er valgt på forhånd.
  const kept = store.get(LOCAL, SOLO_LEVEL);
  let level = LEVELS[kept] ? Number(kept) : 0;
  if (kept !== null) {
    const yes = await ask({ title: 'Øv alene', text: level > 0 ? `Sist kom du til «${LEVELS[level].name}».` : 'Hvor vil du begynne?', levels: level, yes: 'Start', no: 'Avbryt' });
    if (!yes || session) return;
    level = askedLevel();
  }
  session = createHost({ name: me.name || 'Du', char: me.char }, { ...callbacks, solo: true, films: FILMS_ON });
  code = '';
  session.start(level);
  keepAwake();
}

// ---------------------------------------------------------------- forsiden

const startPicker = buildPicker($('start-picker'), (c) => { me.char = c; remember(); startPicker(c); audio.unlock(); audio.play('tap'); });
const lobbyPicker = buildPicker($('lobby-picker'), (c) => { audio.play('tap'); session?.pick(c); });

function invite(room) { // kom hit fra en lenke: da er "Bli med" det viktigste
  const on = !!room;
  $('start-form').classList.toggle('is-invited', on);
  $('code').value = room;
  $('lead').textContent = on ? `Du er invitert til rom ${room}` : 'Et samarbeidsspill for 2–10 spillere';
  $('divider').textContent = on ? 'eller lag ditt eget rom' : 'eller bli med i et rom';
  $('join').className = on ? 'btn btn--primary' : 'btn btn--teal';
  $('create').classList.toggle('btn--primary', !on);
}

$('name').value = me.name;
$('create').addEventListener('click', create);
$('start-form').addEventListener('submit', (e) => { e.preventDefault(); if (!$('loading').hidden) return; if (document.activeElement === $('name') && !$('code').value) return $('name').blur(); join(); });
$('solo').addEventListener('click', practise);
$('loading-stop').addEventListener('click', () => { attempt++; joining?.abort(); loading(''); });
$('code').addEventListener('input', () => { $('code').value = normalizeCode($('code').value).slice(0, 4); $('error').textContent = ''; });
$('code').addEventListener('paste', (e) => { // noen limer inn hele lenken
  const found = /[?&]rom=([a-z]{4})/i.exec(e.clipboardData?.getData('text') || '');
  if (found) { e.preventDefault(); $('code').value = found[1].toUpperCase(); }
});
$('name').addEventListener('input', () => { $('error').textContent = ''; });

// ---------------------------------------------------------------- rommet

fillLevels($('from-level'));
$('begin').addEventListener('click', () => { if (session?.canStart()) session.start($('from-level').value === 'fortsett' ? null : Number($('from-level').value)); });
$('from-level').addEventListener('change', () => session?.isHost && showBegin());
$('leave').addEventListener('click', async () => {
  const others = shown.players.length - 1;
  const text = session.isHost ? (others ? 'Rommet lukkes for alle, og koden slutter å virke.' : 'Koden slutter å virke.') : 'Du kan bli med igjen med samme kode.';
  if (await ask({ title: session.isHost ? 'Lukke rommet?' : 'Forlate rommet?', text, yes: session.isHost ? 'Lukk rommet' : 'Forlat rommet', no: 'Bli her' })) leave();
});
$('share').addEventListener('click', async () => {
  const q = new URLSearchParams({ rom: code });
  if (query.get('peer')) q.set('peer', query.get('peer'));
  const url = `${location.origin}${location.pathname}?${q}`;
  if (navigator.share && !mouse.matches) {
    try {
      await navigator.share({ title: 'Snack Park', text: `Bli med i Snack Park! Romkoden er ${code}.`, url });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Lenken er kopiert. Lim den inn i en melding!');
  } catch {
    ask({ title: 'Del lenken', text: `Kopier lenken under, eller si at de skal skrive koden ${code}.`, yes: 'Ferdig', link: url });
  }
});

// ---------------------------------------------------------------- knappene i spillet

function showSwap() {
  const other = session.view?.players.find((p) => p.id !== session.id);
  if (other) { portrait($('swap-pic'), other.char, { size: 42 }); $('swap').disabled = other.done; $('swap').classList.toggle('is-gone', other.done); }
}
function swap() {
  if (!session?.solo || shown?.phase !== 'play') return;
  session.swap();
  session.input(input.now);
  audio.play('tap');
  showSwap();
  deathsShown = null;
}
// pointerdown: skal kunne trykkes mens en annen finger holder en knapp
$('swap').addEventListener('pointerdown', (e) => { e.preventDefault(); swap(); });
$('level').addEventListener('click', () => {
  if (wordless()) { hideHint(); return session.demo(); }
  if (hintShown()) return hideHint();
  showHint(12000); showKeys(9000);
  if (LEVELS[shown.level].build(4).objects.some((o) => o.type === 'button')) $('hint').append(document.createElement('br'), RULES);
});

function showMute() {
  $('mute').firstElementChild.className = `ico ico--${audio.muted ? 'muted' : 'sound'}`;
  $('mute').setAttribute('aria-label', audio.muted ? 'Slå på lyden' : 'Slå av lyden');
}
$('mute').addEventListener('click', () => {
  audio.muted = !audio.muted;
  if (!audio.muted) { audio.classic = !audio.classic; store.set(LOCAL, OLD_SOUNDS, audio.classic ? '1' : '0'); }
  showMute();
  toast(audio.muted ? 'Lyden er av. Trykk igjen for å høre de andre lydene.' : audio.classic ? 'Lyd: de gamle' : 'Lyd: de nye');
  if (!audio.muted) setTimeout(() => audio.play('jump', { char: me.char }), 150); // en liten smaksprøve
});
showMute();

async function question(q) {
  const answer = ask(q);
  steer();
  const yes = await answer;
  steer();
  return yes;
}
$('restart').addEventListener('click', async () => {
  const other = worldOf(shown.level) > 1, solo = session.solo, levels = solo ? shown.level : null; // den som øver, kan også velge et annet brett her
  const yes = await question({ title: solo ? 'På nytt, eller et annet brett?' : 'Starte brettet på nytt?', text: solo ? 'Du begynner fra starten av brettet du velger.' : 'Alle begynner fra starten av brettet. Dødstallene beholdes, dessverre.', levels,
    yes: solo ? 'Start' : 'Start på nytt', other: other && !solo ? 'Hopp over brettet' : '', no: 'Spill videre' });
  if (yes === 'other') session?.skip();
  else if (yes && solo && askedLevel() !== shown.level) session?.start(askedLevel());
  else if (yes) session?.restart();
});
$('skip').addEventListener('click', async () => {
  if (await question({ title: 'Hoppe over brettet?', text: `Dere går rett ${lastInWorld(shown.level) ? 'til premieutdelingen' : 'til det neste'}. ${worldOf(shown.level) === 2 ? 'Dødstallene blir med, og kjøkkenet later som ingenting.' : 'Dere kan alltid komme tilbake og prøve igjen senere.'}`, yes: 'Hopp over', no: 'Vi gir oss ikke' })) session?.skip();
});
$('quit').addEventListener('click', async () => {
  if (session.solo) {
    if (await question({ title: 'Slutte å øve?', text: 'Du kan fortsette på samme brett senere.', yes: 'Til forsiden', no: 'Spill videre' })) leave();
  } else if (session.isHost) {
    if (await question({ title: 'Tilbake til rommet?', text: 'Spillet avsluttes for alle, og telleren begynner på null neste gang.', yes: 'Til rommet', no: 'Spill videre' })) session?.toLobby();
  } else if (await question({ title: 'Forlate spillet?', text: 'De andre kan spille videre uten deg. Du kan bli med igjen med samme kode.', yes: 'Forlat spillet', no: 'Spill videre' })) leave('', code);
});
$('next').addEventListener('click', () => session?.next());
$('replay').addEventListener('click', () => session?.replay());
$('again').addEventListener('click', () => session?.toLobby());
$('onward').addEventListener('click', () => session?.next());
$('to-market').addEventListener('click', () => session?.visit(LEVELS.findIndex((L) => L.world === 3)));
$('finish').addEventListener('click', async () => {
  if (session?.isHost && !session.solo && shown.players.some((p) => p.on && p.id !== session.id)
    && !await question({ title: 'Lukke rommet?', text: 'Rommet lukkes for alle.', yes: 'Lukk rommet', no: 'Bli her' })) return;
  leave();
});
$('wait-leave').addEventListener('click', () => leave('', code));

// Museklikk skal ikke etterlate en knapp som mellomrom kan trykke på
addEventListener('click', (e) => { if (e.detail && !isTyping(e.target)) document.activeElement?.closest?.('.hud button, .swap')?.blur(); });
addEventListener('keydown', (e) => {
  if (e.repeat || isTyping(e.target) && e.key !== 'Escape') return;
  if (askOpen()) {
    if (e.key === 'Escape') closeAsk(false);
    if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); closeAsk(true); }
    return;
  }
  if (e.key === 'Enter' && !$('win').hidden && session?.isHost && !e.target.closest?.('button')) $('next').click();
  if (session?.solo && ['KeyS', 'ArrowDown', 'Tab'].includes(e.code) && shown?.phase === 'play') { e.preventDefault(); swap(); }
});

// Stående telefon
$('rotate-skip').addEventListener('click', () => body.classList.add('portrait-ok'));
if (document.fullscreenEnabled && screen.orientation?.lock && !mouse.matches) { // Android: virker selv med rotasjonslås
  $('rotate-lock').hidden = false;
  $('rotate-lock').addEventListener('click', async () => {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch {
      $('rotate-lock').hidden = true;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  });
}

// ---------------------------------------------------------------- nettleseren

for (const type of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(type, () => audio.unlock(), { capture: true, passive: true });
addEventListener('click', (e) => { if (e.target.closest?.('.btn')) audio.play('tap'); }, { capture: true, passive: true });
document.addEventListener('gesturestart', (e) => e.preventDefault()); // iOS: ikke zoom med to fingre
addEventListener('beforeunload', (e) => { if (session?.isHost && !session.solo && shown?.players.some((p) => p.on !== false && p.id !== session.id)) e.preventDefault(); });

let lock = null;
async function keepAwake() {
  if (!session) { lock?.release().catch(() => {}); lock = null; return; }
  if (document.hidden || (lock && !lock.released) || !navigator.wakeLock) return;
  try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; } // strømsparing sier nei
}
document.addEventListener('visibilitychange', () => {
  if (session?.isHost) session.pause(document.hidden);
  if (!document.hidden) keepAwake();
});

// ---------------------------------------------------------------- hver bilderute

// Verden 3: hvem du er akkurat nå. null tømmer linja med en gang. Hver forklaring kommer bare én gang, og går bort når den
// er lest eller ikke gjelder lenger. Siden er det tegningen som viser det: ansiktet på tingen, lykta i hånda, størrelsen.
const READ = 7000;
let roleAt = 0;
const roles = new Set();
function showRole(text, now = 0) {
  const line = $('role');
  if (text === null) { roleAt = 0; line.classList.add('is-gone'); line.textContent = ''; return; }
  if (!line.classList.contains('is-gone')) {
    if (now - roleAt > (text === line.textContent ? READ : text && !roles.has(text) ? 2500 : 1000)) line.classList.add('is-gone');
    return;
  }
  if (!text || roles.has(text)) return;
  roles.add(text);
  roleAt = now;
  line.textContent = text;
  line.classList.remove('is-gone', 'is-new');
  void line.offsetWidth; // start animasjonen på nytt
  line.classList.add('is-new');
}

const EVIL_SOUNDS = new Set(['warn', 'snap', 'slam', 'spring', 'flee', 'eat']);
const OLD_SOUNDS_HERE = new Set(['jump', 'land', 'key', 'button', 'door', 'fall', 'win']); // disse er som i verden 1, også på Nattmarkedet
let lastFrame = 0;
const lamp = { level: -1, cp: 0 };
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now(), dt = Math.min(250, now - lastFrame);
  lastFrame = now;
  animatePortraits(now / 1000);
  if (!session) return;
  const out = session.frame(now);
  if (shown?.phase === 'film') film.draw(session.film(now), { host: session.isHost, meId: session.id });
  if (out && !$('play').hidden && shown) {
    const evil = worldOf(out.view.level) === 2, market = !!LEVELS[out.view.level].market;
    audio.evil = evil; audio.market = market; // egen musikk og egne lyder
    audio.hotel = worldOf(out.view.level) === 4 ? out.view.level - LEVELS.findIndex((l) => l.world === 4) + 1 : 0; // én stemme til for hvert brett
    audio.sky = worldOf(out.view.level) === 5 ? out.view.level - LEVELS.findIndex((l) => l.world === 5) + 1 : 0; // melodien blir lengre for hvert brett
    audio.watch(out.view, session.isHost ? undefined : session.id); // hvem hoppet, og hva flytter seg?
    for (const e of out.events) {
      if (e.type === 'say') { if (evil && shown.phase === 'play') say(String(e.text).slice(0, 120)); continue; }
      const own = evil && (e.who || EVIL_SOUNDS.has(e.type));
      if (session.isHost || audio.sky || (audio.hotel ? session.hearsHotel(e, out.view) : own ? session.hearsEvil(e, out.view) : market && !OLD_SOUNDS_HERE.has(e.type) ? session.hearsMarket(e, out.view) : session.hears(e, out.view))) audio.play(e.type, e);
    }
    if (evil && out.view.level === lamp.level && out.view.cp > lamp.cp) audio.play('lykt'); // et nytt sjekkpunkt er tent
    lamp.level = out.view.level; lamp.cp = out.view.cp;
    $('skip').hidden = !session.enough;
    renderer.draw(session.isHost ? { ...out.view, events: out.events } : out.view, { t: now / 1000, meId: session.id, top: hintShown() ? hintEdge : 0 });
    showDeaths(out.view);
    watchHint(out.view, dt);
    if (market && shown.phase === 'play' && !turning() && !trouble) {
      showRole(roleLine(out.view, session.id), now);
      $('pad').classList.toggle('is-hidden', !!out.view.players.find((p) => p.id === session.id)?.fly); // på himmelen er det ingenting å styre
    }
    if (session.solo && shown.phase === 'play') {
      const mine = out.view.players.find((p) => p.id === session.id);
      if (mine?.done) swap(); // den ene er inne: da styrer du den andre
    }
  }
  if (!session.isHost && (shown?.phase === 'play' || shown?.phase === 'film') && (trouble === '' || trouble === 'silent')) {
    const silent = session.silence(now) > 2500 && !document.hidden;
    if (silent !== (trouble === 'silent')) setTrouble(silent ? 'silent' : '');
  }
}

// ---------------------------------------------------------------- start

const linked = normalizeCode(query.get('rom')).slice(0, 4);
startPicker(me.char);
startPage({ mine: () => me.char });
// Siden ble lastet på nytt midt i et spill (iPhone gjør det gjerne selv): rett inn igjen.
// Men er lenken en invitasjon til et annet rom, er det dit man vil.
const hosted = hostedBefore(), again = hosted && (linked.length !== 4 || linked === hosted.net.code);
if (hosted && !again) store.set(TAB, HOSTING, null);
invite(linked.length === 4 && !again ? linked : '');
go('start');
requestAnimationFrame(frame);
if (again) reopen(hosted);
else if (linked && linked === store.get(TAB, IN_ROOM) && me.name) join();
window.spilletErKlart = true; // se boot.js

// Bare for testene, som bruker ?peer= og en lokal tjener.
if (query.has('peer')) window.snackpark = { get session() { return session; }, get shown() { return shown; }, input, audio };
