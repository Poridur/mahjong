// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Steine: Elfenbein-Front, dahinter eine farbige Rückseite (Bordeaux oder Jade). Jedes Motiv wird einmal als Bild vorgerendert
// und danach nur noch kopiert – das hält das Spiel auf älteren iPads flüssig.

import { INK, RED, GREEN, GOLD, CJK, NUM, OCHRE, BROWN, TAU, rr, ellipse, dot, ring, leafPath, cut, text, frame, stem, leaf } from './paint.js';
import { drawChristian, CHRISTIAN_CORNER, loadChristianImages } from './christian.js';
export { loadChristianImages };
export { rr };

export const RATIO = 1.28;  // Höhe : Breite der Steinfront
export const DEPTH = 0.15;  // Dicke eines Steins (und Versatz je Ebene) im Verhältnis zur Breite

function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w)); cv.height = Math.max(1, Math.ceil(h));
  return cv;
}

// ---------- Motive (Einheiten: Front 100 × 128) ----------
// Fein gezeichnet wie eine Gravur: dünne Linien, kleine Blütenrosetten, eingeschnittene Details.
// Punkte: Ring, Kranz aus feinen Blättchen, innere Rosette
function coin(c, x, y, r, col) {
  const accent = col === RED ? OCHRE : RED;
  ring(c, x, y, r * 0.9, r * 0.15, col);
  ring(c, x, y, r * 0.74, Math.max(0.7, r * 0.04), col);
  const n = r > 14 ? 14 : 12;
  c.fillStyle = col;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    leafPath(c, x, y, a, r * 0.42, r * 0.68, r * 0.055); c.fill();
  }
  c.fillStyle = accent;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + Math.PI / 6;
    leafPath(c, x, y, a, r * 0.04, r * 0.34, r * 0.07); c.fill();
  }
  dot(c, x, y, r * 0.08, col);
}

// Punkte 1: große, reich verzierte Scheibe
function bigCoin(c) {
  const x = 50, y = 64;
  ring(c, x, y, 34, 2.6, GREEN);
  ring(c, x, y, 30.6, 0.8, GREEN);
  for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; dot(c, x + Math.cos(a) * 27.6, y + Math.sin(a) * 27.6, 1.15, RED); }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    leafPath(c, x, y, a, 11.5, 24.5, 3.4); c.strokeStyle = GREEN; c.lineWidth = 1.1; c.stroke();
    leafPath(c, x, y, a, 14, 21.5, 1.4); c.fillStyle = INK; c.fill();
    const b = a + Math.PI / 8;
    dot(c, x + Math.cos(b) * 21, y + Math.sin(b) * 21, 1.3, GREEN);
  }
  ring(c, x, y, 10.6, 1.1, INK);
  c.fillStyle = RED;
  for (let k = 0; k < 8; k++) { leafPath(c, x, y, (k / 8) * TAU, 1.5, 8.6, 1.1); c.fill(); }
  dot(c, x, y, 2, OCHRE);
}

const DOTS = {
  2: [[50, 40, GREEN], [50, 88, GREEN]],
  3: [[28, 34, GREEN], [50, 64, RED], [72, 94, GREEN]],
  4: [[31, 41, GREEN], [69, 41, GREEN], [31, 87, GREEN], [69, 87, GREEN]],
  5: [[29, 35, GREEN], [71, 35, GREEN], [50, 64, RED], [29, 93, GREEN], [71, 93, GREEN]],
  6: [[32, 30, GREEN], [68, 30, GREEN], [32, 70, RED], [68, 70, RED], [32, 100, RED], [68, 100, RED]],
  7: [[25, 23, GREEN], [50, 37, GREEN], [75, 51, GREEN], [33, 80, RED], [67, 80, RED], [33, 106, RED], [67, 106, RED]],
  8: [[32, 26, INK], [68, 26, INK], [32, 51, INK], [68, 51, INK], [32, 77, INK], [68, 77, INK], [32, 102, INK], [68, 102, INK]],
  9: [[25, 32, GREEN], [50, 32, GREEN], [75, 32, GREEN], [25, 64, RED], [50, 64, RED], [75, 64, RED], [25, 96, GREEN], [50, 96, GREEN], [75, 96, GREEN]],
};
const DOT_R = { 2: 17, 3: 14, 4: 15, 5: 13, 6: 13, 7: 11.5, 8: 11.5, 9: 11.5 };

