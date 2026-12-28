// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Christlicher Motiv-Satz im Stil der Neugotik nach gemeinfreien Originaltafeln (Pugin, Audsley, Geldart):
// klare Flächen in Lapis, Zinnober und Grün, jede Fläche mit feiner Goldkontur.
// Gleiche Steinlogik wie beim klassischen Satz (Gesicht 0–41), nur andere Bilder:
//   Fische 1–9 (statt Punkte), Brote 1–9 (statt Bambus), Kreuze 1–9 (statt Zeichen),
//   vier Evangelisten (statt Winde), IHS · Jesus-Monogramm mit Krone · Taube (statt Drachen),
//   Lilie, Rose, Ölzweig, Weinrebe (Blumen) und Stern, Lamm, Flammen, Ähren (Kirchenjahr statt Jahreszeiten).

import { INK, RED, GREEN, NUM, BROWN, TAU, rr, ellipse, dot, ring, leafPath } from './paint.js';

const GILT = '#b0802a';    // Goldkontur
const GOLD = '#e2bd62';    // Goldfläche
const PALE = '#f4e7c6';    // helles Feld im Vierpass
const BREAD = '#b8762f';   // Kruste
const RYE = '#7e3a1c';     // dunkles Brot (Akzent)
const CRUMB = '#e8c27a';   // Krume
const SKIN = '#f3dfc2';
const WHITE = '#fffaf0';
const OLIVE = '#5f7d43';
const GRAPE = '#5e2f6e';

export const CHRISTIAN_CORNER = ['Mt', 'Mk', 'Lk', 'Jo'];

// Figuren als Bilder (mit der lokalen Bild-KI im selben neugotischen Stil erzeugt, freigestellt).
// Bis sie geladen sind, zeichnen wir die Vektor-Fassung.
const PICS = { 31: 'ihs', 32: 'ihcstar', 27: 'angel', 28: 'lion', 29: 'ox', 30: 'eagle', 33: 'dove', 34: 'lily', 35: 'rose', 36: 'olive', 37: 'vine', 38: 'star', 39: 'lamb', 40: 'flames', 41: 'wheat' };
const EXTRA = ['fish', 'fishred', 'loaf', 'loafred']; // Bausteine der Zahlensteine
const IMG = {};
let loading = null;
export function loadChristianImages() {
  if (!loading) {
    const base = new URL('../assets/christian/', import.meta.url);
    loading = Promise.all(Object.values(PICS).concat(EXTRA).map((name) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { IMG[name] = img; resolve(); };
      img.onerror = () => resolve(); // fehlt ein Bild, bleibt die Vektor-Fassung
      img.src = new URL(name + '.png', base).href;
    })));
  }
  return loading;
}

// Bild mittig in ein Feld einpassen
function pic(c, img, x0, y0, x1, y1) {
  const s = Math.min((x1 - x0) / img.width, (y1 - y0) / img.height);
  const w = img.width * s, h = img.height * s;
  c.drawImage(img, x0 + (x1 - x0 - w) / 2, y0 + (y1 - y0 - h) / 2, w, h);
}
const NAMES = ['MATTHÄUS', 'MARKUS', 'LUKAS', 'JOHANNES'];

// ---------- Werkzeuge ----------
// Fläche füllen und mit Gold (oder einer anderen Linie) einfassen; line === null: ohne Kontur.
function paint(c, fill, line, lw) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line !== null) { c.strokeStyle = line || GILT; c.lineWidth = lw || 1; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}

// Weiche Kurve durch Punkte (Catmull-Rom) – für Umrisse von Figuren.
function smooth(c, pts, closed = true) {
  const n = pts.length;
  const P = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) c.closePath();
}

// rechts zeichnen und gespiegelt links wiederholen
function both(c, fn) {
  fn();
  c.save(); c.translate(100, 0); c.scale(-1, 1); fn(); c.restore();
}

function line(c, pts, col, lw) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}

function diamond(c, x, y, r, col) {
  c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = col; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
}

// gesperrte Versalien (Beschriftung wie auf Paramenten)
function spaced(c, s, x, y, size, col, gap) {
  c.font = `600 ${size}px ${NUM}`; c.fillStyle = col; c.textBaseline = 'middle'; c.textAlign = 'left';
  const chars = [...s], widths = chars.map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let px = x - total / 2;
  chars.forEach((ch, i) => { c.fillText(ch, px, y); px += widths[i] + gap; });
}

// Balken mit ausgestellten Enden (wie gotische Versalien)
function bar(c, x1, y1, x2, y2, w, flare) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  c.beginPath();
  c.moveTo(x1 + nx * flare, y1 + ny * flare);
  c.quadraticCurveTo(mx + nx * w * 0.6, my + ny * w * 0.6, x2 + nx * flare, y2 + ny * flare);
  c.lineTo(x2 - nx * flare, y2 - ny * flare);
  c.quadraticCurveTo(mx - nx * w * 0.6, my - ny * w * 0.6, x1 - nx * flare, y1 - ny * flare);
  c.closePath();
}

