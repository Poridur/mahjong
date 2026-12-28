import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, layoutById } from '../src/layouts.js';
import {
  buildLayout, isFree, freeTiles, availableMoves, deal, reshuffle, solve, group, matches,
  rngFrom, formatTime, addTime, TOP_N, FLOWER, SEASON, remainingCount, sensiblePlayerSolves,
} from '../src/logic.js';

const turtle = buildLayout(layoutById('turtle'));

test('Schildkröte hat 144 Steine in 5 Ebenen (87/36/16/4/1)', () => {
  assert.equal(turtle.n, 144);
  const per = [0, 0, 0, 0, 0];
  for (const p of turtle.pos) per[p[2]]++;
  assert.deepEqual(per, [87, 36, 16, 4, 1]);
});

test('alle Anordnungen: gerade Anzahl, höchstens 144, keine Überlappung, alles getragen', () => {
  for (const def of LAYOUTS) {
    const L = buildLayout(def);
    assert.equal(L.n % 2, 0, def.id);
    assert.ok(L.n <= 144 && L.n >= 100, `${def.id}: ${L.n}`);
    for (let i = 0; i < L.n; i++) {
      const [x, y, z] = L.pos[i];
      for (let j = i + 1; j < L.n; j++) {
        const [x2, y2, z2] = L.pos[j];
        assert.ok(!(z === z2 && Math.abs(x - x2) < 2 && Math.abs(y - y2) < 2), `${def.id}: Überlappung ${i}/${j}`);
      }
      if (z > 0) {
        const below = L.pos.some(([x2, y2, z2]) => z2 === z - 1 && Math.abs(x - x2) < 2 && Math.abs(y - y2) < 2);
        assert.ok(below, `${def.id}: Stein ${x},${y},${z} schwebt`);
      }
    }
  }
});

test('Freie Steine: Schildkröte zu Beginn – Spitze, die drei Randsteine und Reihenenden', () => {
  const present = new Array(turtle.n).fill(1);
  const free = freeTiles(turtle, present).map((i) => turtle.pos[i].join(','));
  assert.ok(free.includes('13,7,4'), 'Spitze');
  assert.ok(free.includes('0,7,0'), 'linker Randstein');
  assert.ok(free.includes('28,7,0'), 'rechter Randstein');
  assert.ok(!free.includes('26,7,0'), 'innerer rechter Randstein ist blockiert');
  assert.ok(!free.includes('2,6,0'), 'Reihenende neben dem linken Randstein ist blockiert');
  assert.ok(free.includes('2,0,0'), 'Ende der obersten Reihe');
  assert.ok(!free.includes('12,6,3'), 'unter der Spitze');
  assert.equal(free.length, 35);
});

test('Blumen und Jahreszeiten passen innerhalb ihrer Gruppe', () => {
  assert.ok(matches(FLOWER, FLOWER + 3));
  assert.ok(matches(SEASON + 1, SEASON + 2));
  assert.ok(!matches(FLOWER, SEASON));
  assert.ok(matches(5, 5));
  assert.ok(!matches(5, 6));
});

function checkSolution(L, faces, present, order) {
  const p = present.slice();
  for (const [a, b] of order) {
    assert.ok(isFree(L, p, a) && isFree(L, p, b), 'Paar muss frei sein');
    assert.ok(matches(faces[a], faces[b]), 'Paar muss passen');
    p[a] = 0; p[b] = 0;
  }
  assert.equal(remainingCount(p), 0);
}

test('Austeilen ist immer lösbar und nutzt einen echten Satz Steine', () => {
  for (const def of LAYOUTS) {
    const L = buildLayout(def);
    for (let seed = 1; seed <= 25; seed++) {
      const { faces, order } = deal(L, rngFrom(seed * 7919 + L.n));
      checkSolution(L, faces, new Array(L.n).fill(1), order);
      const count = {};
      for (const f of faces) { assert.ok(f >= 0 && f < 42); count[f] = (count[f] || 0) + 1; }
      for (const f in count) assert.ok(count[f] <= (f >= FLOWER ? 1 : 4), `${def.id}: Stein ${f} zu oft`);
    }
  }
});

test('Lösungssuche findet bei frisch ausgeteilten Spielen fast immer eine Lösung', () => {
  let solved = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { faces } = deal(turtle, rngFrom(seed));
    const present = new Array(turtle.n).fill(1);
    const r = solve(turtle, faces, present, 20000);
    assert.notEqual(r.status, 'unsolvable');
    if (r.status === 'solved') { solved++; checkSolution(turtle, faces, present, r.moves); }
  }
  assert.ok(solved >= 18, `nur ${solved}/20 gelöst`);
});

test('Lösungssuche erkennt eine ausweglose Lage', () => {
  // zwei gleiche Steine übereinander, sonst nichts
  const L = buildLayout({ id: 't', name: 't', layers: [{ z: 0, dx: 0, dy: 0, rows: ['X'] }, { z: 1, dx: 0, dy: 0, rows: ['X'] }] });
  assert.equal(solve(L, [3, 3], [1, 1]).status, 'unsolvable');
  assert.deepEqual(availableMoves(L, [3, 3], [1, 1]), []);
});

test('Mischen behält die Steine, bleibt lösbar und lässt entfernte Plätze leer', () => {
  const rng = rngFrom(42);
  const { faces, order } = deal(turtle, rng);
  const present = new Array(turtle.n).fill(1);
  for (const [a, b] of order.slice(0, 20)) { present[a] = 0; present[b] = 0; }
  const r = reshuffle(turtle, faces, present, rng);
  assert.ok(r.solvable);
  const before = [], after = [];
  for (let i = 0; i < turtle.n; i++) {
    if (present[i]) { before.push(faces[i]); after.push(r.faces[i]); } else assert.equal(r.faces[i], faces[i]);
  }
  assert.deepEqual(before.map(group).sort((x, y) => x - y), after.map(group).sort((x, y) => x - y));
  const s = solve(turtle, r.faces, present, 20000);
  assert.notEqual(s.status, 'unsolvable');
});

test('Zeitformat', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65400), '1:05');
  assert.equal(formatTime(3600000 + 61000), '1:01:01');
});

test('Bestenliste: schnellste Zeit zuerst, höchstens zehn', () => {
  let list = [];
  for (let i = 0; i < 12; i++) list = addTime(list, { time: 100000 + i * 1000, date: i }).list;
  assert.equal(list.length, TOP_N);
  const r = addTime(list, { time: 50000, date: 99 });
  assert.equal(r.rank, 1);
  assert.equal(r.list[0].time, 50000);
  assert.equal(addTime(list, { time: 999999, date: 100 }).rank, 0);
});

test('gleiche Steine liegen nie übereinander', () => {
  for (const def of LAYOUTS) {
    const L = buildLayout(def);
    for (let seed = 1; seed <= 10; seed++) {
      const { faces } = deal(L, rngFrom(seed * 13 + L.n));
      for (let i = 0; i < L.n; i++) for (const j of L.covers[i]) assert.notEqual(group(faces[i]), group(faces[j]), `${def.id}: ${i} über ${j}`);
    }
  }
});

test('ausgeteilte Spiele gehen auch mit vernünftigem Spiel auf', () => {
  for (const def of LAYOUTS) {
    const L = buildLayout(def);
    let ok = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { faces } = deal(L, rngFrom(seed * 101));
      if (sensiblePlayerSolves(L, faces, new Array(L.n).fill(1), rngFrom(seed + 5000))) ok++;
    }
    assert.ok(ok >= 14, `${def.id}: nur ${ok}/20`);
  }
});
