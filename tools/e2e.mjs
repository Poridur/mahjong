// Ende-zu-Ende-Prüfung im iPad-Querformat (braucht Google Chrome und npm install): node tools/e2e.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer(async (q, r) => {
  try {
    let p = q.url.split('?')[0];
    if (p.endsWith('/')) p += 'index.html';
    const body = await readFile(path.join(ROOT, p));
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'text/html' });
    r.end(body);
  } catch { r.writeHead(404); r.end(); }
}).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: path.join(process.env.TMPDIR || '/tmp', 'mj-e2e') });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 2 });

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? '✔' : '✖'} ${msg}`); if (!ok) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const st = () => page.evaluate(() => {
  const s = window.__game.state();
  return { left: s.present.filter(Boolean).length, hist: s.history.length, penalty: s.penalty, won: s.won, layout: s.layout,
    time: document.getElementById('time').textContent, paused: document.body.classList.contains('paused') };
});
const secs = (t) => t.split(':').reduce((a, v) => a * 60 + +v, 0);
const tap = async (i) => {
  const p = await page.evaluate((i) => {
    const G = window.__G, p = G.pos[i], b = document.getElementById('fx').getBoundingClientRect();
    return { x: b.left + (p.x + G.m.w / 2) / G.dpr, y: b.top + (p.y + G.m.h / 2) / G.dpr };
  }, i);
  await page.mouse.click(p.x, p.y);
};
const pair = () => page.evaluate(() => {
  const g = window.__game, s = g.state(), free = g.free();
  const grp = (f) => (f < 34 ? f : f < 38 ? 34 : 38);
  for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) if (grp(s.faces[free[a]]) === grp(s.faces[free[b]])) return [free[a], free[b]];
  return null;
});
const openDialog = () => page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? d.id : null; });
const closeDialog = (value) => page.evaluate((v) => { const d = document.querySelector('dialog[open]'); if (d) d.close(v); }, value);

await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.goto(url);
await wait(500);
check(await openDialog() === 'rules', 'Regeln erscheinen beim ersten Start');
await closeDialog('ok');

// Uhr
let s = await st();
check(s.paused && s.time === '0:00', 'Uhr steht vor dem ersten Zug');
let pr = await pair(); await tap(pr[0]); await tap(pr[1]);
s = await st();
check(s.hist === 1 && s.left === 142, 'Paar wird abgeräumt');
check(!s.paused, 'Uhr läuft nach dem ersten Zug');

await page.click('#btn-new'); await wait(2300);
check(await openDialog() === 'newgame', 'Fenster „Neues Spiel“ geht auf');
await closeDialog('cancel'); await wait(100);
s = await st();
check(!s.paused && secs(s.time) >= 2, `Uhr läuft im Fenster „Neues Spiel“ weiter (${s.time})`);
check(s.layout === 'turtle' && s.hist === 1, 'Abbrechen lässt das Spiel unverändert');

await page.click('#btn-menu'); await wait(1200); await closeDialog('cancel');
await page.click('#btn-scores'); await wait(1200); await closeDialog('close');
const t1 = secs((await st()).time);
check(t1 >= 4, `Uhr läuft auch bei Menü und Bestenliste weiter (${t1} s)`);

// Hintergrund
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
await wait(1500);
s = await st();
check(s.paused && secs(s.time) <= t1 + 1, 'Im Hintergrund hält die Uhr an');
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
await wait(100);
check(!(await st()).paused, 'Zurück im Vordergrund läuft sie sofort weiter');

// Rückgängig, Tipp, Mischen
await page.click('#btn-undo');
s = await st();
check(s.hist === 0 && s.left === 144, 'Rückgängig legt das Paar zurück');
const before = secs((await st()).time);
await page.click('#btn-hint'); await wait(100);
s = await st();
check(s.penalty === 30 && secs(s.time) >= before + 30, 'Tipp kostet 30 s');
await page.click('#btn-shuffle'); await wait(100);
s = await st();
check(s.penalty === 60 && s.left === 144, 'Mischen kostet 30 s und behält alle Steine');

// Neu laden: Spielstand bleibt, Uhr läuft weiter
pr = await pair(); await tap(pr[0]); await tap(pr[1]);
const tBefore = secs((await st()).time);
await page.reload(); await wait(600);
s = await st();
check(s.hist === 1 && s.penalty === 60, 'Spielstand bleibt nach Neuladen erhalten');
check(!s.paused && secs(s.time) >= tBefore, `Uhr läuft nach Neuladen weiter (${s.time})`);

// Festfahren: beliebige Paare nehmen; sobald das Brett nicht mehr lösbar ist, muss die Frage sofort kommen
let stuckSeen = false;
for (let k = 0; k < 80; k++) {
  pr = await pair();
  if (!pr) break;
  await tap(pr[0]); await tap(pr[1]);
  await wait(30);
  if (await openDialog() === 'stuck') break;
  if (!(k % 4)) { await wait(700); if (await openDialog() === 'stuck') break; }
}
await wait(900);
if ((await st()).left > 0) {
  stuckSeen = await openDialog() === 'stuck';
  check(stuckSeen, 'Bei Sackgasse erscheint sofort „Zurück bis lösbar / Mischen“');
  const tStuck = (await st()).time; await wait(1500);
  s = await st();
  check(s.paused && s.time === tStuck, 'Uhr steht, solange die Frage offen ist');
  const leftBefore = s.left;
  await page.click('#stuck button[value=undo]'); await wait(300);
  check(!(await st()).paused, 'Nach „Zurück bis lösbar“ läuft die Uhr weiter');
  const solvable = await page.evaluate(async () => {
    const m = await import('/src/logic.js');
    const g = window.__game, s = g.state();
    return m.solve(g.layout(), s.faces, s.present, 100000).status;
  });
  check((await st()).left > leftBefore && solvable === 'solved', '„Zurück bis lösbar“ führt in eine lösbare Lage');
} else {
  console.log('· Zufallsspiel ging auf – Festfahren nicht geprüft');
  await wait(1200); await closeDialog('choose'); await wait(200); await closeDialog('cancel');
}

// Neues Spiel: Auswahl, erst „Starten“ beginnt
await page.click('#btn-new'); await wait(300);
await page.evaluate(() => document.querySelectorAll('#layout-list button')[1].click());
check(await openDialog() === 'newgame', 'Antippen einer Form startet noch nicht');
await page.click('#newgame button[value=start]'); await wait(400);
s = await st();
check(s.layout === 'pyramid' && s.hist === 0 && s.time === '0:00' && s.paused, '„Starten“ beginnt die gewählte Form mit stehender Uhr');

// Komplette Partie lösen
const moves = await page.evaluate(async () => {
  const m = await import('/src/logic.js');
  const g = window.__game, s = g.state();
  const r = m.solve(g.layout(), s.faces, s.present, 200000);
  return r.status === 'solved' ? r.moves : null;
});
check(!!moves, 'Neues Spiel ist lösbar');
if (moves) {
  for (const [a, b] of moves) { await tap(a); await tap(b); }
  await wait(2000);
  s = await st();
  check(s.won && await openDialog() === 'won', 'Gelöst-Fenster erscheint');
  const rec = await page.evaluate(() => window.__game.state().records.pyramid);
  check(rec && rec.length === 1, 'Zeit steht in der Bestenliste');
  const tWon = s.time; await wait(1500);
  check((await st()).time === tWon, 'Uhr steht nach dem Lösen');
}

check(!errors.length, `keine Skriptfehler${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
srv.close();
console.log(failed ? `${failed} Prüfung(en) fehlgeschlagen` : 'Alle Prüfungen bestanden');
process.exit(failed ? 1 : 0);