// Bambus: schlanker Halm, in der Mitte eines Glieds leicht tailliert, feine Knoten
function stick(c, x, y, len, col, hw) {
  hw = hw || 3.4;
  const top = y - len / 2, nodes = [top, y, y + len / 2];
  const waist = hw * 0.62;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x - hw, top);
  for (let i = 0; i < 2; i++) c.quadraticCurveTo(x - waist, (nodes[i] + nodes[i + 1]) / 2, x - hw, nodes[i + 1]);
  c.lineTo(x + hw, nodes[2]);
  for (let i = 2; i > 0; i--) c.quadraticCurveTo(x + waist, (nodes[i] + nodes[i - 1]) / 2, x + hw, nodes[i - 1]);
  c.closePath(); c.fill();
  // Knoten als feine Wulst, eingeschnittene Fugen
  for (const ny of nodes) { ellipse(c, x, ny, hw + 0.9, 1.25, 0); c.fill(); }
  for (const ny of nodes) cut(c, () => { c.beginPath(); c.moveTo(x - hw * 0.8, ny); c.lineTo(x + hw * 0.8, ny); }, 0.55);
  // feine Längsfaser
  cut(c, () => {
    c.beginPath();
    for (let i = 0; i < 2; i++) { c.moveTo(x - hw * 0.25, nodes[i] + 2.2); c.lineTo(x - hw * 0.25, nodes[i + 1] - 2.2); }
  }, 0.5);
}

const STICKS = {
  2: [[50, 40, GREEN, 40], [50, 88, GREEN, 40]],
  3: [[50, 40, GREEN, 40], [34, 88, GREEN, 40], [66, 88, GREEN, 40]],
  4: [[34, 40, GREEN, 40], [66, 40, GREEN, 40], [34, 88, GREEN, 40], [66, 88, GREEN, 40]],
  5: [[28, 40, GREEN, 40], [72, 40, GREEN, 40], [50, 64, RED, 40], [28, 88, GREEN, 40], [72, 88, GREEN, 40]],
  6: [[26, 40, GREEN, 40], [50, 40, GREEN, 40], [74, 40, GREEN, 40], [26, 88, GREEN, 40], [50, 88, GREEN, 40], [74, 88, GREEN, 40]],
  7: [[50, 26, RED, 28], [26, 64, GREEN, 30], [50, 64, GREEN, 30], [74, 64, GREEN, 30], [26, 102, GREEN, 30], [50, 102, GREEN, 30], [74, 102, GREEN, 30]],
  8: [[22, 40, GREEN, 40], [41, 40, GREEN, 40], [59, 40, GREEN, 40], [78, 40, GREEN, 40], [22, 88, GREEN, 40], [41, 88, GREEN, 40], [59, 88, GREEN, 40], [78, 88, GREEN, 40]],
  9: [[26, 30, GREEN, 28], [50, 30, RED, 28], [74, 30, GREEN, 28], [26, 64, GREEN, 28], [50, 64, RED, 28], [74, 64, GREEN, 28], [26, 98, GREEN, 28], [50, 98, RED, 28], [74, 98, GREEN, 28]],
};

// Bambus 1: ein Pfau auf einem Zweig, mit fein gefiedertem Schweif
function bird(c) {
  // Zweig mit zwei Blättchen
  c.strokeStyle = BROWN; c.lineWidth = 1.8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(14, 104); c.bezierCurveTo(36, 97, 62, 99, 88, 108); c.stroke();
  c.fillStyle = GREEN;
  leafPath(c, 76, 104, -0.5, 0, 11, 2); c.fill();
  leafPath(c, 24, 102, 3.6, 0, 9, 1.8); c.fill();
  // Schweiffedern: lange, schlanke Federn mit Auge
  const fx = 46, fy = 84;
  const feathers = [[-2.0, 40, GREEN], [-2.3, 44, INK], [-2.6, 42, GREEN], [-2.9, 38, INK], [-3.2, 32, GREEN]];
  for (const [a, L, col] of feathers) {
    c.fillStyle = col; leafPath(c, fx, fy, a, 4, L, 2.6); c.fill();
    cut(c, () => { c.beginPath(); c.moveTo(fx + Math.cos(a) * 6, fy + Math.sin(a) * 6); c.lineTo(fx + Math.cos(a) * (L - 5), fy + Math.sin(a) * (L - 5)); }, 0.5);
    const ex = fx + Math.cos(a) * (L - 7), ey = fy + Math.sin(a) * (L - 7);
    dot(c, ex, ey, 3.2, OCHRE); dot(c, ex, ey, 1.5, RED);
  }
  // Körper
  c.fillStyle = GREEN;
  c.beginPath(); c.moveTo(44, 86); c.bezierCurveTo(46, 70, 62, 64, 70, 66); c.bezierCurveTo(76, 76, 70, 92, 56, 94); c.bezierCurveTo(50, 94, 46, 91, 44, 86); c.fill();
  c.fillStyle = RED; ellipse(c, 67, 78, 5.5, 9, -0.25); c.fill();
  // Flügel mit feinen Federlinien
  c.fillStyle = INK;
  c.beginPath(); c.moveTo(48, 84); c.bezierCurveTo(52, 74, 60, 72, 64, 74); c.bezierCurveTo(62, 82, 56, 88, 48, 84); c.fill();
  cut(c, () => { c.beginPath(); for (const t of [0, 1, 2]) { c.moveTo(51 + t * 3, 83 - t); c.quadraticCurveTo(56 + t * 2, 78 - t, 61, 75 + t * 0.5); } }, 0.5);
  // Hals und Kopf
  c.fillStyle = GREEN;
  c.beginPath(); c.moveTo(66, 70); c.quadraticCurveTo(70, 60, 72, 52); c.lineTo(78, 52); c.quadraticCurveTo(76, 62, 72, 72); c.fill();
  dot(c, 75, 50, 5.5, GREEN);
  c.fillStyle = OCHRE; c.beginPath(); c.moveTo(80, 48.5); c.lineTo(86.5, 51); c.lineTo(80, 52.5); c.closePath(); c.fill();
  dot(c, 76.5, 49, 1.7, '#fbf6ea'); dot(c, 76.8, 49, 0.9, '#1a1a1a');
  // Krone: drei feine Federn mit Perlen
  c.strokeStyle = INK; c.lineWidth = 0.9;
  for (const [dx, dy] of [[-5, -10], [-1, -12], [3, -10.5]]) {
    c.beginPath(); c.moveTo(74, 45); c.lineTo(74 + dx, 45 + dy); c.stroke();
    dot(c, 74 + dx, 45 + dy, 1.4, RED);
  }
  // Beine
  c.strokeStyle = OCHRE; c.lineWidth = 1.3;
  c.beginPath(); c.moveTo(56, 93); c.lineTo(54, 101); c.moveTo(62, 92); c.lineTo(63, 101); c.stroke();
}

