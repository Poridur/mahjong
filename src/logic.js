// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Spielregeln: freie Steine, Paare, lösbares Austeilen, Mischen, Lösungssuche, Bestenliste.
// Bewusst ohne neuere Sprachmittel (?. ??), damit es auch auf iOS 12 läuft.

import { layoutPositions } from './layouts.js';

// ---------- Steine ----------
// 0–8 Punkte 1–9 · 9–17 Bambus 1–9 · 18–26 Zeichen 1–9 · 27–30 Winde O S W N
// 31–33 Drachen rot, grün, weiß · 34–37 Blumen · 38–41 Jahreszeiten
export const FACE_COUNT = 42;
export const FLOWER = 34;
export const SEASON = 38;
export const group = (f) => (f < FLOWER ? f : f < SEASON ? FLOWER : SEASON);
export const matches = (a, b) => group(a) === group(b);
export const TOP_N = 10;
export const PENALTY = 30; // Sekunden für Tipp und Mischen

// ---------- Zufall (mit Startwert, damit Tests wiederholbar sind) ----------
export function rngFrom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

// ---------- Anordnung ----------
// Positionen werden in Zeichenreihenfolge sortiert (Ebene, dann links→rechts, oben→unten);
// der Index eines Steins ist damit auch seine Zeichenreihenfolge.
export function buildLayout(def) {
  const pos = layoutPositions(def).sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]);
  const n = pos.length;
  const above = [], left = [], right = [], blocks = [];
  for (let i = 0; i < n; i++) { above.push([]); left.push([]); right.push([]); blocks.push([]); }
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos[i];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const [x2, y2, z2] = pos[j];
      if (Math.abs(y - y2) >= 2) continue;
      if (z2 > z && Math.abs(x - x2) < 2) { above[i].push(j); blocks[j].push(i); }
      if (z2 === z && x2 === x - 2) { left[i].push(j); blocks[j].push(i); }
      if (z2 === z && x2 === x + 2) { right[i].push(j); blocks[j].push(i); }
    }
  }
  // covers[i]: alle Steine, die i direkt oder indirekt von oben blockiert
  const covers = [];
  for (let i = 0; i < n; i++) covers.push(null);
  const coverOf = (i) => {
    if (covers[i]) return covers[i];
    const set = new Set();
    for (let j = 0; j < n; j++) if (above[j].indexOf(i) >= 0) { set.add(j); coverOf(j).forEach((k) => set.add(k)); }
    return (covers[i] = set);
  };
  for (let i = n - 1; i >= 0; i--) coverOf(i);
  let maxX = 0, maxY = 0, maxZ = 0;
  for (const [x, y, z] of pos) { maxX = Math.max(maxX, x + 2); maxY = Math.max(maxY, y + 2); maxZ = Math.max(maxZ, z); }
  return { id: def.id, name: def.name, pos, n, above, left, right, blocks, covers, maxX, maxY, maxZ };
}

const anyPresent = (list, present) => {
  for (let k = 0; k < list.length; k++) if (present[list[k]]) return true;
  return false;
};

// Frei: nichts liegt (auch nur teilweise) darauf, und links oder rechts ist frei.
export function isFree(L, present, i) {
  if (!present[i] || anyPresent(L.above[i], present)) return false;
  return !anyPresent(L.left[i], present) || !anyPresent(L.right[i], present);
}

export function freeTiles(L, present) {
  const out = [];
  for (let i = 0; i < L.n; i++) if (isFree(L, present, i)) out.push(i);
  return out;
}

// Alle möglichen Paare aus freien Steinen.
export function availableMoves(L, faces, present) {
  const byGroup = {};
  for (const i of freeTiles(L, present)) {
    const g = group(faces[i]);
    (byGroup[g] = byGroup[g] || []).push(i);
  }
  const moves = [];
  for (const g in byGroup) {
    const l = byGroup[g];
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) moves.push([l[a], l[b]]);
  }
  return moves;
}

export const remainingCount = (present) => present.reduce((s, v) => s + (v ? 1 : 0), 0);

// ---------- Lösbares Austeilen ----------
// Rückwärts: Es werden so lange zufällig zwei gerade freie Plätze entfernt, bis das Brett leer ist.
// Diese Reihenfolge ist eine gültige Lösung; erst danach bekommen die Plätze paarweise ihre Steine.
export function removalOrder(L, startPresent, rng, tries) {
  for (let t = 0; t < (tries || 200); t++) {
    const p = startPresent.slice();
    let left = remainingCount(p);
    const order = [];
    while (left > 0) {
      const free = freeTiles(L, p);
      if (free.length < 2) break;
      // Bevorzugt Steine weiter oben: so bleiben am Ende keine Türme übrig, die sich gegenseitig blockieren.
      const pick = (exclude) => {
        let best = -1, bestScore = -1;
        for (let k = 0; k < 3; k++) {
          const c = free[Math.floor(rng() * free.length)];
          if (c === exclude) continue;
          const s = L.pos[c][2] + rng();
          if (s > bestScore) { best = c; bestScore = s; }
        }
        return best >= 0 ? best : free.find((c) => c !== exclude);
      };
      const a = pick(-1), b = pick(a);
      p[a] = 0; p[b] = 0; left -= 2;
      order.push([a, b]);
    }
    if (left === 0) return order;
  }
  return null;
}