// ---------- Rahmen ----------
// Vierpass mit übereck gestelltem Quadrat
function quatrefoil(c, cx, cy) {
  const a = 14.5, r = 20.5;
  const t = (Math.SQRT2 * a + Math.sqrt(4 * r * r - 2 * a * a)) / 2; // äußerer Schnittpunkt zweier Pässe
  const path = (rr) => {
    c.beginPath();
    for (let k = 0; k < 4; k++) {
      const ang = k * Math.PI / 2 - Math.PI / 2, lx = cx + Math.cos(ang) * a, ly = cy + Math.sin(ang) * a;
      const n1 = ang - Math.PI / 4, n2 = ang + Math.PI / 4;
      const p1 = [cx + Math.cos(n1) * t, cy + Math.sin(n1) * t], p2 = [cx + Math.cos(n2) * t, cy + Math.sin(n2) * t];
      const a1 = Math.atan2(p1[1] - ly, p1[0] - lx), a2 = Math.atan2(p2[1] - ly, p2[0] - lx);
      c.arc(lx, ly, rr, a1, a2 < a1 ? a2 + TAU : a2);
    }
    c.closePath();
  };
  // Spitzen des Quadrats zwischen den Pässen
  for (let k = 0; k < 4; k++) {
    const ang = k * Math.PI / 2 - Math.PI / 4, px = cx + Math.cos(ang) * (t + 7), py = cy + Math.sin(ang) * (t + 7);
    const b1 = ang + Math.PI / 2;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(cx + Math.cos(ang) * (t - 3) + Math.cos(b1) * 7, cy + Math.sin(ang) * (t - 3) + Math.sin(b1) * 7);
    c.lineTo(cx + Math.cos(ang) * (t - 3) - Math.cos(b1) * 7, cy + Math.sin(ang) * (t - 3) - Math.sin(b1) * 7);
    c.closePath(); paint(c, RED, GILT, 0.9);
  }
  path(r); paint(c, PALE, GILT, 1.4);
  path(r - 2.6); paint(c, null, GILT, 0.55);
}

// Spitzbogen für Blumen und Feste
function arch(c, col, tint) {
  const draw = (inset) => {
    const x0 = 9 + inset, x1 = 91 - inset, R = 58 - inset, y0 = 62, bot = 120 - inset;
    const ay = y0 - Math.sqrt(R * R - (x0 + R - 50) ** 2);
    c.beginPath();
    c.moveTo(x0, bot);
    c.lineTo(x0, y0);
    c.arc(x0 + R, y0, R, Math.PI, Math.atan2(ay - y0, 50 - (x0 + R)) + TAU);
    c.arc(x1 - R, y0, R, Math.atan2(ay - y0, 50 - (x1 - R)), 0);
    c.lineTo(x1, bot);
    c.closePath();
  };
  draw(0); paint(c, tint, col, 2.2);
  draw(3); paint(c, null, col, 0.7);
}

// ---------- Fisch ----------
function fish(c, x, y, L, col) {
  const hh = L * 0.2, nose = x + L * 0.5, tx = x - L * 0.25, lw = Math.max(0.55, L * 0.024);
  // Schwanz
  c.beginPath();
  c.moveTo(tx + L * 0.08, y);
  c.quadraticCurveTo(x - L * 0.38, y - hh * 0.4, x - L * 0.5, y - hh * 1.15);
  c.quadraticCurveTo(x - L * 0.4, y, x - L * 0.5, y + hh * 1.15);
  c.quadraticCurveTo(x - L * 0.38, y + hh * 0.4, tx + L * 0.08, y);
  paint(c, col, GILT, lw);
  // Körper
  c.beginPath();
  c.moveTo(nose, y);
  c.bezierCurveTo(nose - L * 0.18, y - hh * 1.45, tx + L * 0.12, y - hh * 1.35, tx, y);
  c.bezierCurveTo(tx + L * 0.12, y + hh * 1.35, nose - L * 0.18, y + hh * 1.45, nose, y);
  paint(c, col, GILT, lw);
  // Kiemenbogen, Schuppen, Auge
  c.beginPath(); c.arc(nose - L * 0.05, y, hh * 0.95, Math.PI * 0.7, Math.PI * 1.3);
  paint(c, null, GILT, lw * 0.9);
  c.beginPath();
  for (const t of [0.0, 0.13]) for (const dy of [-0.38, 0.38]) {
    const sx = x - L * t, sy = y + hh * dy, rr = hh * 0.38 * Math.SQRT2;
    c.moveTo(sx + Math.cos(-Math.PI / 4) * rr, sy + Math.sin(-Math.PI / 4) * rr); c.arc(sx, sy, rr, -Math.PI / 4, Math.PI / 4);
  }
  paint(c, null, GILT, lw * 0.75);
  dot(c, nose - L * 0.15, y - hh * 0.22, L * 0.045, WHITE);
  dot(c, nose - L * 0.15, y - hh * 0.22, L * 0.02, '#1a1a1a');
}

// ---------- Brot ----------
function loaf(c, x, y, r, crust) {
  const lw = Math.max(0.55, r * 0.07);
  c.beginPath(); c.arc(x, y, r, 0, TAU); paint(c, crust, GILT, lw);
  c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); paint(c, CRUMB, GILT, lw * 0.7);
  // Kreuzkerbe in acht Feldern
  c.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    c.moveTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72);
    c.lineTo(x - Math.cos(a) * r * 0.72, y - Math.sin(a) * r * 0.72);
  }
  paint(c, null, crust, lw);
  c.beginPath(); c.arc(x, y, r * 0.16, 0, TAU); paint(c, crust, GILT, lw * 0.6);
}

// ---------- Flamme ----------
function flameShape(c, x, y, h, w) {
  c.beginPath();
  c.moveTo(x, y - h);
  c.bezierCurveTo(x + w * 0.25, y - h * 0.55, x + w, y - h * 0.38, x + w * 0.6, y - h * 0.04);
  c.quadraticCurveTo(x, y + h * 0.14, x - w * 0.6, y - h * 0.04);
  c.bezierCurveTo(x - w, y - h * 0.38, x - w * 0.25, y - h * 0.55, x, y - h);
  c.closePath();
}


