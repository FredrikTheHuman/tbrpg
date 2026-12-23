// Byggeklosser for skjermene: figurbilder, spillerliste, figurvelger, dødslister, beskjeder og spørsmål.
// Navn kommer fra andre folk, så all tekst settes med textContent.
import { CHARS, drawPortrait } from './sprites.js';
import { LEVELS } from './levels.js';
import { topCause, causeLabel, evilTitles, hotelTitles } from './causes.js';
import { danceStep, portraitPose } from './flair.js';
import { kindTitles } from './deeds.js';
import { skyTitles } from './deeds5.js';

export const $ = (id) => document.getElementById(id);
export const MAX = 10;
export const times = (n) => (n === 1 ? '1 gang' : `${n} ganger`);

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------- valg av brett, gruppert etter verden ----------
export const WORLDS = { 1: 'Snack Park', 2: 'Det onde kjøkkenet', 3: 'Nattmarkedet', 4: 'Hotell Bare Hyggelig', 5: 'Over skyene' };
export const worldOf = (level) => LEVELS[level]?.world || 1;
export function fillLevels(select, chosen = 0) {
  const groups = Object.entries(WORLDS).map(([nr, name]) => {
    const g = el('optgroup');
    g.label = `Verden ${nr}: ${name}`;
    LEVELS.forEach((L, i) => worldOf(i) === Number(nr) && g.append(new Option(`Brett ${i + 1}: ${L.name}`, i)));
    return g;
  });
  select.replaceChildren(...groups.filter((g) => g.children.length));
  select.value = String(chosen);
}

// ---------- figurbilder. De som er på skjermen, puster, blunker og hopper litt ----------
// walk: går på stedet. dance: danser med de andre, tallet er hvor høyt. live: blunker, ser på fingeren og kan juble (se flair.js)
const pics = new Map(); // canvas -> { char, opts, cheer }
export function portrait(canvas, char, opts = {}) {
  if (!canvas.dataset.sized) {
    const px = Math.round(Math.max(64, Math.min(256, (opts.size || 48) * Math.min(2.5, devicePixelRatio || 1))));
    canvas.width = canvas.height = px;
    canvas.dataset.sized = '1';
  }
  pics.set(canvas, { cheer: pics.get(canvas)?.cheer, char, opts });
  drawPortrait(canvas, char, { t: 1, ...opts });
  return canvas;
}
export const cheer = (canvas, wait = 0) => { const p = pics.get(canvas); if (p) p.cheer = performance.now() / 1000 + wait; };
export const setDance = (canvas, high) => { const p = pics.get(canvas); if (p) p.opts = { ...p.opts, dance: high }; };
let turn = 0;
export function animatePortraits(t) {
  if (++turn % 2) return;
  let i = 0;
  const playing = document.body.classList.contains('is-playing');
  for (const [c, p] of pics) {
    const { char, opts } = p;
    if (!c.isConnected) { pics.delete(c); continue; }
    if (!opts.dance && (playing || !opts.walk && !opts.live) || !c.offsetParent) continue;
    if (!opts.dance) {
      const q = portraitPose(p, c, t, opts.walk);
      if (!q) continue;
      c.style.transform = q.lift || q.tilt ? `translateY(${q.lift.toFixed(1)}%) rotate(${q.tilt.toFixed(1)}deg)` : '';
      drawPortrait(c, char, { ...opts, t, ...(opts.walk && { moving: true, face: 1 }), ...q.draw });
      continue;
    }
    const s = danceStep(t, i++ % 12, 12), high = (opts.dance === true ? 0.3 : opts.dance) * 100;
    c.style.transform = `translate(${(s.dx * high).toFixed(1)}%, ${(s.dy * high).toFixed(1)}%) rotate(${s.rot.toFixed(3)}rad) scaleX(${s.turn.toFixed(2)})`;
    drawPortrait(c, char, { ...opts, t: t + i * 0.3, face: s.face, air: s.air, squash: s.squash, mien: s.mien });
  }
}