function corner(c, s, color, inset) {
  c.font = `600 ${inset ? 13 : 16}px ${NUM}`;
  c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'top';
  c.fillText(s, inset ? 15 : 9, inset ? 13 : 7);
}

function flower(c, k) {
  const cx = 50, cy = 50;
  if (k === 0) { // Pflaume: Zweig, fünf runde Blütenblätter, feine Staubfäden
    c.strokeStyle = BROWN; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(30, 112); c.lineTo(42, 88); c.lineTo(48, 72); c.moveTo(42, 88); c.lineTo(60, 80); c.stroke();
    dot(c, 62, 79, 3, RED); dot(c, 36, 99, 2.2, RED);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      dot(c, cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 9, RED);
    }
    dot(c, cx, cy, 6.5, '#fbf6ea');
    c.strokeStyle = OCHRE; c.lineWidth = 0.7;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); c.stroke();
      dot(c, cx + Math.cos(a) * 9.5, cy + Math.sin(a) * 9.5, 1, OCHRE);
    }
    dot(c, cx, cy, 2, OCHRE);
  } else if (k === 1) { // Orchidee: lange, geschwungene Blätter, zarte Blüte
    c.fillStyle = GREEN;
    for (const [x1, y1, b] of [[18, 70, -14], [84, 78, 16], [30, 60, -6]]) {
      c.beginPath(); c.moveTo(50, 114); c.quadraticCurveTo(50 + b, 90, x1, y1); c.quadraticCurveTo(50 + b * 0.6, 92, 52, 114); c.fill();
    }
    stem(c, 52, 112, 52, 62, 6);
    const pc = '#7b4fa3';
    c.fillStyle = pc;
    for (const a of [-Math.PI / 2, -Math.PI / 2 - 2.2, -Math.PI / 2 + 2.2]) { leafPath(c, cx, cy, a, 2, 22, 4); c.fill(); }
    c.fillStyle = '#a07cc6';
    for (const a of [-Math.PI / 2 - 1.1, -Math.PI / 2 + 1.1]) { leafPath(c, cx, cy, a, 2, 14, 3.4); c.fill(); }
    for (const a of [-Math.PI / 2, -Math.PI / 2 - 2.2, -Math.PI / 2 + 2.2]) cut(c, () => { c.beginPath(); c.moveTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5); c.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); }, 0.5);
    dot(c, cx, cy + 2, 3, RED); dot(c, cx, cy + 2, 1.2, OCHRE);
  } else if (k === 2) { // Chrysantheme: zwei Kränze feiner Blütenblätter
    stem(c, 50, 114, 50, 66, -5);
    leaf(c, 49, 94, 3.5, 17, 3.2); leaf(c, 51, 84, -0.4, 17, 3.2);
    c.fillStyle = OCHRE;
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; leafPath(c, cx, cy, a, 7, 25, 1.5); c.fill(); }
    c.fillStyle = '#dba640';
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.1; leafPath(c, cx, cy, a, 4, 16, 1.6); c.fill(); }
    dot(c, cx, cy, 5.5, '#a5461f');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; dot(c, cx + Math.cos(a) * 2.8, cy + Math.sin(a) * 2.8, 0.8, '#f3d38a'); }
  } else { // Lotus: gestaffelte, spitze Blätter über einem runden Blatt
    c.fillStyle = GREEN;
    ellipse(c, 50, 104, 26, 7, 0); c.fill();
    cut(c, () => { c.beginPath(); for (const a of [-2.6, -1.9, -1.2, -0.5]) { c.moveTo(50, 104); c.lineTo(50 + Math.cos(a) * -24, 104 + Math.sin(a) * -6); } }, 0.5);
    stem(c, 50, 102, 50, 70, 3);
    const back = '#e08da0', front = '#c9566f';
    c.fillStyle = back;
    for (const a of [-2.5, -1.9, -1.25, -0.65]) { leafPath(c, 50, 68, a, 0, 27, 4.2); c.fill(); }
    c.fillStyle = front;
    for (const a of [-2.2, -1.57, -0.94]) { leafPath(c, 50, 68, a, 0, 30, 4.6); c.fill(); }
    for (const a of [-2.2, -1.57, -0.94]) cut(c, () => { c.beginPath(); c.moveTo(50 + Math.cos(a) * 4, 68 + Math.sin(a) * 4); c.lineTo(50 + Math.cos(a) * 25, 68 + Math.sin(a) * 25); }, 0.5);
    dot(c, 50, 66, 2.4, OCHRE);
  }
}

