// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

import './compat.js';
import { LAYOUTS, layoutById } from './layouts.js';
import {
  buildLayout, isFree, freeTiles, availableMoves, deal, reshuffle, solve, matches, remainingCount,
  formatTime, addTime, PENALTY, FLOWER, SEASON,
} from './logic.js';
import { tileSprite, shadowSprite, overlaySprite, tileMetrics, clearSprites, spriteCount, RATIO, DEPTH, loadChristianImages } from './render.js';
import { Sound } from './sound.js';

const STORE_KEY = 'mahjong.v1';
const built = {};
const getLayout = (id) => built[id] || (built[id] = buildLayout(layoutById(id)));

// ---------- Zustand ----------
function freshGame(prev, layoutId) {
  prev = prev || {};
  const id = layoutById(layoutId || prev.layout || 'turtle').id;
  const L = getLayout(id);
  const d = deal(L, Math.random);
  return {
    layout: id,
    faces: d.faces,
    present: new Array(L.n).fill(1),
    history: [],
    elapsed: 0, penalty: 0, hints: 0, shuffles: 0,
    won: false,
    records: prev.records || {},
    stats: prev.stats || { played: 0, won: 0, streak: 0, bestStreak: 0 },
    sound: prev.sound !== undefined ? prev.sound : true,
    // Abdunkeln blockierter Steine in Stufen 0–3 (früher nur an/aus)
    dimLevel: prev.dimLevel !== undefined ? prev.dimLevel : prev.dim === false ? 0 : 2,
    numbers: prev.numbers !== undefined ? prev.numbers : false,
    theme: prev.theme || 'classic',
    back: prev.back || 'red',
    rulesSeen: prev.rulesSeen || false,
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && s.layout && Array.isArray(s.faces) && Array.isArray(s.present)) {
      const L = getLayout(s.layout);
      if (L.id === s.layout && s.faces.length === L.n && s.present.length === L.n) return s;
      return freshGame(s);
    }
  } catch (e) { /* defekter Spielstand: neu beginnen */ }
  return freshGame();
}
const save = () => {
  // laufende Uhr mitspeichern, ohne sie anzuhalten
  const snap = clock.running ? Object.assign({}, state, { elapsed: clock.now() }) : state;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(snap)); } catch (e) { /* Speicher voll */ }
};

let state = load();
let L = getLayout(state.layout);
const sound = new Sound(() => state.sound);

// ---------- Uhr ----------
// Läuft erst ab dem ersten Antippen und hält an, sobald die App im Hintergrund ist oder ein Fenster offen ist.
const clock = {
  running: false, since: 0, timer: 0,
  now() { return state.elapsed + (this.running ? Date.now() - this.since : 0); },
  start() {
    if (this.running || state.won) return;
    state.started = true;
    this.running = true; this.since = Date.now();
    document.body.classList.remove('paused');
    this.timer = setInterval(showTime, 1000);
    showTime();
  },
  stop() {
    if (!this.running) return;
    state.elapsed = this.now();
    this.running = false;
    clearInterval(this.timer);
    document.body.classList.add('paused');
    showTime();
  },
};
const totalTime = () => clock.now() + state.penalty * 1000;
const $time = document.getElementById('time');
function showTime() {
  const t = formatTime(totalTime());
  if ($time.textContent !== t) $time.textContent = t;
}
// Im Hintergrund hält die Uhr an; sobald das Brett wieder zu sehen ist, läuft sie weiter.
// Fenster (Menü, Bestenliste, neues Spiel …) halten sie bewusst nicht an – sonst ließe sich in Ruhe überlegen.
const resumeClock = () => {
  const begun = state.started || state.elapsed > 0 || state.history.length > 0;
  if (begun && !state.won && !document.hidden) clock.start();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { clock.stop(); save(); } else resumeClock(); });
window.addEventListener('pagehide', () => { clock.stop(); save(); });

// ---------- DOM ----------
const stage = document.getElementById('stage');
const board = document.getElementById('board');
const bctx = board.getContext('2d');
const fx = document.getElementById('fx');
const fctx = fx.getContext('2d');
const $tiles = document.getElementById('tiles-left');
const $moves = document.getElementById('moves-left');
const $movesLbl = document.getElementById('moves-lbl');
const $best = document.getElementById('best');
const btnUndo = document.getElementById('btn-undo');