// ---------- figurvelger ----------
export function buildPicker(root, onPick) {
  const buttons = CHARS.map((ch) => {
    const b = el('button', 'pick');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    const pic = el('canvas', 'pick__pic');
    b.append(pic, el('span', 'pick__name', ch.label || ch.name));
    b.setAttribute('aria-label', ch.name);
    b.addEventListener('click', () => onPick(ch.id));
    portrait(pic, ch.id, { size: 92 });
    root.append(b);
    return { b, pic, id: ch.id };
  });
  root.addEventListener('keydown', (e) => { // piltaster flytter mellom figurene
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = buttons.findIndex((x) => x.b === document.activeElement);
    for (let i = 1; i <= buttons.length; i++) {
      const next = buttons[(at + step * i + buttons.length * 2) % buttons.length];
      if (!next.b.disabled) { next.b.focus(); break; }
    }
  });
  let was = null;
  // taken: Map figur -> navnet på den som har den
  return (mine, taken = new Map()) => {
    for (const { b, pic, id } of buttons) {
      const by = taken.get(id), selected = id === mine;
      b.classList.toggle('is-selected', selected);
      b.classList.toggle('is-taken', by !== undefined);
      b.setAttribute('aria-checked', selected);
      b.disabled = by !== undefined;
      b.querySelector('.pick__by')?.remove();
      if (by !== undefined) b.append(el('span', 'pick__by', by));
      portrait(pic, id, { size: 92, walk: selected, live: true });
      if (selected && was !== null && was !== mine) cheer(pic); // ble valgt nå
    }
    was = mine;
  };
}

// ---------- spillerne i rommet ----------
let here = new Map(), glad = new Map(); // hvem som sto på lista sist, og når de gledet seg
export function showPlayers(root, players, meId, hostId) {
  const now = performance.now() / 1000, more = here.size > 0 && players.some((p) => !here.has(p.id)), known = here;
  players.forEach((p, i) => { if (more || known.has(p.id) && known.get(p.id) !== p.char) glad.set(p.id, now + (known.has(p.id) && more ? 0.12 + i * 0.05 : 0.02)); }); // noen kom: alle jubler. Noen byttet: den ene
  here = new Map(players.map((p) => [p.id, p.char]));
  root.replaceChildren(...players.map((p) => {
    const li = el('li', 'player' + (p.id === meId ? ' player--me' : '') + (more && !known.has(p.id) ? ' is-new' : '')), pic = portrait(el('canvas', 'player__pic'), p.char, { live: true });
    li.append(pic, el('span', 'player__name', p.name));
    if (glad.has(p.id)) cheer(pic, glad.get(p.id) - now);
    if (p.id === hostId) li.append(el('span', 'badge', 'Vert'));
    return li;
  }));
  if (players.length < MAX) root.append(el('li', 'player player--empty', players.length < 2 ? 'Venter …' : `Plass til ${MAX - players.length} til`));
}

// ---------- hvem har dødd mest ----------
const MIDDLE = ['Fondueeksperten', 'Prøvesmakeren', 'Stupetårnets stolthet', 'Modig, men klissete', 'Sjokolade til albuene', 'Litt sjokolade på tærne', 'Stødig som en risball', 'Bare en smakebit', 'Nesten helt ren'];

// Flest først. Likt antall gir samme tittel, og flest/færrest merkes bare når det faktisk er forskjell.
export function rank(players) {
  const here = players.filter((p) => p.on !== false).sort((a, b) => b.deaths - a.deaths);
  const gone = players.filter((p) => p.on === false && p.deaths > 0).sort((a, b) => b.deaths - a.deaths);
  const most = here[0]?.deaths ?? 0, least = here[here.length - 1]?.deaths ?? 0, differ = most > least;
  const values = [...new Set(here.map((p) => p.deaths))];
  const title = (p) => {
    if (!differ) return most ? 'Broderlig delt' : 'Tørrskodd hele veien';
    if (p.deaths === most) return 'Sjokoladedykkeren';
    if (p.deaths === least) return least ? 'Tørrest på beina' : 'Tørrskodd hele veien';
    return MIDDLE[Math.min(values.indexOf(p.deaths) - 1, MIDDLE.length - 1)];
  };
  return [
    ...here.map((p) => ({ ...p, most: differ && p.deaths === most, least: differ && p.deaths === least, title: title(p) })),
    ...gone.map((p) => ({ ...p, gone: true, title: 'Måtte gå litt før' })),
  ];
}