// Alle 72 Paare eines vollständigen Satzes. Blumen und Jahreszeiten passen innerhalb ihrer Gruppe.
export function pairPool(rng) {
  const pairs = [];
  for (let f = 0; f < FLOWER; f++) { pairs.push([f, f]); pairs.push([f, f]); }
  for (const base of [FLOWER, SEASON]) {
    const g = shuffle([base, base + 1, base + 2, base + 3], rng);
    pairs.push([g[0], g[1]], [g[2], g[3]]);
  }
  return shuffle(pairs, rng);
}

// Verteilt Paare auf die Lösungsreihenfolge. Gleiche Steine sollen nicht übereinander liegen:
// sonst kann der untere unerreichbar werden, sobald seine beiden Geschwister abgeräumt sind.
function assignPairs(L, order, pairs, rng) {
  const conflicts = (byGroup, g, i) => {
    const l = byGroup[g];
    if (!l) return false;
    for (const j of l) if (L.covers[i].has(j) || L.covers[j].has(i)) return true;
    return false;
  };
  let best = null, bestBad = Infinity;
  for (let t = 0; t < 40 && bestBad > 0; t++) {
    const pool = shuffle(pairs.slice(), rng);
    const faces = {}, byGroup = {};
    let bad = 0;
    for (const [a, b] of order) {
      let k = pool.findIndex(([f]) => !conflicts(byGroup, group(f), a) && !conflicts(byGroup, group(f), b));
      if (k < 0) { k = 0; bad++; }
      const [fa, fb] = pool.splice(k, 1)[0];
      faces[a] = fa; faces[b] = fb;
      const g = group(fa);
      (byGroup[g] = byGroup[g] || []).push(a, b);
    }
    if (bad < bestBad) { best = faces; bestBad = bad; }
  }
  return best;
}

// Spielt wie ein vernünftiger Mensch: sichere Paare zuerst (alle übrigen Steine der Gruppe liegen frei),
// sonst das Paar, das am meisten andere Steine freigibt. Ergebnis: true, wenn das Brett leer wird.
export function sensiblePlayerSolves(L, faces, present, rng) {
  const p = present.slice();
  const remain = {};
  for (let i = 0; i < L.n; i++) if (p[i]) { const g = group(faces[i]); remain[g] = (remain[g] || 0) + 1; }
  let left = remainingCount(p);
  while (left > 0) {
    const free = freeTiles(L, p);
    const byGroup = {};
    for (const i of free) { const g = group(faces[i]); (byGroup[g] = byGroup[g] || []).push(i); }
    let best = null, bestScore = -1;
    for (const g in byGroup) {
      const l = byGroup[g];
      if (l.length < 2) continue;
      const safe = remain[g] === l.length ? 1000 : 0;
      for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
        const sc = safe + L.blocks[l[a]].length + L.blocks[l[b]].length + rng();
        if (sc > bestScore) { bestScore = sc; best = [l[a], l[b], g]; }
      }
    }
    if (!best) return false;
    p[best[0]] = 0; p[best[1]] = 0; remain[best[2]] -= 2; left -= 2;
  }
  return true;
}

function rawDeal(L, rng) {
  const present = new Array(L.n).fill(1);
  const order = removalOrder(L, present, rng, 500);
  if (!order) throw new Error('Anordnung lässt sich nicht lösbar austeilen: ' + L.id);
  const pool = pairPool(rng).slice(0, order.length);
  const map = assignPairs(L, order, pool, rng);
  const faces = new Array(L.n).fill(-1);
  for (const i in map) faces[i] = map[i];
  return { faces, order };
}

// Mehrere Durchläufe mit anderen Entscheidungen bei Gleichstand müssen alle aufgehen.
function robust(L, faces, present, rng) {
  for (let k = 0; k < 4; k++) if (!sensiblePlayerSolves(L, faces, present, rng)) return false;
  return true;
}

// Lösbar ausgeteilt – und so, dass man auch mit vernünftigem Spiel (nicht nur auf einem einzigen Weg) durchkommt.
export function deal(L, rng) {
  const present = new Array(L.n).fill(1);
  let d = null;
  for (let t = 0; t < 150; t++) {
    d = rawDeal(L, rng);
    if (robust(L, d.faces, present, rng)) return d;
  }
  return d;
}