let G = null;          // Geometrie
let selected = -1;     // ausgewählter Stein
let anims = [];        // laufende Effekte auf der oberen Ebene
let particles = [];
let rafPending = false;

// ---------- Geometrie ----------
function layout() {
  const dpr = window.devicePixelRatio || 1;
  const W = stage.clientWidth, H = stage.clientHeight;
  if (!W || !H) return;
  for (const cv of [board, fx]) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  clearSprites();
  const pad = Math.max(14, Math.min(W, H) * 0.025);
  // tatsächliche Ausdehnung aller Steine (in Steinbreiten), samt Seitenflächen und Schatten –
  // so nutzt das Brett den Platz voll aus und sitzt optisch mittig
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y, z] of L.pos) {
    const px = x / 2 - z * DEPTH, py = (y / 2) * RATIO - z * DEPTH;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px + 1 + DEPTH * 2.6);
    y0 = Math.min(y0, py); y1 = Math.max(y1, py + RATIO + DEPTH * 3);
  }
  let w = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0));
  const wpx = Math.floor(w * dpr);  // Steinbreite in Gerätepixeln (ganzzahlig = scharf)
  const m = tileMetrics(wpx);
  const ox = Math.round((W * dpr - (x1 - x0) * wpx) / 2 - x0 * wpx);
  const oy = Math.round((H * dpr - (y1 - y0) * wpx) / 2 - y0 * wpx);
  const pos = L.pos.map(([x, y, z]) => ({
    x: Math.round(ox + (x * m.w) / 2 - z * m.d),
    y: Math.round(oy + (y * m.h) / 2 - z * m.d),
    z,
  }));
  G = { W, H, dpr, wpx, m, pos };
  // für automatisierte Tests (tools/shot.mjs)
  window.__G = G; window.__spriteCount = spriteCount;
  window.__game = { state: () => state, layout: () => L, free: () => freeTiles(L, state.present) };
  drawBoard();
  requestDraw();
}
if (window.ResizeObserver) new ResizeObserver(layout).observe(stage);
else {
  // ältere Safari-Versionen: auf Fenstergröße und Drehen reagieren
  const relayout = () => setTimeout(layout, 50);
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', relayout);
  setTimeout(layout, 0);
}

// ---------- Brett zeichnen ----------
// Das Brett wird nur neu gemalt, wenn sich etwas ändert (Auswahl, Paar weg, Mischen).
function drawBoard() {
  if (!G) return;
  const { m, pos, wpx } = G;
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.clearRect(0, 0, board.width, board.height);
  const free = new Array(L.n).fill(false);
  for (const i of freeTiles(L, state.present)) free[i] = true;
  const shadow = shadowSprite(wpx);
  const dim = overlaySprite('dim' + state.dimLevel, wpx), sel = overlaySprite('sel', wpx);
  let i = 0;
  while (i < L.n) {
    // je Ebene erst alle Schatten, dann die Steine
    const z = pos[i].z;
    let j = i;
    while (j < L.n && pos[j].z === z) j++;
    for (let k = i; k < j; k++) {
      if (!state.present[k]) continue;
      bctx.drawImage(shadow, pos[k].x - shadow.pad, pos[k].y - shadow.pad);
    }
    for (let k = i; k < j; k++) {
      if (!state.present[k]) continue;
      const p = pos[k];
      bctx.drawImage(tileSprite(state.faces[k], wpx, state.numbers, state.back, state.theme), p.x, p.y);
      if (k === selected) bctx.drawImage(sel, p.x, p.y);
      else if (state.dimLevel && !free[k]) bctx.drawImage(dim, p.x, p.y);
    }
    i = j;
  }
  updateInfo();
}

