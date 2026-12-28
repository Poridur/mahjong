// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Gemeinsame Zeichen-Werkzeuge für alle Motiv-Sätze (Einheiten: Front 100 × 128).

// Emaille-Farben: Lapis, Zinnober, Jade, Gold
export const INK = '#1a3d7c';
export const RED = '#b8222b';
export const GREEN = '#0f7a50';
export const GOLD = '#c89b3c';
export const CJK = '"Hiragino Mincho ProN", "Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", serif';
export const NUM = 'Baskerville, "Libre Baskerville", Georgia, serif';

// Abgerundetes Rechteck als Pfad (ctx.roundRect gibt es erst ab Safari 16).
export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export const OCHRE = '#c2882c';
export const BROWN = '#6e4a24';
export const TAU = Math.PI * 2;

export function ellipse(c, x, y, rx, ry, rot) {
  c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(rx, ry);
  c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.restore();
}
export function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
export function ring(c, x, y, r, lw, col) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }

// Spitzes Blatt (Mandelform) von r0 bis r1 in Richtung a, halbe Breite hw.
export function leafPath(c, x, y, a, r0, r1, hw) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const P = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v];
  const m = (r0 + r1) / 2;
  const p0 = P(r0, 0), p1 = P(r1, 0), q1 = P(m, hw * 1.6), q2 = P(m, -hw * 1.6);
  c.beginPath(); c.moveTo(p0[0], p0[1]);
  c.quadraticCurveTo(q1[0], q1[1], p1[0], p1[1]);
  c.quadraticCurveTo(q2[0], q2[1], p0[0], p0[1]);
  c.closePath();
}

// feine Linie ins Motiv schneiden (zeigt das Elfenbein)
export function cut(c, draw, lw) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.strokeStyle = '#000'; c.lineWidth = lw; c.lineCap = 'round';
  draw(); c.stroke();
  c.restore();
}

export function text(c, s, x, y, size, color, font) {
  c.fillStyle = color;
  c.font = `${font ? '' : 'bold '}${size}px ${font || CJK}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(s, x, y);
}

// Rahmen mit kleinen Eckornamenten und zart getöntem Feld (Blumen rosé, Jahreszeiten blau) – so erkennt man die Gruppe auf einen Blick
export function frame(c, col, tint) {
  c.fillStyle = tint;
  rr(c, 8, 8, 84, 112, 6); c.fill();
  c.strokeStyle = col; c.lineWidth = 2.4;
  rr(c, 8, 8, 84, 112, 6); c.stroke();
  c.lineWidth = 0.8;
  rr(c, 10.5, 10.5, 79, 107, 4.5); c.stroke();
  c.fillStyle = col;
  for (const [x, y] of [[10.5, 10.5], [89.5, 10.5], [10.5, 117.5], [89.5, 117.5]]) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-1.6, -1.6, 3.2, 3.2); c.restore(); }
}

export function stem(c, x0, y0, x1, y1, bend) {
  c.strokeStyle = GREEN; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + bend, (y0 + y1) / 2, x1, y1); c.stroke();
}
export function leaf(c, x, y, a, len, hw) {
  c.fillStyle = GREEN; leafPath(c, x, y, a, 0, len, hw); c.fill();
  cut(c, () => { c.beginPath(); c.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2); c.lineTo(x + Math.cos(a) * (len - 2), y + Math.sin(a) * (len - 2)); }, 0.45);
}