function season(c, k) {
  const cx = 50, cy = 62;
  if (k === 0) { // Frühling: junger Zweig mit Knospen und Blüte
    c.strokeStyle = BROWN; c.lineWidth = 1.8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(40, 112); c.bezierCurveTo(44, 90, 52, 70, 58, 34); c.stroke();
    for (const [x, y, a] of [[44, 94, 3.4], [47, 80, -0.3], [51, 66, 3.5], [54, 52, -0.4]]) leaf(c, x, y, a, 15, 3);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; dot(c, 60 + Math.cos(a) * 4.5, 32 + Math.sin(a) * 4.5, 4, '#d9718a'); }
    dot(c, 60, 32, 1.8, OCHRE);
    dot(c, 40, 74, 2.4, '#d9718a'); dot(c, 64, 60, 2, '#d9718a');
  } else if (k === 1) { // Sommer: Sonne mit feinen Strahlen
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, long = i % 2 === 0;
      c.fillStyle = long ? OCHRE : '#d7a64a';
      leafPath(c, cx, cy, a, 17, long ? 33 : 26, long ? 1.6 : 1.1); c.fill();
    }
    dot(c, cx, cy, 14, '#d0782a');
    ring(c, cx, cy, 10.5, 0.8, '#fbf6ea');
    c.fillStyle = OCHRE;
    for (let i = 0; i < 8; i++) { leafPath(c, cx, cy, (i / 8) * TAU, 1.5, 8.5, 1.4); c.fill(); }
  } else if (k === 2) { // Herbst: Ahornblatt mit eingeschnittenen Adern
    const R = 30;
    const g = c.createLinearGradient(0, cy - R, 0, cy + R);
    g.addColorStop(0, '#d1782a'); g.addColorStop(1, '#9e2a22');
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i <= 200; i++) {
      const t = (i / 200) * TAU;
      const r = R * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos((5 * t) / 2)), 2.2)) * (t > Math.PI * 0.8 && t < Math.PI * 1.2 ? 0.75 : 1);
      const a = t - Math.PI / 2;
      const x = cx + Math.cos(a) * r, y = cy - 2 + Math.sin(a) * r * 0.95;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.closePath(); c.fill();
    c.strokeStyle = BROWN; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(cx, cy + 8); c.quadraticCurveTo(cx + 2, cy + 30, cx - 4, cy + 46); c.stroke();
    cut(c, () => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        c.moveTo(cx, cy + 4); c.lineTo(cx + Math.cos(a) * R * 0.85, cy - 2 + Math.sin(a) * R * 0.8);
      }
    }, 0.6);
  } else { // Winter: Schneeflocke mit feinen Verästelungen
    c.strokeStyle = INK; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 2, ex = Math.cos(a), ey = Math.sin(a);
      c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(cx + ex * 5, cy + ey * 5); c.lineTo(cx + ex * 33, cy + ey * 33); c.stroke();
      c.lineWidth = 1;
      for (const [t, l] of [[13, 8], [21, 7], [28, 4.5]]) {
        const px = cx + ex * t, py = cy + ey * t;
        c.beginPath();
        for (const s of [-1, 1]) { const b = a + s * 0.85; c.moveTo(px, py); c.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); }
        c.stroke();
      }
      c.fillStyle = INK; c.save(); c.translate(cx + ex * 34, cy + ey * 34); c.rotate(a + Math.PI / 4); c.fillRect(-1.5, -1.5, 3, 3); c.restore();
    }
    c.lineWidth = 1.2;
    c.beginPath();
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU - Math.PI / 2; const x = cx + Math.cos(a) * 6, y = cy + Math.sin(a) * 6; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
    dot(c, cx, cy, 1.6, INK);
  }
}