function updateInfo() {
  const left = remainingCount(state.present);
  $tiles.textContent = left;
  const n = availableMoves(L, state.faces, state.present).length;
  $moves.textContent = n;
  $movesLbl.textContent = state.deadEnd && n ? (n === 1 ? 'Paar · Sackgasse' : 'Paare · Sackgasse') : n === 1 ? 'Paar frei' : 'Paare frei';
  $moves.className = (n === 0 && left) || state.deadEnd ? 'warn' : '';
  $movesLbl.classList.toggle('warn', !!state.deadEnd);
  btnUndo.disabled = !state.history.length || state.won;
  const rec = state.records[state.layout];
  $best.textContent = rec && rec.length ? formatTime(rec[0].time) : '–';
  showTime();
}

// ---------- Effekte ----------
const ease = (t) => 1 - Math.pow(1 - t, 3);

function requestDraw() {
  if (!rafPending) { rafPending = true; requestAnimationFrame(drawFx); }
}

function drawFx() {
  rafPending = false;
  if (!G) return;
  const now = performance.now();
  anims = anims.filter((a) => now - a.start < a.dur);
  particles = particles.filter((p) => now - p.t0 < p.life);
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.clearRect(0, 0, fx.width, fx.height);
  for (const a of anims) a.draw(Math.min(1, Math.max(0, (now - a.start) / a.dur)));
  for (const p of particles) {
    const t = now - p.t0, k = t / p.life;
    fctx.globalAlpha = 1 - k;
    fctx.fillStyle = p.color;
    const s = p.size * (1 - k * 0.5);
    fctx.fillRect(p.x + p.vx * t - s / 2, p.y + p.vy * t + p.g * t * t - s / 2, s, s);
  }
  fctx.globalAlpha = 1;
  if (anims.length || particles.length) requestDraw();
}

// Paar verschwindet: hebt sich leicht, wird hell und blendet aus.
function animRemove(i, face) {
  const p = G.pos[i], m = G.m, spr = tileSprite(face, G.wpx, state.numbers, state.back, state.theme);
  const glow = overlaySprite('sel', G.wpx);
  anims.push({
    start: performance.now(), dur: 380,
    draw: (t) => {
      const e = ease(t), sc = 1 + 0.12 * e;
      const w = spr.width * sc, h = spr.height * sc;
      const x = p.x - (w - spr.width) / 2, y = p.y - (h - spr.height) / 2 - m.d * 2.2 * e;
      fctx.globalAlpha = 1 - t;
      fctx.drawImage(spr, x, y, w, h);
      fctx.globalAlpha = (1 - t) * 0.8;
      fctx.drawImage(glow, x, y, glow.width * sc, glow.height * sc);
      fctx.globalAlpha = 1;
    },
  });
  burst(p.x + m.w / 2, p.y + m.h / 2, 7);
}

function burst(x, y, n, spread) {
  const now = performance.now(), u = G.wpx / 60;
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, v = (0.05 + Math.random() * 0.16) * u * (spread || 1);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06 * u, g: 0.00012 * u, t0: now, life: 600 + Math.random() * 400,
      size: u * (2 + Math.random() * 3), color: Math.random() < 0.6 ? '#f6dc95' : (Math.random() < 0.5 ? '#e3bd67' : '#fff3d0'),
    });
  }
  requestDraw();
}

function animOverlay(i, kind, dur, pulses) {
  const p = G.pos[i], spr = overlaySprite(kind, G.wpx);
  anims.push({
    start: performance.now(), dur,
    draw: (t) => {
      fctx.globalAlpha = pulses ? 0.35 + 0.65 * Math.abs(Math.sin(t * Math.PI * pulses)) : 1 - t;
      fctx.drawImage(spr, p.x, p.y);
      fctx.globalAlpha = 1;
    },
  });
  requestDraw();
}