// Mischen der verbliebenen Steine – wieder so, dass es eine Lösung gibt.
export function reshuffle(L, faces, present, rng) {
  const idx = [];
  for (let i = 0; i < L.n; i++) if (present[i]) idx.push(i);
  // verbliebene Steine paarweise nach Gruppe ordnen
  const byGroup = {};
  for (const i of idx) { const g = group(faces[i]); (byGroup[g] = byGroup[g] || []).push(faces[i]); }
  const pairs = [];
  for (const g in byGroup) {
    const l = shuffle(byGroup[g], rng);
    for (let k = 0; k + 1 < l.length; k += 2) pairs.push([l[k], l[k + 1]]);
  }
  let found = null;
  for (let t = 0; t < 25; t++) {
    const order = removalOrder(L, present, rng, 300);
    if (!order || order.length !== pairs.length) break;
    const out = faces.slice();
    const map = assignPairs(L, order, pairs, rng);
    for (const i in map) out[i] = map[i];
    found = out;
    if (robust(L, out, present, rng)) break;
  }
  if (found) return { faces: found, solvable: true };
  const out = faces.slice();
  // Notfall (z. B. nur noch zwei übereinanderliegende Steine): einfach zufällig verteilen.
  const rest = shuffle(idx.map((i) => faces[i]), rng);
  idx.forEach((i, k) => { out[i] = rest[k]; });
  return { faces: out, solvable: false };
}

// ---------- Lösungssuche (für Tipps) ----------
// Tiefensuche mit sicheren Zügen zuerst. Ergebnis: 'solved' mit Zugfolge, 'unsolvable' oder 'unknown' (Budget erschöpft).
// Mehrere kurze Anläufe mit leicht zufälliger Reihenfolge finden Lösungen deutlich schneller als ein langer.
export function solve(L, faces, present, budget) {
  budget = budget || 20000;
  const rng = rngFrom(12345);
  const slice = Math.max(500, Math.floor(budget / 8));
  for (let used = 0, k = 0; used < budget; used += slice, k++) {
    const r = solveOnce(L, faces, present, Math.min(slice, budget - used), k ? rng : null);
    if (r.status !== 'unknown') return r;
  }
  return { status: 'unknown' };
}

function solveOnce(L, faces, present, budget, rng) {
  const p = present.slice();
  const remain = new Array(FACE_COUNT).fill(0);
  let left = 0;
  for (let i = 0; i < L.n; i++) if (p[i]) { remain[group(faces[i])]++; left++; }
  const seen = new Set();
  const path = [];
  let nodes = 0, aborted = false;

  function candidates() {
    const byGroup = {};
    for (let i = 0; i < L.n; i++) {
      if (!isFree(L, p, i)) continue;
      const g = group(faces[i]);
      (byGroup[g] = byGroup[g] || []).push(i);
    }
    const list = [];
    for (const g in byGroup) {
      const l = byGroup[g];
      if (l.length < 2) continue;
      // Sind alle restlichen Steine dieser Gruppe frei, ist das Abräumen immer richtig.
      if (remain[g] === l.length) return [[l[0], l[1]]];
      for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) list.push([l[a], l[b]]);
    }
    const weight = (i) => L.blocks[i].length * 2 + L.pos[i][2] + L.covers[i].size * 0.5;
    const w = list.map((m) => weight(m[0]) + weight(m[1]) + (rng ? rng() * 6 : 0));
    const idx = list.map((_, k) => k).sort((a, b) => w[b] - w[a]);
    return idx.map((k) => list[k]);
    return list;
  }

  // Ausweglos, wenn von einer Gruppe nur noch zwei Steine übrig sind und einer auf dem anderen liegt.
  function dead() {
    const last = {};
    for (let i = 0; i < L.n; i++) {
      if (!p[i]) continue;
      const g = group(faces[i]);
      if (remain[g] !== 2) continue;
      if (last[g] === undefined) last[g] = i;
      else if (L.covers[i].has(last[g]) || L.covers[last[g]].has(i)) return true;
    }
    return false;
  }

  function rec() {
    if (left === 0) return true;
    if (++nodes > budget) { aborted = true; return false; }
    const key = p.join('');
    if (seen.has(key)) return false;
    seen.add(key);
    if (dead()) return false;
    for (const m of candidates()) {
      const g = group(faces[m[0]]);
      p[m[0]] = 0; p[m[1]] = 0; remain[g] -= 2; left -= 2; path.push(m);
      if (rec()) return true;
      p[m[0]] = 1; p[m[1]] = 1; remain[g] += 2; left += 2; path.pop();
      if (aborted) return false;
    }
    return false;
  }

  if (rec()) return { status: 'solved', moves: path.slice() };
  return { status: aborted ? 'unknown' : 'unsolvable' };
}

// ---------- Zeit & Bestenliste ----------
export function formatTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const two = (v) => (v < 10 ? '0' : '') + v;
  return h ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}

// Liste aufsteigend nach Zeit, höchstens TOP_N Einträge. rank = Platz (1…) oder 0, wenn nicht drin.
export function addTime(list, entry) {
  const next = (list || []).concat([entry]).sort((a, b) => a.time - b.time || a.date - b.date);
  const rank = next.indexOf(entry) + 1;
  return { list: next.slice(0, TOP_N), rank: rank <= TOP_N ? rank : 0 };
}