const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WINDS = [['東', 'O'], ['南', 'S'], ['西', 'W'], ['北', 'N']];

export const FACE_NAMES = (() => {
  const n = [];
  for (let i = 1; i <= 9; i++) n.push(`Punkte ${i}`);
  for (let i = 1; i <= 9; i++) n.push(`Bambus ${i}`);
  for (let i = 1; i <= 9; i++) n.push(`Zeichen ${i}`);
  n.push('Ostwind', 'Südwind', 'Westwind', 'Nordwind', 'Roter Drache', 'Grüner Drache', 'Weißer Drache');
  n.push('Pflaume', 'Orchidee', 'Chrysantheme', 'Lotus', 'Frühling', 'Sommer', 'Herbst', 'Winter');
  return n;
})();

// Kleine Ecken-Zahl (Hilfe, in den Einstellungen zuschaltbar).
function drawCorner(c, f, helpers, override, theme) {
  if (!helpers) return;
  if (theme === 'christian' && f >= 27 && f < 31) { corner(c, CHRISTIAN_CORNER[f - 27], override || INK, false); return; }
  let s = null, col = INK;
  if (f < 9) s = String(f + 1);
  else if (f < 18) { s = String(f - 8); col = GREEN; }
  else if (f < 27) { s = String(f - 17); col = RED; }
  else if (f < 31) s = WINDS[f - 27][1];
  else if (f >= 34 && f < 38) { s = String(f - 33); col = RED; }
  else if (f >= 38) s = String(f - 37);
  if (s) corner(c, s, override || col, f >= 34);
}

// Zeichnet das Motiv (ohne Ecken-Zahl) in eine Front von 100 × 128 Einheiten.
export function drawFace(c, f, theme) {
  if (f < 0) return; // leerer Stein (Vorschau)
  if (theme === 'christian') { drawChristian(c, f); return; }
  if (f < 9) {
    const n = f + 1;
    if (n === 1) bigCoin(c);
    else for (const [x, y, col] of DOTS[n]) coin(c, x, y, DOT_R[n], col);
  } else if (f < 18) {
    const n = f - 8;
    if (n === 1) bird(c);
    else for (const [x, y, col, len] of STICKS[n]) stick(c, x, y, len, col, n >= 8 ? 3.4 : 4);
  } else if (f < 27) {
    const n = f - 17;
    text(c, NUMERALS[n - 1], 50, 44, 42, INK);
    text(c, '萬', 50, 94, 46, RED);
  } else if (f < 31) {
    const [ch, letter] = WINDS[f - 27];
    text(c, ch, 50, 68, 64, INK);
  } else if (f === 31) {
    text(c, '中', 50, 66, 70, RED);
  } else if (f === 32) {
    text(c, '發', 50, 66, 66, GREEN);
  } else if (f === 33) {
    // Weißer Drache: feiner Doppelrahmen mit Eckornamenten
    c.strokeStyle = INK; c.lineWidth = 2.6;
    rr(c, 23, 25, 54, 78, 3); c.stroke();
    c.lineWidth = 0.9;
    rr(c, 28, 30, 44, 68, 2); c.stroke();
    rr(c, 19.5, 21.5, 61, 85, 4); c.stroke();
    c.fillStyle = INK;
    for (const [x, y] of [[23, 25], [77, 25], [23, 103], [77, 103]]) {
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-3, -3, 6, 6); c.restore();
      dot(c, x, y, 1.2, RED);
    }
  } else if (f < 38) {
    frame(c, RED, '#f6dcd4');
    flower(c, f - 34);
  } else {
    frame(c, INK, '#d8e3f1');
    season(c, f - 38);
  }
}

// ---------- Steine als Bilder ----------
let cache = {};
let count = 0;
export function clearSprites() { cache = {}; count = 0; }
export const spriteCount = () => count;

export function tileMetrics(w) {
  const h = w * RATIO, d = Math.max(2, w * DEPTH), r = w * 0.11;
  return { w, h, d, r };
}