function showPenalty() {
  const el = document.getElementById('penalty-fx');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

// ---------- Eingabe ----------
function hitTest(clientX, clientY) {
  if (!G) return -1;
  const r = board.getBoundingClientRect();
  const x = (clientX - r.left) * G.dpr, y = (clientY - r.top) * G.dpr;
  const { w, h, d } = G.m;
  for (let i = L.n - 1; i >= 0; i--) {
    if (!state.present[i]) continue;
    const p = G.pos[i];
    if (x >= p.x && x <= p.x + w + d && y >= p.y && y <= p.y + h + d) return i;
  }
  return -1;
}

function onTap(clientX, clientY) {
  sound.unlock();
  if (state.won) return;
  const i = hitTest(clientX, clientY);
  if (i < 0) {
    if (selected >= 0) { selected = -1; drawBoard(); }
    return;
  }
  clock.start();
  if (!isFree(L, state.present, i)) {
    animOverlay(i, 'bad', 420);
    sound.blocked();
    return;
  }
  if (selected === i) { selected = -1; sound.deselect(); drawBoard(); return; }
  if (selected >= 0 && matches(state.faces[selected], state.faces[i])) return removePair(selected, i);
  selected = i;
  sound.select();
  drawBoard();
}

if (window.PointerEvent) {
  fx.addEventListener('pointerdown', (e) => { if (e.isPrimary !== false) onTap(e.clientX, e.clientY); });
} else {
  fx.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    onTap(t.clientX, t.clientY);
  }, { passive: false });
  fx.addEventListener('mousedown', (e) => onTap(e.clientX, e.clientY));
}

// ---------- Spielzüge ----------
function removePair(a, b) {
  state.history.push([a, b, state.faces[a], state.faces[b]]);
  state.present[a] = 0; state.present[b] = 0;
  selected = -1;
  animRemove(a, state.faces[a]);
  animRemove(b, state.faces[b]);
  sound.match(state.history.length);
  drawBoard();
  if (!remainingCount(state.present)) return win();
  save();
  if (!availableMoves(L, state.faces, state.present).length) setTimeout(() => showStuck(false), 650);
  else checkDeadEnd();
}

// Nach jedem Zug im Hintergrund prüfen, ob das Brett noch lösbar ist. Steht sicher fest, dass nicht,
// erscheint sofort die Frage „Zurück bis lösbar“ oder „Mischen“; die Uhr hält so lange an.
// Die Suche ist begrenzt, damit auf älteren iPads nichts ruckelt; „unbekannt“ löst keine Meldung aus.
let deadEndTimer = 0;
let stuckSnoozed = false; // Frage mit Esc weggeklickt: erst nach Rückgängig/Mischen wieder fragen
function checkDeadEnd() {
  clearTimeout(deadEndTimer);
  state.deadEnd = false;
  updateInfo();
  deadEndTimer = setTimeout(() => {
    if (state.won || !remainingCount(state.present)) return;
    if (solve(L, state.faces, state.present, 3000).status === 'unsolvable') {
      state.deadEnd = true; updateInfo();
      if (!stuckSnoozed) showStuck(true);
    }
  }, 400);
}

function undo() {
  if (!state.history.length || state.won) return;
  stuckSnoozed = false;
  const [a, b, fa, fb] = state.history.pop();
  state.present[a] = 1; state.present[b] = 1;
  state.faces[a] = fa; state.faces[b] = fb;
  selected = -1;
  sound.undo();
  drawBoard();
  animOverlay(a, 'sel', 450); animOverlay(b, 'sel', 450);
  save();
  checkDeadEnd();
}

// Nimmt so viele Züge zurück, bis das Brett wieder lösbar ist (kostenlos wie Rückgängig).
function undoToSolvable() {
  stuckSnoozed = false;
  let steps = 0;
  while (state.history.length) {
    const [a, b, fa, fb] = state.history.pop();
    state.present[a] = 1; state.present[b] = 1;
    state.faces[a] = fa; state.faces[b] = fb;
    steps++;
    const r = solve(L, state.faces, state.present, 12000);
    if (r.status === 'solved') break;
  }
  selected = -1;
  sound.undo();
  drawBoard();
  save();
  resumeClock();
  checkDeadEnd();
  return steps;
}

function hint() {
  if (state.won || !remainingCount(state.present)) return;
  sound.unlock();
  const r = solve(L, state.faces, state.present, 30000);
  let move = null;
  if (r.status === 'solved') move = r.moves[0];
  else if (r.status === 'unknown') move = availableMoves(L, state.faces, state.present)[0] || null;
  if (!move) return showStuck(r.status === 'unsolvable');
  clock.start();
  state.penalty += PENALTY; state.hints++;
  showPenalty(); showTime();
  selected = -1; drawBoard();
  sound.hint();
  animOverlay(move[0], 'hint', 2600, 3);
  animOverlay(move[1], 'hint', 2600, 3);
  save();
}

