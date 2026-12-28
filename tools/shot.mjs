// Bildschirmfotos im iPad-Querformat zum Prüfen der Oberfläche: node tools/shot.mjs [ausgabeordner]
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const OUT = path.resolve(process.argv[2] || path.join(process.env.TMPDIR || '/tmp', 'mahjong-shots'));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer(async (q, r) => {
  try {
    let p = q.url.split('?')[0];
    if (p.endsWith('/')) p += 'index.html';
    const body = await readFile(path.join(ROOT, p));
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'text/html' });
    r.end(body);
  } catch { r.writeHead(404); r.end(); }
}).listen(0);
await mkdir(OUT, { recursive: true });
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: path.join(process.env.TMPDIR || '/tmp', 'mj-shot') });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 2, hasTouch: false });
await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.goto(url);
await new Promise((r) => setTimeout(r, 600));
await page.screenshot({ path: path.join(OUT, 'shot-rules.png') });
await page.click('#rules button[value=ok]');
await new Promise((r) => setTimeout(r, 300));

// zwei passende freie Steine suchen und antippen
const tap = async (i) => {
  const p = await page.evaluate((i) => { const G = window.__G; const p = G.pos[i]; return { x: (p.x + G.m.w / 2) / G.dpr, y: (p.y + G.m.h / 2) / G.dpr }; }, i);
  const r = await page.evaluate(() => { const b = document.getElementById('fx').getBoundingClientRect(); return { x: b.left, y: b.top }; });
  await page.mouse.click(r.x + p.x, r.y + p.y);
};
const pairs = async () => page.evaluate(() => {
  const g = window.__game, s = g.state(), free = g.free();
  const grp = (f) => (f < 34 ? f : f < 38 ? 34 : 38);
  for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) if (grp(s.faces[free[a]]) === grp(s.faces[free[b]])) return [free[a], free[b]];
  return null;
});
for (let k = 0; k < 12; k++) {
  const pr = await pairs();
  if (!pr) break;
  await tap(pr[0]); await tap(pr[1]);
  await new Promise((r) => setTimeout(r, 60));
}
const pr = await pairs();
if (pr) await tap(pr[0]);
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: path.join(OUT, 'shot-game.png') });
await page.click('#btn-hint');
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: path.join(OUT, 'shot-hint.png') });
const closeDialogs = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close('cancel')));
await closeDialogs();
await page.click('#btn-new');
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: path.join(OUT, 'shot-new.png') });
await page.evaluate(() => document.querySelectorAll('#layout-list button')[2].click());
await page.screenshot({ path: path.join(OUT, 'shot-new.png') });
await page.click('#newgame button[value=start]');
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: path.join(OUT, 'shot-fortress.png') });
await page.click('#btn-scores');
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: path.join(OUT, 'shot-scores.png') });
await closeDialogs();
// Hochformat
await page.setViewport({ width: 768, height: 1024, deviceScaleFactor: 2 });
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: path.join(OUT, 'shot-portrait.png') });
// komplette Partie mit der Lösungssuche durchspielen
await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 2 });
await new Promise((r) => setTimeout(r, 400));
const moves = await page.evaluate(async () => {
  const m = await import('/src/logic.js');
  const g = window.__game, s = g.state();
  const r = m.solve(g.layout(), s.faces, s.present, 200000);
  return r.status === 'solved' ? r.moves : null;
});
if (!moves) errors.push('keine Lösung gefunden');
else for (const [a, b] of moves) { await tap(a); await tap(b); }
await new Promise((r) => setTimeout(r, 2200));
await page.screenshot({ path: path.join(OUT, 'shot-won.png') });
await closeDialogs();
await new Promise((r) => setTimeout(r, 300));
await closeDialogs();
await page.click('#btn-scores');
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: path.join(OUT, 'shot-scores2.png') });
console.log(errors.length ? 'Fehler:\n' + errors.join('\n') : 'keine Fehler');
await browser.close();
srv.close();
