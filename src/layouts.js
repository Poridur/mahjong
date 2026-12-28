// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Anordnungen der Steine. Jede Ebene ist ein Raster in ganzen Steinen ('X' = Stein),
// dx/dy verschieben die Ebene in halben Steinen. „extra“ sind einzelne Steine in halben Einheiten [x, y, z].
// Intern liegt jeder Stein auf einem Raster aus halben Steinen und bedeckt 2×2 Felder.

const full = (w, h) => Array.from({ length: h }, () => 'X'.repeat(w));

export const LAYOUTS = [
  {
    id: 'turtle', name: 'Schildkröte',
    layers: [
      { z: 0, dx: 2, dy: 0, rows: [
        'XXXXXXXXXXXX',
        '..XXXXXXXX..',
        '.XXXXXXXXXX.',
        'XXXXXXXXXXXX',
        'XXXXXXXXXXXX',
        '.XXXXXXXXXX.',
        '..XXXXXXXX..',
        'XXXXXXXXXXXX',
      ] },
      { z: 1, dx: 8, dy: 2, rows: full(6, 6) },
      { z: 2, dx: 10, dy: 4, rows: full(4, 4) },
      { z: 3, dx: 12, dy: 6, rows: full(2, 2) },
    ],
    extra: [[0, 7, 0], [26, 7, 0], [28, 7, 0], [13, 7, 4]],
  },
  {
    id: 'pyramid', name: 'Pyramide',
    layers: [
      { z: 0, dx: 0, dy: 0, rows: full(12, 6) },
      { z: 1, dx: 2, dy: 2, rows: full(10, 4) },
      { z: 2, dx: 4, dy: 4, rows: full(8, 2) },
      { z: 3, dx: 6, dy: 5, rows: full(6, 1) },
    ],
  },
  {
    id: 'fortress', name: 'Festung',
    layers: [
      { z: 0, dx: 0, dy: 0, rows: [
        'XXXXXXXXXXXXXX',
        'X............X',
        'X.XXXXXXXXXX.X',
        'X.X..XXXX..X.X',
        'X.X..XXXX..X.X',
        'X.XXXXXXXXXX.X',
        'X............X',
        'XXXXXXXXXXXXXX',
      ] },
      { z: 1, dx: 0, dy: 0, rows: [
        'XXXXXXXXXXXXXX',
        'X............X',
        'X............X',
        'X.....XX.....X',
        'X.....XX.....X',
        'X............X',
        'X............X',
        'XXXXXXXXXXXXXX',
      ] },
      { z: 2, dx: 0, dy: 0, rows: [
        'XX..........XX',
        'X............X',
        '..............',
        '..............',
        '..............',
        '..............',
        'X............X',
        'XX..........XX',
      ] },
      { z: 3, dx: 0, dy: 0, rows: [
        'X............X',
        '..............',
        '..............',
        '..............',
        '..............',
        '..............',
        '..............',
        'X............X',
      ] },
    ],
  },
  {
    id: 'butterfly', name: 'Schmetterling',
    layers: [
      { z: 0, dx: 0, dy: 0, rows: [
        'XXX........XXX',
        'XXXXX....XXXXX',
        '.XXXXXXXXXXXX.',
        '...XXXXXXXX...',
        '...XXXXXXXX...',
        '.XXXXXXXXXXXX.',
        'XXXXX....XXXXX',
        'XXX........XXX',
      ] },
      { z: 1, dx: 0, dy: 0, rows: [
        '.X..........X.',
        '.XXX......XXX.',
        '..XXX.XX.XXX..',
        '.....XXXX.....',
        '.....XXXX.....',
        '..XXX.XX.XXX..',
        '.XXX......XXX.',
        '.X..........X.',
      ] },
      { z: 2, dx: 0, dy: 0, rows: [
        '..............',
        '..X........X..',
        '......XX......',
        '......XX......',
        '......XX......',
        '......XX......',
        '..X........X..',
        '..............',
      ] },
      { z: 3, dx: 12, dy: 6, rows: full(2, 2) },
    ],
  },
  {
    id: 'bridge', name: 'Brücke',
    layers: [
      { z: 0, dx: 0, dy: 0, rows: [
        'XX..........XX',
        'XXX........XXX',
        'XXXXXXXXXXXXXX',
        'XXXXXXXXXXXXXX',
        'XXXXXXXXXXXXXX',
        'XXXXXXXXXXXXXX',
        'XXX........XXX',
        'XX..........XX',
      ] },
      { z: 1, dx: 0, dy: 0, rows: [
        'XX..........XX',
        'XX..........XX',
        '...XXXXXXXX...',
        '...XXXXXXXX...',
        '...XXXXXXXX...',
        '...XXXXXXXX...',
        'XX..........XX',
        'XX..........XX',
      ] },
      { z: 2, dx: 8, dy: 6, rows: full(6, 2) },
    ],
    extra: [[1, 1, 2], [25, 1, 2], [1, 13, 2], [25, 13, 2]],
  },
];

// Liefert die Positionen [x, y, z] in halben Steinen.
export function layoutPositions(def) {
  const out = [];
  for (const L of def.layers) {
    L.rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === 'X') out.push([L.dx + c * 2, L.dy + r * 2, L.z]);
    });
  }
  for (const e of def.extra || []) out.push(e.slice());
  return out;
}

export const layoutById = (id) => LAYOUTS.find((l) => l.id === id) || LAYOUTS[0];