// kleiner, wiederholbarer Zufall – jede Front bekommt ihre eigene Maserung
function seeded(n) {
  let a = (n * 2654435761) >>> 0;
  return () => { a = (a * 1103515245 + 12345) >>> 0; return a / 4294967296; };
}

// Bild mit derselben Form wie src, aber eingefärbt (Farbe oder Verlauf).
function tinted(src, fill) {
  const t = makeCanvas(src.width, src.height), x = t.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = fill; x.fillRect(0, 0, t.width, t.height);
  return t;
}

// Alles außer der (verschobenen) Form – für Innenschatten und Lichtkanten.
function outside(src, dx, dy, color) {
  const t = makeCanvas(src.width, src.height), x = t.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, t.width, t.height);
  x.globalCompositeOperation = 'destination-out';
  x.drawImage(src, dx, dy);
  return t;
}

function goldFill(c, w, h) {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#fbecb8'); g.addColorStop(0.22, '#d8ab4f'); g.addColorStop(0.45, '#9f7429');
  g.addColorStop(0.62, '#efd185'); g.addColorStop(0.8, '#b8893a'); g.addColorStop(1, '#7f5a1f');
  return g;
}

// Weiche, wolkige Struktur: ein winziges Zufallsbild, weich hochskaliert.
function clouds(c, W, H, cols, rows, rgb, maxAlpha, rnd) {
  const t = makeCanvas(cols, rows), x = t.getContext('2d');
  const img = x.createImageData(cols, rows);
  for (let i = 0; i < cols * rows; i++) {
    img.data[i * 4] = rgb[0]; img.data[i * 4 + 1] = rgb[1]; img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = Math.round(Math.pow(rnd(), 1.6) * maxAlpha * 255);
  }
  x.putImageData(img, 0, 0);
  c.imageSmoothingEnabled = true;
  c.drawImage(t, -W / cols, -H / rows, W + (2 * W) / cols, H + (2 * H) / rows);
}

// feines Korn wie bei echtem Material
function grain(c, W, H, amp, rnd) {
  const img = c.getImageData(0, 0, W, H), p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const n = (rnd() - 0.5) * amp;
    p[i] += n; p[i + 1] += n; p[i + 2] += n * 0.8;
  }
  c.putImageData(img, 0, 0);
}

// Licht auf den Seiten: die rechte Seite liegt tiefer im Schatten als die untere.
function shadeSides(s, w, h, d, r) {
  s.globalCompositeOperation = 'source-atop';
  const gr = s.createLinearGradient(w - r * 0.5, 0, w + d, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.26)');
  s.fillStyle = gr; s.fillRect(w - r * 0.5, 0, d + r, h + d + 2);
  const gb = s.createLinearGradient(0, h - r * 0.5, 0, h + d);
  gb.addColorStop(0, 'rgba(255,255,255,0.08)'); gb.addColorStop(1, 'rgba(0,0,0,0.14)');
  s.fillStyle = gb; s.fillRect(0, h - r * 0.5, w + d + 2, d + r);
  s.globalCompositeOperation = 'source-over';
}

// Rückseiten: nah an der Fuge heller, nach außen tiefer; dazu helle und dunkle Wolken im Material.
export const BACKS = {
  red:  { name: 'Bordeaux', near: [146, 36, 42], far: [72, 12, 18], light: [210, 96, 88], dark: [38, 4, 8] },
  jade: { name: 'Jade', near: [54, 146, 104], far: [16, 80, 56], light: [120, 205, 160], dark: [4, 38, 24] },
};

// Steinkörper: dicke Elfenbein-Schicht, dahinter eine schmale farbige Rückseite – wie ein echter, zweischichtiger Stein.
function drawBody(c, w, h, d, r, rnd, back) {
  const B = BACKS[back] || BACKS.red;
  const W = Math.ceil(w + d + 2), H = Math.ceil(h + d + 2);
  const seam = 0.64, band = 0.1; // Anteil Elfenbein, Breite des weichen Übergangs
  const steps = Math.max(10, Math.round(d * 3));
  // Rückseite
  const bv = makeCanvas(W, H), j = bv.getContext('2d');
  for (let k = steps; k >= 0; k--) {
    const t = k / steps;
    if (t < seam - band) break;
    const u = Math.max(0, (t - seam) / (1 - seam));
    j.fillStyle = mixRGB(B.near, B.far, Math.pow(u, 0.8));
    rr(j, d * t, d * t, w, h, r); j.fill();
  }
  j.globalCompositeOperation = 'source-atop';
  clouds(j, W, H, 6, 8, B.light, 0.28, rnd);
  clouds(j, W, H, 14, 18, B.dark, 0.28, rnd);
  j.globalCompositeOperation = 'source-over';
  shadeSides(j, w, h, d, r);
  grain(j, W, H, 6, rnd);
  c.drawImage(bv, 0, 0);
  // Elfenbein; zur Fuge hin läuft es weich in die Rückseite über
  const iv = makeCanvas(W, H), v = iv.getContext('2d');
  for (let k = Math.floor(steps * seam); k >= 0; k--) {
    const t = k / steps;
    const ivory = [238 - 20 * (t / seam), 230 - 26 * (t / seam), 210 - 36 * (t / seam)];
    const f = t > seam - band ? (t - (seam - band)) / band : 0;
    v.globalAlpha = 1 - f * f;
    v.fillStyle = mixRGB(ivory, B.near, f * 0.5);
    rr(v, d * t, d * t, w, h, r); v.fill();
  }
  v.globalAlpha = 1;
  shadeSides(v, w, h, d, r);
  c.drawImage(iv, 0, 0);
  // Unterkante
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = Math.max(0.6, w * 0.006);
  rr(c, d, d, w, h, r); c.stroke();
}