// ---------- Evangelisten: geflügelte Häupter im Vierpass ----------
function wings(c, col, light) {
  both(c, () => {
    const base = [59, 70];
    for (const [a, len] of [[-1.2, 33], [-0.92, 32], [-0.64, 29], [-0.36, 25], [-0.08, 20]]) {
      leafPath(c, base[0], base[1], a, 3, len, 3.3); paint(c, col, GILT, 0.8);
    }
    smooth(c, [[55, 60], [62, 50], [71, 44], [75, 49], [72, 60], [63, 70], [57, 71]]);
    paint(c, light, GILT, 0.9);
    c.beginPath();
    for (const [x, y] of [[62, 56], [67, 52], [66, 61], [71, 56.5]]) { c.moveTo(x + 2.4, y); c.arc(x, y, 2.4, 0, Math.PI); }
    paint(c, null, GILT, 0.6);
  });
}

function halo(c, y) {
  c.beginPath(); c.arc(50, y, 17, 0, TAU); paint(c, GOLD, GILT, 1);
  c.beginPath(); c.arc(50, y, 14.5, 0, TAU); paint(c, null, GILT, 0.5);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; dot(c, 50 + Math.cos(a) * 15.8, y + Math.sin(a) * 15.8, 0.55, GILT); }
}

function angelHead(c) {
  smooth(c, [[36, 92], [37, 80], [42, 72], [50, 70], [58, 72], [63, 80], [64, 92]]);
  paint(c, RED, GILT, 1);
  c.beginPath(); c.moveTo(43.5, 72.5); c.quadraticCurveTo(50, 78, 56.5, 72.5); paint(c, null, GOLD, 1.6);
  c.beginPath(); c.rect(47, 63, 6, 8); paint(c, SKIN, null);
  ellipse(c, 50, 56, 8, 10, 0); paint(c, SKIN, GILT, 0.9);
  smooth(c, [[41.5, 60], [41, 50], [45, 44.5], [50, 43], [55, 44.5], [59, 50], [58.5, 60], [57, 53.5], [53, 50.5], [50, 51.5], [47, 50.5], [43, 53.5]]);
  paint(c, '#8a5a24', GILT, 0.8);
  c.beginPath(); for (const x of [44, 48, 52, 56]) { c.moveTo(x, 46.5); c.quadraticCurveTo(x + 1.5, 49, x, 51); } paint(c, null, GOLD, 0.5);
  line(c, [[45.2, 55.2], [48, 54.8]], BROWN, 0.6); line(c, [[52, 54.8], [54.8, 55.2]], BROWN, 0.6);
  dot(c, 46.8, 57, 0.75, BROWN); dot(c, 53.2, 57, 0.75, BROWN);
  line(c, [[50, 57], [49.3, 60.4], [50.6, 60.8]], '#a0704a', 0.5);
  line(c, [[48.4, 63], [51.6, 63]], '#b04040', 0.7);
}

function lionHead(c) {
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU - Math.PI / 2;
    leafPath(c, 50, 57, a, 8, k % 2 ? 17 : 20, 4.4); paint(c, k % 2 ? '#c8902e' : GOLD, BROWN, 0.6);
  }
  for (const s of [-1, 1]) { dot(c, 50 + s * 8.5, 45.5, 3.2, '#c8902e'); ring(c, 50 + s * 8.5, 45.5, 3.2, 0.6, BROWN); }
  smooth(c, [[41, 51], [44, 45.5], [50, 44.5], [56, 45.5], [59, 51], [58, 58], [55, 64], [50, 67], [45, 64], [42, 58]]);
  paint(c, '#e6b860', BROWN, 0.8);
  ellipse(c, 50, 62, 6, 4.2, 0); paint(c, '#f2d08a', BROWN, 0.5);
  for (const s of [-1, 1]) {
    smooth(c, [[50 + s * 2.6, 54], [50 + s * 4.6, 52.8], [50 + s * 6.4, 53.6], [50 + s * 4.6, 54.8]]); paint(c, WHITE, BROWN, 0.5);
    dot(c, 50 + s * 4.6, 53.8, 0.7, '#1a1a1a');
    line(c, [[50 + s * 2.4, 51.6], [50 + s * 6.8, 50.8]], BROWN, 0.8);
  }
  c.beginPath(); c.moveTo(47.6, 58.4); c.lineTo(52.4, 58.4); c.lineTo(50, 61.2); c.closePath(); paint(c, BROWN, null);
  line(c, [[50, 61.2], [50, 63]], BROWN, 0.6);
  c.beginPath(); c.moveTo(46, 63.4); c.quadraticCurveTo(48, 65.4, 50, 63); c.quadraticCurveTo(52, 65.4, 54, 63.4); paint(c, null, BROWN, 0.6);
}

function oxHead(c) {
  both(c, () => {
    c.beginPath(); c.moveTo(56, 47); c.bezierCurveTo(64, 46, 71, 42, 71, 33); c.bezierCurveTo(69, 38, 63, 41, 57, 42); c.closePath();
    paint(c, '#efe2c2', GILT, 0.8);
    leafPath(c, 58, 52, -0.15, 0, 13, 3.2); paint(c, '#7a4a22', GILT, 0.7);
  });
  smooth(c, [[42, 46], [50, 43.5], [58, 46], [59.5, 54], [57.5, 63], [55.5, 70], [50, 72.5], [44.5, 70], [42.5, 63], [40.5, 54]]);
  paint(c, '#8f5a2a', GILT, 0.9);
  c.beginPath(); for (const x of [45, 48.5, 52, 55.5]) { c.moveTo(x, 45); c.quadraticCurveTo(x + 2, 48, x, 50); } paint(c, null, GOLD, 0.7);
  ellipse(c, 50, 67.5, 7.2, 4.8, 0); paint(c, '#c99a68', GILT, 0.7);
  dot(c, 47, 67.8, 1.2, '#4a2a12'); dot(c, 53, 67.8, 1.2, '#4a2a12');
  for (const s of [-1, 1]) { dot(c, 50 + s * 5.2, 55.5, 1.7, WHITE); dot(c, 50 + s * 5.2, 55.7, 0.9, '#1a1a1a'); }
}