function doShuffle() {
  if (state.won || remainingCount(state.present) < 2) return;
  sound.unlock();
  clock.start();
  stuckSnoozed = false;
  const r = reshuffle(L, state.faces, state.present, Math.random);
  state.faces = r.faces;
  state.penalty += PENALTY; state.shuffles++;
  showPenalty();
  selected = -1;
  sound.shuffle();
  board.classList.add('fade');
  drawBoard();
  void board.offsetWidth;
  board.classList.remove('fade');
  save();
  checkDeadEnd();
}

btnUndo.addEventListener('click', undo);
document.getElementById('btn-hint').addEventListener('click', hint);
document.getElementById('btn-shuffle').addEventListener('click', doShuffle);

// ---------- Gewonnen ----------
let lastRank = 0;
function win() {
  clock.stop();
  state.won = true;
  const time = totalTime();
  const entry = { time, date: Date.now(), hints: state.hints, shuffles: state.shuffles };
  const res = addTime(state.records[state.layout], entry);
  state.records[state.layout] = res.list;
  state.lastEntry = res.rank ? entry.date : null;
  lastRank = res.rank;
  const st = state.stats;
  st.played++; st.won++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
  save();
  updateInfo();
  sound.win();
  // Goldregen über das Brett
  for (let k = 0; k < 14; k++) {
    setTimeout(() => burst(G.W * G.dpr * (0.15 + Math.random() * 0.7), G.H * G.dpr * (0.2 + Math.random() * 0.5), 18, 2.2), k * 90);
  }
  setTimeout(showWon, 1500);
}

const $won = document.getElementById('won');
function showWon() {
  if (!state.won) return; // inzwischen neues Spiel begonnen
  document.getElementById('final-time').textContent = formatTime(totalTime());
  const isRecord = lastRank === 1;
  document.getElementById('final-best').textContent = isRecord ? 'Neue Bestzeit!' : lastRank ? `Platz ${lastRank} der Bestenliste` : '';
  const extra = [];
  if (state.hints) extra.push(`${state.hints} ${state.hints === 1 ? 'Tipp' : 'Tipps'}`);
  if (state.shuffles) extra.push(`${state.shuffles}× gemischt`);
  document.getElementById('final-detail').textContent = `${L.name}${extra.length ? ' · ' + extra.join(' · ') : ''}`;
  $won.classList.toggle('record', isRecord);
  $won.returnValue = '';
  $won.showModal();
}
$won.addEventListener('close', () => {
  if ($won.returnValue === 'choose') return showNewGame();
  startGame(state.layout);
});

// ---------- Festgefahren ----------
const $stuck = document.getElementById('stuck');
function showStuck(unsolvable) {
  if (state.won || $stuck.open) return;
  clock.stop(); // Zeit läuft nicht weiter, solange die Frage offen ist
  sound.stuck();
  const none = !availableMoves(L, state.faces, state.present).length;
  document.querySelector('#stuck h2').textContent = none ? 'Keine Paare mehr' : 'Nicht mehr lösbar';
  document.getElementById('stuck-msg').textContent = none
    ? 'Es gibt keine zwei freien Steine mehr, die zusammenpassen.'
    : unsolvable ? 'So wie die Steine jetzt liegen, lässt sich das Brett nicht mehr ganz abräumen. Nimm ein paar Züge zurück oder mische.' : '';
  $stuck.returnValue = '';
  $stuck.showModal();
}
$stuck.addEventListener('close', () => {
  if ($stuck.returnValue === 'undo') undoToSolvable();
  else if ($stuck.returnValue === 'shuffle') doShuffle();
  else { stuckSnoozed = true; resumeClock(); } // mit Esc geschlossen: weiterspielen, Hinweis „Sackgasse“ bleibt
});

// ---------- Neues Spiel ----------
function startGame(id) {
  stuckSnoozed = false;
  const st = state.stats;
  if (!state.won && state.history.length) { st.played++; st.streak = 0; } // abgebrochene Partie
  clock.stop();
  state = freshGame(state, id);
  L = getLayout(state.layout);
  selected = -1; anims = []; particles = [];
  save();
  layout();
}