// Elfenbein-Front: warm, ruhig gewölkt, weich gewölbte Kante ohne harte Linie.
function drawIvory(c, w, h, r, rnd) {
  const g = c.createLinearGradient(0, 0, w * 0.5, h);
  g.addColorStop(0, '#fefcf6'); g.addColorStop(0.55, '#f9f4e8'); g.addColorStop(1, '#f1e9d8');
  c.fillStyle = g;
  rr(c, 0, 0, w, h, r); c.fill();
  c.save();
  rr(c, 0, 0, w, h, r); c.clip();
  clouds(c, w, h, 5, 6, [180, 140, 80], 0.04, rnd);
  clouds(c, w, h, 10, 12, [255, 255, 250], 0.16, rnd);
  // sanftes Licht von oben links
  const rg = c.createRadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, w * 1.0);
  rg.addColorStop(0, 'rgba(255,255,255,0.4)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rg; c.fillRect(0, 0, w, h);
  // gewölbte Kante: viele feine Züge ergeben einen weichen Übergang
  const edge = c.createLinearGradient(0, 0, w, h);
  edge.addColorStop(0, 'rgb(255,255,255)'); edge.addColorStop(0.45, 'rgba(255,255,255,0)');
  edge.addColorStop(0.55, 'rgba(110,78,34,0)'); edge.addColorStop(1, 'rgb(110,78,34)');
  c.strokeStyle = edge;
  const band = w * 0.07;
  for (let i = 1; i <= 7; i++) {
    c.globalAlpha = 0.09;
    c.lineWidth = (band * 2 * i) / 7;
    rr(c, 0, 0, w, h, r); c.stroke();
  }
  c.globalAlpha = 1;
  c.restore();
  // hauchfeine Kante, damit benachbarte Steine sich trennen
  c.strokeStyle = 'rgba(120,90,48,0.28)'; c.lineWidth = Math.max(0.6, w * 0.006);
  rr(c, 0.3, 0.3, w - 0.6, h - 0.6, r); c.stroke();
}

// Motiv: ins Elfenbein graviert und mit Farbe gefüllt – feine Schnittkante, leicht vertiefte Füllung.
function drawEnamel(c, face, w, h, theme) {
  const M = makeCanvas(w, h), m = M.getContext('2d');
  m.scale(w / 100, h / 128);
  drawFace(m, face, theme);
  const u = w / 100;
  // Schnittkante im Elfenbein
  const cut = tinted(M, '#5e4421');
  const cr = Math.max(0.4, u * 0.4);
  c.globalAlpha = 0.3;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    c.drawImage(cut, Math.cos(a) * cr, Math.sin(a) * cr);
  }
  c.globalAlpha = 1;
  // Füllung
  const E = makeCanvas(w, h), e = E.getContext('2d');
  e.drawImage(M, 0, 0);
  e.globalCompositeOperation = 'source-atop';
  const sh = Math.max(0.45, u * 0.5);
  e.globalAlpha = 0.38; e.drawImage(outside(M, sh, sh, '#000'), 0, 0);          // Schatten der Schnittwand oben links
  e.globalAlpha = 0.2; e.drawImage(outside(M, -sh * 0.8, -sh * 0.8, '#fff'), 0, 0); // Licht an der Wand unten rechts
  e.globalAlpha = 1;
  const lg = e.createRadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, w);
  lg.addColorStop(0, 'rgba(255,255,255,0.12)'); lg.addColorStop(1, 'rgba(0,0,0,0.08)');
  e.fillStyle = lg; e.fillRect(0, 0, w, h);
  c.drawImage(E, 0, 0);
}