function eagleHead(c) {
  smooth(c, [[59, 73], [59.5, 62], [58.5, 51], [55, 45.5], [49.5, 43.5], [44.5, 45.5], [42, 49.5], [44.5, 53.5], [46, 60], [47.5, 67], [51, 73]]);
  paint(c, INK, GILT, 0.9);
  // Federschopf
  c.beginPath(); for (const [x, y] of [[56, 45], [58.5, 48], [60, 52]]) { c.moveTo(x, y); c.lineTo(x + 3.2, y - 1.6); c.lineTo(x + 0.8, y + 1.8); } paint(c, INK, GILT, 0.5);
  c.beginPath();
  for (const [x, y] of [[50, 62], [55, 61], [52.5, 66.5], [57, 66.5], [48.5, 56.5], [54, 55.5]]) { c.moveTo(x + 2.3, y); c.arc(x, y, 2.3, 0, Math.PI); }
  paint(c, null, GILT, 0.55);
  // Hakenschnabel
  c.beginPath(); c.moveTo(44.5, 48); c.quadraticCurveTo(38, 47.5, 36.5, 53.5); c.quadraticCurveTo(38, 52, 39.3, 53.6);
  c.lineTo(40, 51.8); c.quadraticCurveTo(42.5, 52.4, 45, 53); c.closePath();
  paint(c, GOLD, '#8a5a1c', 0.6);
  dot(c, 48.2, 49, 1.6, WHITE); dot(c, 47.9, 49.1, 0.85, '#1a1a1a');
  line(c, [[45.5, 47.2], [50.5, 47.4]], GILT, 0.6);
}

function evangelist(c, k) {
  quatrefoil(c, 50, 60);
  wings(c, [GREEN, RED, '#c08a2c', INK][k], ['#5aa27e', '#d9606a', GOLD, '#5a82c4'][k]);
  halo(c, 55);
  [angelHead, lionHead, oxHead, eagleHead][k](c);
  spaced(c, NAMES[k], 50, 114, 9.6, RED, 1.6);
}

// ---------- ☧ im Lorbeerkranz ----------
function wreath(c, cx, cy, R) {
  both(c, () => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 - 0.35 - i * 0.3;
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      leafPath(c, x, y, a - Math.PI / 2 - 0.5, 0, 9, 2.3); paint(c, GREEN, GILT, 0.6);
      leafPath(c, x, y, a + Math.PI / 2 + 0.6, 0, 7.5, 2); paint(c, '#2f9a6c', GILT, 0.6);
    }
    c.beginPath(); c.moveTo(50, cy + R); c.quadraticCurveTo(56, cy + R + 2, 58, cy + R + 9); c.lineTo(55, cy + R + 8); c.lineTo(54, cy + R + 11); c.quadraticCurveTo(52, cy + R + 4, 50, cy + R + 3);
    paint(c, RED, GILT, 0.6);
  });
  dot(c, 50, cy + R + 1, 2.4, RED); ring(c, 50, cy + R + 1, 2.4, 0.6, GILT);
}

function chiRho(c) {
  medallion(c, 62, 45, '#e6c36a');
  wreath(c, 50, 62, 37);
  bar(c, 32, 46, 68, 82, 3.6, 6.4); paint(c, RED, GILT, 1);
  bar(c, 68, 46, 32, 82, 3.6, 6.4); paint(c, RED, GILT, 1);
  bar(c, 50, 27, 50, 97, 3.2, 5); paint(c, RED, GILT, 1);
  // Bogen des P: kräftiger Ring mit sichtbarer Öffnung, rechts am Schaft
  c.beginPath();
  c.moveTo(52.5, 27.5); c.bezierCurveTo(74, 26, 74, 55, 52.5, 54);
  c.lineTo(52.5, 48.5); c.bezierCurveTo(65, 49, 65, 32.5, 52.5, 33);
  c.closePath(); paint(c, RED, GILT, 1);
  diamond(c, 50, 64, 2.2, GOLD);
}

// ---------- Α und Ω ----------
function crossFleury(c, x, y, s) {
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.moveTo(-1.4 * s, 0); c.lineTo(-1.2 * s, -6 * s); c.quadraticCurveTo(-3.6 * s, -8.5 * s, -1.6 * s, -10.5 * s);
    c.quadraticCurveTo(0, -9.5 * s, 0, -11.8 * s); c.quadraticCurveTo(0, -9.5 * s, 1.6 * s, -10.5 * s);
    c.quadraticCurveTo(3.6 * s, -8.5 * s, 1.2 * s, -6 * s); c.lineTo(1.4 * s, 0); c.closePath();
    paint(c, GOLD, GILT, 0.7); c.restore();
  }
  dot(c, x, y, 1.6 * s, RED);
}

function alphaOmega(c) {
  medallion(c, 62, 45, RED);
  crossFleury(c, 50, 40, 1.3);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.font = `bold 34px ${NUM}`;
  for (const [ch, x] of [['Α', 32], ['Ω', 68]]) {
    c.strokeStyle = '#5a1a12'; c.lineWidth = 2.4; c.strokeText(ch, x, 88);
    c.fillStyle = GOLD; c.fillText(ch, x, 88);
  }
  line(c, [[28, 95], [72, 95]], GOLD, 0.9);
  for (const x of [28, 50, 72]) diamond(c, x, 95, 1.5, GOLD);
}

