// Rendert tools/icon.html mit Chrome zu PNG-Icons. Einmalig: npm install (puppeteer-core).
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const srv = http.createServer(async (q, r) => {
  try {
    const p = q.url.split('?')[0];
    const body = await readFile(path.join(ROOT, p));
    r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' });
    r.end(body);
  } catch { r.writeHead(404); r.end(); }
}).listen(0);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: path.join(process.env.TMPDIR || '/tmp', 'mj-icons') });
const page = await browser.newPage();
for (const size of [152, 167, 180, 192, 512, 1024]) {
  await page.goto(`http://127.0.0.1:${srv.address().port}/tools/icon.html?size=${size}`);
  await page.waitForFunction(() => document.title === 'ready');
  const data = await page.$eval('#c', (cv) => cv.toDataURL('image/png').split(',')[1]);
  await writeFile(path.join(ROOT, `icons/icon-${size}.png`), Buffer.from(data, 'base64'));
}
// Android-Variante mit Sicherheitsrand
await page.goto(`http://127.0.0.1:${srv.address().port}/tools/icon.html?size=512&maskable`);
await page.waitForFunction(() => document.title === 'ready');
const m = await page.$eval('#c', (cv) => cv.toDataURL('image/png').split(',')[1]);
await writeFile(path.join(ROOT, 'icons/icon-maskable-512.png'), Buffer.from(m, 'base64'));
await browser.close();
srv.close();
console.log('Icons erzeugt');