// Ein Stein samt Seitenflächen. Front bei (0,0), Seiten ragen nach rechts unten um d heraus.
export function tileSprite(face, wpx, helpers, back, theme) {
  const key = `${face}|${wpx}|${helpers ? 1 : 0}|${back || 'red'}|${theme || 'classic'}`;
  if (cache[key]) return cache[key];
  const { w, h, d, r } = tileMetrics(wpx);
  const cv = makeCanvas(w + d + 2, h + d + 2);
  const c = cv.getContext('2d');
  const rnd = seeded(face + 101);
  drawBody(c, w, h, d, r, rnd, back);
  drawIvory(c, w, h, r, rnd);
  if (face >= 0) {
    drawEnamel(c, face, w, h, theme);
    // Ecken-Zahl: fein graviert (helle Kante unten rechts)
    c.save();
    c.scale(w / 100, h / 128);
    c.globalAlpha = 0.8; c.translate(0.6, 0.6);
    drawCorner(c, face, helpers, '#fffaf0', theme);
    c.translate(-0.6, -0.6); c.globalAlpha = 1;
    drawCorner(c, face, helpers, undefined, theme);
    c.restore();
  }
  grain(c, Math.ceil(w), Math.ceil(h), 5, rnd);
  count++;
  return (cache[key] = cv);
}

// Schatten eines Steins: dichter Kontaktschatten an der Kante und weicher, weiter Schlagschatten.
// So sieht man auf einen Blick, welche Steine höher liegen. Gezeichnet ab (-pad, -pad) relativ zur Front.
export function shadowSprite(wpx) {
  const key = `shadow|${wpx}`;
  if (cache[key]) return cache[key];
  const { w, h, d, r } = tileMetrics(wpx);
  const soft = w * 0.2, pad = Math.ceil(soft * 2 + d * 3);
  const cv = makeCanvas(w + pad * 2, h + pad * 2);
  const c = cv.getContext('2d');
  const drop = (dx, dy, blur, col) => {
    c.shadowColor = col; c.shadowBlur = blur; c.shadowOffsetX = 10000; c.shadowOffsetY = 0;
    c.fillStyle = '#000';
    rr(c, pad + dx - 10000, pad + dy, w, h, r); c.fill();
  };
  drop(d * 2.1, d * 2.6, soft, 'rgba(24,14,4,0.42)');
  drop(d * 1.15, d * 1.35, w * 0.05, 'rgba(24,14,4,0.5)');
  cv.pad = pad;
  return (cache[key] = cv);
}

// Einfärbung der Front: ausgewählt, blockiert, Tipp.
const DIM = [0, 0.16, 0.3, 0.46]; // Abdunkeln: aus, schwach, mittel, stark
export function overlaySprite(kind, wpx) {
  const key = `ov|${kind}|${wpx}`;
  if (cache[key]) return cache[key];
  const { w, h, r } = tileMetrics(wpx);
  const cv = makeCanvas(w + 1, h + 1);
  const c = cv.getContext('2d');
  rr(c, 0, 0, w, h, r);
  if (kind.startsWith('dim')) { c.fillStyle = `rgba(40,30,14,${DIM[+kind.slice(3)] || 0})`; c.fill(); }
  else if (kind === 'sel') {
    // warmes Licht auf der Front, eingefasst von einem doppelten Goldrahmen
    const g = c.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, h * 0.7);
    g.addColorStop(0, 'rgba(255,236,170,0.10)'); g.addColorStop(1, 'rgba(226,170,70,0.34)');
    c.fillStyle = g; c.fill();
    const lw = Math.max(2, w * 0.055);
    c.strokeStyle = goldFill(c, w, h); c.lineWidth = lw;
    rr(c, lw / 2, lw / 2, w - lw, h - lw, r); c.stroke();
    c.strokeStyle = 'rgba(120,80,20,0.55)'; c.lineWidth = Math.max(0.8, w * 0.01);
    rr(c, lw + 1, lw + 1, w - lw * 2 - 2, h - lw * 2 - 2, r * 0.7); c.stroke();
  } else if (kind === 'hint') {
    c.fillStyle = 'rgba(120,220,170,0.28)'; c.fill();
    c.strokeStyle = '#3fbf86'; c.lineWidth = Math.max(2, w * 0.05);
    rr(c, c.lineWidth / 2, c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth, r); c.stroke();
  } else if (kind === 'bad') {
    c.fillStyle = 'rgba(200,60,60,0.22)'; c.fill();
    c.strokeStyle = 'rgba(190,50,50,0.85)'; c.lineWidth = Math.max(2, w * 0.04);
    rr(c, c.lineWidth / 2, c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth, r); c.stroke();
  }
  return (cache[key] = cv);
}

function mixRGB(a, b, t) {
  const m = (i) => Math.round(a[i] + (b[i] - a[i]) * t);
  return `rgb(${m(0)},${m(1)},${m(2)})`;
}