// ---------- Taube des Heiligen Geistes ----------
function dove(c) {
  const cx = 50, cy = 62;
  c.beginPath(); c.arc(cx, cy, 34, 0, TAU); paint(c, INK, GILT, 1.6);
  c.beginPath(); c.arc(cx, cy, 31, 0, TAU); paint(c, null, GOLD, 0.6);
  c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, r0 = 12, r1 = i % 2 ? 22 : 27;
    c.moveTo(cx + Math.cos(a) * r0, cy + 10 + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cy + 10 + Math.sin(a) * r1);
  }
  paint(c, null, GOLD, 0.7);
  for (const a of [-1.95, -1.57, -1.19]) { leafPath(c, 50, 50, a, 0, 20, 3.8); paint(c, WHITE, GILT, 0.8); }
  both(c, () => {
    c.beginPath();
    c.moveTo(53, 53);
    c.bezierCurveTo(62, 44, 74, 40, 84, 43);
    const ends = [[84, 43], [82, 48.5], [77, 53], [71, 57], [64, 60.5], [56, 63]];
    for (let i = 1; i < ends.length; i++) {
      const [x0, y0] = ends[i - 1], [x1, y1] = ends[i];
      c.quadraticCurveTo((x0 + x1) / 2 + 2.6, (y0 + y1) / 2 + 2.6, x1, y1);
    }
    c.closePath(); paint(c, WHITE, GILT, 0.9);
    c.beginPath();
    for (const [x, y] of [[82, 48.5], [77, 53], [71, 57], [64, 60.5]]) { c.moveTo(x, y); c.quadraticCurveTo((x + 56) / 2, (y + 52) / 2 - 2, 56, 54); }
    paint(c, null, GILT, 0.5);
  });
  smooth(c, [[50, 46], [54.5, 52], [55, 62], [52.5, 70], [50, 72], [47.5, 70], [45, 62], [45.5, 52]]);
  paint(c, WHITE, GILT, 0.9);
  // Kreuznimbus und Kopf
  c.beginPath(); c.arc(50, 76, 9, 0, TAU); paint(c, null, GOLD, 1.3);
  c.beginPath(); for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0]]) { c.moveTo(50 + dx * 5, 76 + dy * 5); c.lineTo(50 + dx * 9, 76 + dy * 9); } paint(c, null, RED, 1.6);
  smooth(c, [[50, 70.5], [54, 73.5], [53.4, 78.5], [50, 80.5], [46.6, 78.5], [46, 73.5]]); paint(c, WHITE, GILT, 0.8);
  c.beginPath(); c.moveTo(48.8, 80); c.lineTo(50, 84); c.lineTo(51.2, 80); c.closePath(); paint(c, GOLD, GILT, 0.5);
}

// ---------- Blumen ----------
function stalk(c, pts, lw) { smooth(c, pts, false); paint(c, null, GREEN, lw || 2.2); }
function leafG(c, x, y, a, len, hw, col) {
  leafPath(c, x, y, a, 0, len, hw); paint(c, col || GREEN, GILT, 0.6);
  line(c, [[x + Math.cos(a) * 2, y + Math.sin(a) * 2], [x + Math.cos(a) * (len - 2), y + Math.sin(a) * (len - 2)]], GILT, 0.4);
}

function lily(c) {
  stalk(c, [[50, 116], [50, 90], [50, 58]]);
  both(c, () => { leafG(c, 50.5, 104, -0.75, 20, 3.3); leafG(c, 50.5, 86, -0.55, 16, 2.8); });
  both(c, () => {
    stalk(c, [[50, 80], [58, 74], [63, 66]], 1.4);
    smooth(c, [[63, 66], [61, 60], [63, 52], [65.5, 60]]); paint(c, WHITE, GILT, 0.7);
  });
  both(c, () => {
    smooth(c, [[50, 58], [56, 52], [62, 42], [70, 38], [72, 42], [66, 46], [58, 56]]);
    paint(c, WHITE, GILT, 0.8);
  });
  smooth(c, [[50, 58], [45.5, 46], [46.5, 34], [50, 26], [53.5, 34], [54.5, 46]]);
  paint(c, WHITE, GILT, 0.8);
  line(c, [[50, 55], [50, 31]], GILT, 0.45);
  for (const a of [-2.1, -1.8, -1.34, -1.04]) {
    line(c, [[50, 56], [50 + Math.cos(a) * 15, 56 + Math.sin(a) * 15]], '#a8742c', 0.5);
    dot(c, 50 + Math.cos(a) * 15.8, 56 + Math.sin(a) * 15.8, 1.5, '#b5651d');
  }
}

function rose(c) {
  stalk(c, [[50, 116], [50, 96], [50, 76]]);
  both(c, () => { leafG(c, 50.5, 100, -0.5, 15, 4); leafG(c, 50.5, 90, -1.0, 12, 3.4); });
  const cx = 50, cy = 52;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2 + Math.PI / 5; leafPath(c, cx, cy, a, 10, 27, 2.6); paint(c, GREEN, GILT, 0.6); }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    c.beginPath(); c.arc(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15, 10, 0, TAU); paint(c, RED, GILT, 0.8);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2 + Math.PI / 5;
    c.beginPath(); c.arc(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 7, 0, TAU); paint(c, '#d4505f', GILT, 0.7);
  }
  c.beginPath(); c.arc(cx, cy, 6, 0, TAU); paint(c, GOLD, GILT, 0.7);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; dot(c, cx + Math.cos(a) * 3.4, cy + Math.sin(a) * 3.4, 0.8, '#8a5a1c'); }
  dot(c, cx, cy, 0.9, '#8a5a1c');
}

function oliveBranch(c) {
  c.beginPath(); c.moveTo(50, 116); c.bezierCurveTo(49, 90, 51, 60, 50, 24); paint(c, null, BROWN, 2);
  for (let i = 0; i < 7; i++) {
    const y = 104 - i * 12, len = 21 - i * 1.4;
    both(c, () => { leafG(c, 50.5, y, -0.62 - i * 0.05, len, 2.7, OLIVE); });
  }
  leafG(c, 50, 25, -Math.PI / 2, 12, 2.4, OLIVE);
  both(c, () => {
    for (const [x, y] of [[60, 95], [61, 71], [58, 49]]) {
      line(c, [[51, y - 5], [x - 1.5, y - 2]], BROWN, 0.7);
      ellipse(c, x, y, 3.2, 4.2, 0.4); paint(c, '#3d4a26', GILT, 0.6);
      dot(c, x - 1, y - 1.5, 0.8, 'rgba(255,255,255,0.6)');
    }
  });
}