const $newgame = document.getElementById('newgame');
let previews = null;
function previewCanvas(def) {
  const Lx = getLayout(def.id);
  const cv = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  const CW = 180, CH = 110;
  cv.width = CW * dpr; cv.height = CH * dpr;
  const c = cv.getContext('2d');
  const unitsW = Lx.maxX / 2 + DEPTH * (Lx.maxZ + 1), unitsH = (Lx.maxY / 2) * RATIO + DEPTH * (Lx.maxZ + 1);
  const wpx = Math.floor(Math.min((CW * dpr) / unitsW, (CH * dpr) / unitsH));
  const m = tileMetrics(wpx);
  const ox = (CW * dpr - unitsW * wpx) / 2 + Lx.maxZ * m.d, oy = (CH * dpr - unitsH * wpx) / 2 + Lx.maxZ * m.d;
  const spr = tileSprite(-1, wpx, false, state.back, state.theme);
  for (const [x, y, z] of Lx.pos) c.drawImage(spr, Math.round(ox + (x * m.w) / 2 - z * m.d), Math.round(oy + (y * m.h) / 2 - z * m.d));
  return cv;
}
let chosenLayout = null;
function markChosen() {
  for (const def of LAYOUTS) previews[def.id].b.classList.toggle('current', def.id === chosenLayout);
}
function showNewGame() {
  const list = document.getElementById('layout-list');
  if (!previews) {
    previews = {};
    for (const def of LAYOUTS) {
      const b = document.createElement('button');
      b.type = 'button';
      const cv = previewCanvas(def);
      const name = document.createElement('span'); name.className = 'name'; name.textContent = def.name;
      const meta = document.createElement('span'); meta.className = 'meta';
      b.appendChild(cv); b.appendChild(name); b.appendChild(meta);
      // Antippen wählt nur aus; gestartet wird mit „Starten“
      b.addEventListener('click', () => { chosenLayout = def.id; markChosen(); });
      list.appendChild(b);
      previews[def.id] = { b, meta };
    }
  }
  for (const def of LAYOUTS) {
    const rec = state.records[def.id];
    previews[def.id].meta.textContent = `${getLayout(def.id).n} Steine · ${rec && rec.length ? 'Bestzeit ' + formatTime(rec[0].time) : 'noch ungelöst'}`;
  }
  chosenLayout = state.layout;
  markChosen();
  document.getElementById('newgame-note').style.display = !state.won && state.history.length ? '' : 'none';
  $newgame.returnValue = '';
  $newgame.showModal();
}
$newgame.addEventListener('close', () => {
  if ($newgame.returnValue === 'start' && chosenLayout) startGame(chosenLayout);
});
document.getElementById('btn-new').addEventListener('click', showNewGame);

// ---------- Bestenliste ----------
const $scores = document.getElementById('scores');
let scoreTab = null;
function renderScores() {
  const tabs = document.getElementById('score-tabs');
  tabs.innerHTML = '';
  for (const def of LAYOUTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = def.name;
    b.className = def.id === scoreTab ? 'on' : '';
    b.addEventListener('click', () => { scoreTab = def.id; renderScores(); });
    tabs.appendChild(b);
  }
  const ol = document.getElementById('score-list');
  ol.innerHTML = '';
  const list = state.records[scoreTab] || [];
  const dateFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  for (let i = 0; i < 10; i++) {
    const e = list[i];
    const li = document.createElement('li');
    if (e && state.lastEntry && e.date === state.lastEntry) li.className = 'latest';
    const rank = document.createElement('span'); rank.className = 'rank'; rank.textContent = i + 1;
    const pts = document.createElement('span'); pts.className = 'pts'; pts.textContent = e ? formatTime(e.time) : '–';
    if (e && (e.hints || e.shuffles)) {
      const ex = document.createElement('span'); ex.className = 'extra';
      const bits = [];
      if (e.hints) bits.push(`${e.hints} ${e.hints === 1 ? 'Tipp' : 'Tipps'}`);
      if (e.shuffles) bits.push(`${e.shuffles}× gemischt`);
      ex.textContent = bits.join(', ');
      pts.appendChild(ex);
    }
    const date = document.createElement('span'); date.className = 'date'; date.textContent = e ? dateFmt.format(e.date) : '';
    li.appendChild(rank); li.appendChild(pts); li.appendChild(date);
    ol.appendChild(li);
  }
  const st = state.stats;
  const rate = st.played ? Math.round((st.won / st.played) * 100) : 0;
  document.getElementById('stats').textContent =
    `Gespielt: ${st.played} · Gelöst: ${st.won} (${rate} %) · Serie: ${st.streak} · Beste Serie: ${st.bestStreak}`;
}
// Über dem HUD und aus Menü, „Neues Spiel“ und „Gelöst!“ heraus; liegt dann über dem Fenster
// und gibt es beim Schließen wieder frei.
function showScores() {
  scoreTab = ($newgame.open && chosenLayout) || state.layout; // in „Neues Spiel“ die gewählte Form zeigen
  renderScores();
  $scores.showModal();
}
document.getElementById('btn-scores').addEventListener('click', showScores);
for (const b of document.querySelectorAll('.open-scores')) b.addEventListener('click', showScores);