// onPick: gjør navnene på de andre til knapper (verten kan gi noen en pause)
// market: verden 3. Da handler titlene om hva hver enkelt gjorde for de andre (p.did)
// sky: verden 5. Titlene etter det man gjorde mest av (p.did5)
// hotel: verden 4. Titlene etter hva man overnattet av (p.by4)
// count: tallet til høyre. Over skyene dør ingen, og en rad med nuller sier ingenting
// evil: verden 2. Da står det også hva hver enkelt har dødd mest av: p.by i romtilstanden, p.top i bildene
export function showBoard(root, players, meId, { here = false, titles = false, onPick = null, evil = false, market = false, hotel = false, sky = false, count = true } = {}) {
  const evilNames = titles && (evil || market || hotel || sky) ? (evil ? evilTitles : hotel ? hotelTitles : sky ? skyTitles : kindTitles)(players.filter((p) => p.on !== false)) : null;
  root.classList.toggle('board--why', evil && !titles);
  root.replaceChildren(...rank(players).map((p) => {
    const li = el('li', 'board__row');
    li.dataset.id = p.id;
    li.classList.toggle('is-me', p.id === meId);
    li.classList.toggle('is-most', !!p.most);
    li.classList.toggle('is-least', !!p.least);
    li.classList.toggle('is-away', !!p.gone);
    const name = el('span', 'board__name');
    if (onPick && p.id !== meId && !p.gone) {
      const b = el('button', 'board__pick', p.name);
      b.type = 'button';
      b.addEventListener('click', (e) => { e.stopPropagation(); onPick(p); });
      name.append(b);
    } else name.append(p.name);
    if (titles) name.append(el('small', '', evilNames?.get(p.id) ?? p.title));
    else if (evil) { const why = causeLabel(p.top ?? topCause(p.by)); name.append(el('small', '', why ? `mest ${why}` : 'ingenting ennå')); }
    const pic = portrait(el('canvas', 'board__pic'), p.char, { size: 54, dance: titles && !p.gone && 0.2, choco: titles && !!p.most && !hotel, halo: titles && !!p.least });
    li.append(pic, name);
    if (here && p.here > 0) li.append(el('span', 'board__add', `+${p.here}`));
    if (count) {
      const n = el('b', 'board__n', String(p.deaths));
      n.setAttribute('aria-label', `dødd ${times(p.deaths)}`);
      li.append(n);
    }
    return li;
  }));
}

// ---------- dansende figurer: først de som spiller, så resten ----------
export function showParade(root, first = []) {
  const order = [...new Set([...first, 0, 5, 8, 6, 4, 9, 1, 11, 2, 10, 7, 3])];
  root.replaceChildren(...order.map((id) => portrait(el('canvas'), id, { size: 96, dance: 0.38 })));
}

// ---------- korte beskjeder ----------
let toastTimer = 0;
export function toast(text, ms = 2800) {
  $('toast').textContent = text;
  $('toast').classList.remove('is-gone');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.add('is-gone'), ms);
}

// ---------- høyttaleren i verden 2. Teksten kommer fra verten og har navn i seg, så bare textContent ----------
let sayTimer = 0;
export function say(text) {
  const line = $('say');
  line.textContent = text;
  line.classList.remove('is-gone', 'is-new');
  void line.offsetWidth; // start animasjonen på nytt
  line.classList.add('is-new');
  clearTimeout(sayTimer);
  sayTimer = setTimeout(hush, 3400);
}
export function hush() {
  clearTimeout(sayTimer);
  $('say').classList.add('is-gone');
}

// ---------- spørsmål. Løses med true, false, eller null hvis noe annet tok over. ----------
// other: en tredje knapp, som løses med 'other'. levels: vis valg av brett med dette valgt, les det med askedLevel()
let answer = null;
export function ask({ title, text, yes, no = '', link = '', other = '', levels = null }) {
  answer?.(null);
  $('ask-title').textContent = title;
  $('ask-text').textContent = text;
  $('ask-yes').textContent = yes;
  $('ask-no').textContent = no;
  $('ask-no').hidden = !no;
  $('ask-other').textContent = other;
  $('ask-other').hidden = !other;
  $('ask-level').hidden = levels === null;
  if (levels !== null) fillLevels($('ask-level'), levels);
  $('ask-link').hidden = !link;
  $('ask-link').value = link;
  $('ask').hidden = false;
  if (link) { $('ask-link').focus(); $('ask-link').select(); }
  return new Promise((resolve) => {
    answer = (value) => { answer = null; $('ask').hidden = true; resolve(value); };
  });
}
export const askOpen = () => !!answer;
export const askedLevel = () => Number($('ask-level').value) || 0;
export const closeAsk = (value = null) => answer?.(value);
$('ask-yes').addEventListener('click', () => closeAsk(true));
$('ask-no').addEventListener('click', () => closeAsk(false));
$('ask-other').addEventListener('click', () => closeAsk('other'));
$('ask').addEventListener('click', (e) => e.target === $('ask') && closeAsk(false));