function vine(c) {
  smooth(c, [[50, 46], [40, 44], [30, 38], [36, 34], [33, 26], [42, 28], [45, 19], [50, 24], [55, 19], [58, 28], [67, 26], [64, 34], [70, 38], [60, 44]]);
  paint(c, GREEN, GILT, 0.9);
  c.beginPath(); for (const [x, y] of [[50, 25], [38, 30], [62, 30], [35, 38], [65, 38]]) { c.moveTo(50, 44); c.lineTo(x, y); } paint(c, null, GILT, 0.5);
  both(c, () => { c.beginPath(); c.moveTo(56, 47); c.bezierCurveTo(70, 46, 76, 56, 70, 60); c.bezierCurveTo(66, 62, 64, 56, 68, 55); paint(c, null, GILT, 0.9); });
  [5, 4, 5, 4, 3, 2, 1].forEach((n, r) => {
    for (let k = 0; k < n; k++) {
      const x = 50 + (k - (n - 1) / 2) * 8.6, y = 54 + r * 8;
      c.beginPath(); c.arc(x, y, 4.4, 0, TAU); paint(c, r % 2 ? '#734088' : GRAPE, GILT, 0.6);
      dot(c, x - 1.4, y - 1.6, 1, 'rgba(255,255,255,0.55)');
    }
  });
}

// ---------- Kirchenjahr ----------
function star(c) {
  const cx = 50, cy = 50;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2, long = i % 2 === 0;
    const len = i === 4 ? 58 : long ? 32 : 17;
    leafPath(c, cx, cy, a, 0, len, long ? 4.6 : 3.2); paint(c, long ? GOLD : '#d6a94e', GILT, 0.8);
    if (long) line(c, [[cx + Math.cos(a) * 5, cy + Math.sin(a) * 5], [cx + Math.cos(a) * (len - 5), cy + Math.sin(a) * (len - 5)]], GILT, 0.45);
  }
  c.beginPath(); c.arc(cx, cy, 6.5, 0, TAU); paint(c, RED, GILT, 0.9);
  dot(c, cx, cy, 2, GOLD);
  for (const [x, y, r] of [[24, 30, 1.9], [77, 32, 1.6], [25, 80, 1.5], [75, 86, 1.9], [30, 105, 1.3], [72, 106, 1.3]]) diamond(c, x, y, r, GILT);
}

function lamb(c) {
  c.beginPath(); c.moveTo(18, 104); c.quadraticCurveTo(50, 96, 82, 104); c.lineTo(82, 108); c.lineTo(18, 108); c.closePath(); paint(c, GREEN, GILT, 0.7);
  // Fahnenstange mit Kreuz und Wimpel
  line(c, [[40, 84], [64, 26]], GILT, 1.6);
  line(c, [[61.4, 27.4], [66.6, 29.6]], GILT, 1.4);
  c.beginPath(); c.moveTo(63.5, 31); c.quadraticCurveTo(74, 28, 86, 34); c.lineTo(78, 39); c.lineTo(85, 45); c.quadraticCurveTo(72, 41, 59.5, 42); c.closePath();
  paint(c, WHITE, GILT, 0.8);
  line(c, [[72, 31.5], [70.5, 42.5]], RED, 1.6); line(c, [[63, 36.5], [80, 37]], RED, 1.6);
  // Beine
  for (const [x, dx] of [[38, -2], [43, 0], [60, 1], [65, 3]]) {
    line(c, [[x, 76], [x + dx * 0.5, 90], [x + dx, 100]], GILT, 2.6);
    line(c, [[x, 76], [x + dx * 0.5, 90], [x + dx, 100]], WHITE, 1.4);
    dot(c, x + dx, 100.5, 1.3, BROWN);
  }
  // Körper mit Vlies
  smooth(c, [[33, 70], [37, 62], [48, 59], [61, 59.5], [69, 63], [71, 71], [66, 79], [55, 81], [43, 81], [35, 78]]);
  paint(c, WHITE, GILT, 0.9);
  c.beginPath();
  for (const [x, y] of [[42, 66], [50, 64], [58, 65], [64, 70], [46, 73], [54, 72], [61, 76], [39, 73]]) { c.moveTo(x + 2.4, y); c.arc(x, y, 2.4, 0, Math.PI * 1.4); }
  paint(c, null, GILT, 0.45);
  // Kreuznimbus und Kopf
  c.beginPath(); c.arc(31, 53, 9.5, 0, TAU); paint(c, GOLD, GILT, 0.8);
  line(c, [[31, 43.5], [31, 47]], RED, 1.5); line(c, [[21.5, 53], [25, 53]], RED, 1.5);
  smooth(c, [[25, 52], [28, 46.5], [33.5, 46], [37.5, 50], [38, 57], [35, 63], [30, 64], [26.5, 59]]);
  paint(c, WHITE, GILT, 0.8);
  leafPath(c, 34, 49, -0.4, 0, 7, 2); paint(c, '#f1e4cc', GILT, 0.6);
  dot(c, 30, 52.5, 0.9, '#1a1a1a');
}

function pentecost(c) {
  for (const [x, y, h, w] of [[29, 84, 30, 9], [71, 84, 30, 9], [50, 92, 54, 15]]) {
    flameShape(c, x, y, h, w); paint(c, RED, GILT, 0.9);
    flameShape(c, x, y - h * 0.08, h * 0.66, w * 0.6); paint(c, GOLD, null);
    flameShape(c, x, y - h * 0.12, h * 0.3, w * 0.28); paint(c, '#fbeec4', null);
  }
  line(c, [[22, 103], [78, 103]], GILT, 0.9);
  for (const x of [22, 50, 78]) diamond(c, x, 103, 1.7, RED);
}