// ---------- Einstellungen & Regeln ----------
const $menu = document.getElementById('menu');
const $rules = document.getElementById('rules');
document.getElementById('btn-menu').addEventListener('click', () => {
  document.getElementById('sound-toggle').checked = state.sound;
  document.getElementById('dim-' + state.dimLevel).checked = true;
  document.getElementById('numbers-toggle').checked = state.numbers;
  resetArmed = false; $reset.textContent = 'Bestzeiten löschen';
  document.getElementById('back-' + (state.back || 'red')).checked = true;
  document.getElementById('theme-' + (state.theme || 'classic')).checked = true;
  updater.refreshVersion();
  $menu.returnValue = '';
  $menu.showModal();
});
$menu.addEventListener('close', () => {
  const v = $menu.returnValue;
  if (v === 'save' || v === 'rules') {
    state.sound = document.getElementById('sound-toggle').checked;
    state.dimLevel = +document.querySelector('input[name="dim"]:checked').value;
    const numbers = document.getElementById('numbers-toggle').checked;
    if (numbers !== state.numbers) { state.numbers = numbers; clearPreviews(); }
    const back = document.getElementById('back-jade').checked ? 'jade' : 'red';
    if (back !== state.back) { state.back = back; clearPreviews(); }
    const theme = document.getElementById('theme-christian').checked ? 'christian' : 'classic';
    if (theme !== state.theme) { state.theme = theme; clearPreviews(); useTheme(); }
    save();
    drawBoard();
  }
  if (v === 'rules') showRules();
});

// Bestzeiten löschen: erst nach zweitem Tippen
const $reset = document.getElementById('btn-reset');
let resetArmed = false;
$reset.addEventListener('click', (e) => {
  e.preventDefault();
  if (!resetArmed) { resetArmed = true; $reset.textContent = 'Wirklich löschen?'; return; }
  resetArmed = false;
  state.records = {};
  state.stats = { played: 0, won: 0, streak: 0, bestStreak: 0 };
  state.lastEntry = null;
  save(); updateInfo();
  $reset.textContent = 'Gelöscht';
});