function wheat(c) {
  const bind = [50, 84];
  for (const [a, len] of [[-0.42, 34], [-0.2, 38], [0, 40], [0.2, 38], [0.42, 34]]) {
    const tx = bind[0] + Math.sin(a) * len, ty = bind[1] - Math.cos(a) * len;
    line(c, [[bind[0] - Math.sin(a) * 26, bind[1] + Math.cos(a) * 26], [tx, ty]], '#a87a2c', 1.3);
    c.save(); c.translate(tx, ty); c.rotate(a);
    c.beginPath(); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { c.moveTo(s * 3.6, -4 - i * 4.4); c.lineTo(s * 8, -10 - i * 4.4); }
    paint(c, null, '#b98a3a', 0.4);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { ellipse(c, s * 2.4, -2 - i * 4.4, 2, 3.2, s * 0.35); paint(c, GOLD, '#8a5a1c', 0.45); }
    ellipse(c, 0, -23, 1.8, 3, 0); paint(c, GOLD, '#8a5a1c', 0.45);
    c.restore();
  }
  c.beginPath(); c.rect(40, 81, 20, 6); paint(c, RED, GILT, 0.8);
  diamond(c, 50, 84, 1.8, GOLD);
}

// ---------- Große erste Bilder ----------
function ribbon(c, y, txt, size) {
  both(c, () => {
    c.beginPath(); c.moveTo(80, y - 4); c.lineTo(91, y - 2); c.lineTo(87, y + 3); c.lineTo(91, y + 8); c.lineTo(80, y + 7); c.closePath();
    paint(c, '#e9dcbc', GILT, 0.7);
  });
  c.beginPath(); c.moveTo(14, y - 6); c.quadraticCurveTo(50, y - 1, 86, y - 6); c.lineTo(86, y + 6); c.quadraticCurveTo(50, y + 11, 14, y + 6); c.closePath();
  paint(c, WHITE, GILT, 0.9);
  if (size) { spaced(c, txt, 50, y + 2.5, size, RED, 1.2); return; }
  c.fillStyle = RED; c.font = `bold 13px ${NUM}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(txt, 50, y + 2.5);
}

function bigFish(c) {
  fish(c, 50, 54, 78, INK);
  ribbon(c, 94, 'Ι Χ Θ Υ Σ');
}

function bigLoaf(c) {
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    ellipse(c, 50 + Math.cos(a) * 36, 64 + Math.sin(a) * 36, 2.2, 4.4, a + 0.5); paint(c, GOLD, '#8a5a1c', 0.5);
  }
  c.beginPath(); c.arc(50, 64, 30.5, 0, TAU); paint(c, null, GILT, 0.8);
  loaf(c, 50, 64, 26, BREAD);
  crossFleury(c, 50, 64, 0.75);
}

// farbiges Medaillon mit Goldrand (wie auf Pugins Tafeln)
function medallion(c, cy, r, field) {
  c.beginPath(); c.arc(50, cy, r, 0, TAU); paint(c, field, GILT, 2.2);
  c.beginPath(); c.arc(50, cy, r - 3.5, 0, TAU); paint(c, null, GOLD, 0.8);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; dot(c, 50 + Math.cos(a) * (r - 1.7), cy + Math.sin(a) * (r - 1.7), 0.7, GOLD); }
}

// großes Wappenschild über fast den ganzen Stein
function shieldPath(c, i) {
  c.beginPath();
  c.moveTo(6 + i, 6 + i); c.lineTo(94 - i, 6 + i); c.lineTo(94 - i, 70);
  c.bezierCurveTo(94 - i, 100 - i * 0.4, 72, 112 - i * 0.6, 50, 123 - i * 1.3);
  c.bezierCurveTo(28, 112 - i * 0.6, 6 + i, 100 - i * 0.4, 6 + i, 70);
  c.closePath();
}
function shield(c, field, edge) {
  shieldPath(c, 0); paint(c, field, GILT, 2);
  shieldPath(c, 3); paint(c, null, edge, 0.9);
}

// ovale Kartusche (kirchliche Heraldik)
function cartouche(c, field, edge) {
  ellipse(c, 50, 64, 43.5, 58.5); paint(c, field, GILT, 2);
  ellipse(c, 50, 64, 40.3, 55.3); paint(c, null, edge, 0.9);
  for (const [x, y] of [[50, 5.5], [50, 122.5], [6.5, 64], [93.5, 64]]) diamond(c, x, y, 2.4, GILT);
}

// Ährenkranz um das große Brot (Bild)
function grainWreath(c) {
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    ellipse(c, 50 + Math.cos(a) * 36, 64 + Math.sin(a) * 36, 2.2, 4.4, a + 0.5); paint(c, GOLD, '#8a5a1c', 0.5);
  }
  c.beginPath(); c.arc(50, 64, 30.5, 0, TAU); paint(c, null, GILT, 0.8);
}

// ---------- Malteserkreuz (Audsley 1865, Tafel IV, Nr. 7) ----------
function malteseArms(c, x, y, s) {
  c.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    const P = (u, v) => [x + u * ca - v * sa, y + u * sa + v * ca];
    const pts = [[0.05 * s, -0.05 * s], [0.56 * s, -s], [0, -0.77 * s], [-0.56 * s, -s], [-0.05 * s, -0.05 * s]];
    pts.forEach(([u, v], n) => { const [px, py] = P(u, v); n ? c.lineTo(px, py) : c.moveTo(px, py); });
  }
}
function maltese(c, x, y, s, fill, rim = GILT, lw = 1) {
  c.lineJoin = 'miter'; c.miterLimit = 3;
  malteseArms(c, x, y, s); paint(c, fill, rim, lw);
  dot(c, x, y, 0.1 * s, fill === RED ? GOLD : RED);
}

// Eins: Malteserkreuz über blauem Ring mit feinen Goldstrahlen (nach Audsley, Tafel I)
function bigCross(c) {
  maltese(c, 50, 64, 40, GREEN, GILT, 1.6);
  c.save(); c.translate(50, 64); c.scale(0.8, 0.8); c.translate(-50, -64); malteseArms(c, 50, 64, 40); c.restore(); paint(c, null, GOLD, 0.7);
}

// ---------- Anordnung der Zahlensteine ----------
// Reihen mit je 1–3 Bildern; Akzente (andere Farbe) helfen beim Erkennen der Zahl.
const ROWS = { 2: [1, 1], 3: [1, 1, 1], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [1, 2, 2, 2], 8: [2, 2, 2, 2], 9: [3, 3, 3] };
const ACCENT = { 3: [1], 5: [2], 7: [0], 9: [3, 4, 5] };

function grid(n) {
  const rows = ROWS[n], R = rows.length, top = 12, H = 106, rowH = H / R;
  const maxCols = Math.max(...rows), colW = 86 / maxCols;
  const out = [];
  rows.forEach((cols, r) => {
    for (let k = 0; k < cols; k++) {
      out.push({ x: 50 + (k - (cols - 1) / 2) * colW, y: top + rowH * (r + 0.5), accent: (ACCENT[n] || []).indexOf(out.length) >= 0 });
    }
  });
  return { items: out, rowH, colW, maxCols };
}

export function drawChristian(c, f) {
  const img = IMG[PICS[f]];
  if (img) {
    if (f < 31) {
      // Figur auf farbigem Medaillon mit Goldrand (wie auf Pugins Tafeln), darunter das Schriftband
      const k = f - 27;
      // Originalzeichnung (Audsley 1865) auf hell getöntem Grund, farbiger Rahmenring
      medallion(c, 52, 45, [INK, GREEN, RED, '#d9a93c'][k]);
      pic(c, img, 8.5, 9.5, 91.5, 94.5);
      c.beginPath(); c.arc(50, 52, 41.5, 0, TAU); paint(c, null, GILT, 0.9);
      ribbon(c, 108, NAMES[k], 9.4);
    }
    else if (f === 33) {
      pic(c, img, 4, 12, 96, 112);
    }
    else if (f === 31) {
      // IHS in Gold auf Zinnober (Pugin 1868, Tafel LVI)
      pic(c, img, 7, 21, 93, 107);
    }
    else if (f === 32) {
      // gekröntes IHC im grünen Lilienstern (Pugin 1868, Tafel XVI)
      pic(c, img, 4, 18, 96, 110);
    }
    else {
      // Blumen (rot) und Kirchenjahr (blau): Originalzeichnung (Geldart 1899) groß im schmalen Rahmen
      if (f < 38) {
        // Blumen in der ovalen Kartusche (Schildform der kirchlichen Heraldik)
        cartouche(c, '#f8e7e0', RED);
        pic(c, img, 16, 17, 84, 111);
      } else {
        // Kirchenjahr im großen Wappenschild
        shield(c, '#e6edf6', INK);
        pic(c, img, 15, 12, 85, 100);
      }
    }
    return;
  }
  if (f < 27) {
    const suit = Math.floor(f / 9), n = (f % 9) + 1;
    const kind = ['fish', 'loaf', 'cross'][suit];
    if (suit === 2) {
      if (n === 1) { bigCross(c); return; }
      const g = grid(n);
      for (const it of g.items) {
        const s = Math.min(g.colW * 0.42, g.rowH * 0.44, 20);
        maltese(c, it.x, it.y, s, it.accent ? RED : GREEN, GILT, 0.8);
      }
      return;
    }
    if (kind && IMG[kind] && IMG[kind + 'red']) {
      if (n === 1) {
        if (suit === 0) { pic(c, IMG.fish, 8, 22, 92, 84); ribbon(c, 98, 'Ι Χ Θ Υ Σ'); }
        else { grainWreath(c); pic(c, IMG.loaf, 29, 43, 71, 85); }
        return;
      }
      const g = grid(n);
      for (const it of g.items) {
        const k = suit === 1 && it.accent ? 1.08 : 1, w = g.colW * [0.94, 0.66, 0.82][suit] * k, h = g.rowH * [0.8, 0.7, 0.9][suit] * k;
        pic(c, IMG[it.accent ? kind + 'red' : kind], it.x - w / 2, it.y - h / 2, it.x + w / 2, it.y + h / 2);
      }
      return;
    }
    if (n === 1) { [bigFish, bigLoaf][suit](c); return; }
    const g = grid(n);
    for (const it of g.items) {
      if (suit === 0) {
        const L = g.maxCols === 1 ? Math.min(64, g.rowH * 2.3) : g.maxCols === 2 ? 40 : 28;
        fish(c, it.x, it.y, L, it.accent ? RED : INK);
      } else {
        loaf(c, it.x, it.y, Math.min(Math.min(g.colW, g.rowH) * 0.43, 20), it.accent ? RYE : BREAD);
      }
    }
  } else if (f < 31) evangelist(c, f - 27);
  else if (f === 31) chiRho(c);
  else if (f === 32) alphaOmega(c);
  else if (f === 33) dove(c);
  else if (f < 38) {
    arch(c, RED, '#f6dcd4');
    [lily, rose, oliveBranch, vine][f - 34](c);
  } else {
    arch(c, INK, '#d8e3f1');
    [star, lamb, pentecost, wheat][f - 38](c);
  }
}