let samplesDone = false;
// Christlicher Satz: Bilder nachladen, danach alle Steine neu zeichnen
function useTheme() {
  if (state.theme !== 'christian') return;
  loadChristianImages().then(() => { clearSprites(); clearPreviews(); drawBoard(); });
}
// Vorschaubilder neu erzeugen, wenn sich das Aussehen der Steine ändert
function clearPreviews() {
  previews = null; samplesDone = false;
  for (const id of ['layout-list', 'sample-free', 'sample-bonus']) document.getElementById(id).innerHTML = '';
}
function sampleImg(face) {
  const img = document.createElement('img');
  img.src = tileSprite(face, 120, state.numbers, state.back, state.theme).toDataURL();
  img.alt = '';
  return img;
}
const RULES_TEXT = {
  classic: {
    bonus: 'Alle <b>Blumen</b> (rosé) passen zueinander, ebenso alle <b>Jahreszeiten</b> (blau) – egal welches Bild.',
    tiles: 'Es gibt Punkte, Bambus und Zeichen von 1 bis 9, dazu die vier Winde (東 Ost, 南 Süd, 西 West, 北 Nord) und drei Drachen (中 rot, 發 grün, weiß).',
  },
  christian: {
    bonus: 'Alle <b>Pflanzen</b> (rosé: Lilie, Rose, Ölzweig, Weinrebe) passen zueinander, ebenso alle <b>Feste</b> des Kirchenjahrs (blau: Stern, Lamm, Flammen, Ähren).',
    tiles: 'Es gibt Fische, Brote und Kreuze von 1 bis 9, dazu die vier Evangelisten (Engel, Löwe, Stier, Adler) und drei Zeichen: IHS (rot), Jesus-Monogramm mit Krone (grün), Taube.',
  },
};
function showRules() {
  const t = RULES_TEXT[state.theme] || RULES_TEXT.classic;
  document.getElementById('rules-bonus').innerHTML = t.bonus;
  document.getElementById('rules-tiles').innerHTML = t.tiles;
  if (!samplesDone) {
    samplesDone = true;
    const free = document.getElementById('sample-free');
    [31, 31].forEach((f) => free.appendChild(sampleImg(f)));
    const sep = document.createElement('span'); sep.className = 'sep'; free.appendChild(sep);
    [3, 3].forEach((f) => free.appendChild(sampleImg(f)));
    const bonus = document.getElementById('sample-bonus');
    [FLOWER, FLOWER + 2].forEach((f) => bonus.appendChild(sampleImg(f)));
    const sep2 = document.createElement('span'); sep2.className = 'sep'; bonus.appendChild(sep2);
    [SEASON + 1, SEASON + 3].forEach((f) => bonus.appendChild(sampleImg(f)));
  }
  $rules.showModal();
}
$rules.addEventListener('close', () => { state.rulesSeen = true; save(); });
useTheme();
if (!state.rulesSeen) setTimeout(showRules, 300);

// iOS: Doppeltipp-Zoom und Pinch verhindern
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

document.body.classList.add('paused');
showTime();
resumeClock(); // angefangenes Spiel: Uhr läuft gleich weiter
if (state.won) setTimeout(showWon, 300);

// ---------- Offline & Updates ----------
const updater = createUpdater();

function createUpdater() {
  const $ver = document.getElementById('app-version');
  const $btn = document.getElementById('btn-update');
  const $msg = document.getElementById('update-msg');
  const canSW = 'serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].indexOf(location.hostname) >= 0);
  // updateViaCache 'all': Der Browser holt sw.js nicht bei jedem Start neu.
  const ready = canSW ? navigator.serviceWorker.register('sw.js', { updateViaCache: 'all' }).then(() => navigator.serviceWorker.ready) : null;

  async function ask(type) {
    if (!ready) return { status: 'unsupported' };
    const reg = await ready;
    return new Promise((resolve) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = (e) => resolve(e.data);
      reg.active.postMessage({ type }, [ch.port2]);
      setTimeout(() => resolve({ status: 'timeout' }), 30000);
    });
  }

  async function refreshVersion() {
    try {
      const v = await (await fetch('version.json')).json();
      $ver.textContent = `Version ${v.version}`;
    } catch (e) { $ver.textContent = 'Version unbekannt'; }
  }

  $btn.addEventListener('click', async (e) => {
    e.preventDefault();
    if ($btn.dataset.reload) return location.reload();
    $btn.disabled = true;
    $msg.textContent = 'Suche nach Updates …';
    const r = await ask('update');
    $btn.disabled = false;
    if (r.status === 'updated') {
      $msg.textContent = `Version ${r.version} ist installiert.`;
      $btn.textContent = 'Jetzt neu starten';
      $btn.dataset.reload = '1';
    } else if (r.status === 'current') $msg.textContent = 'Du hast bereits die neueste Version.';
    else if (r.status === 'offline') $msg.textContent = 'Keine Internetverbindung.';
    else if (r.status === 'unsupported') $msg.textContent = 'Updates gehen nur in der installierten App.';
    else $msg.textContent = 'Update fehlgeschlagen, bitte später erneut versuchen.';
  });

  return { refreshVersion };
}
