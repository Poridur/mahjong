// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Dezente, synthetisch erzeugte Klänge (keine Audiodateien nötig).
export class Sound {
  constructor(enabled) { this.enabled = enabled; this.ctx = null; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.idleLater(0);
    }
  }

  // Audio-Hardware nach kurzer Stille wieder schlafen legen (spart Akku auf dem iPad).
  idleLater(secs) {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.ctx && this.ctx.state === 'running' && this.ctx.suspend(), (secs + 1.5) * 1000);
  }

  tone(freq, { at = 0, dur = 0.12, type = 'sine', gain = 0.08, slide = 0 } = {}) {
    if (!this.enabled() || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.idleLater(at + dur);
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // Antippen: kurzes, holziges Klacken
  select() { this.tone(1250, { dur: 0.035, type: 'triangle', gain: 0.05 }); this.tone(620, { dur: 0.05, type: 'triangle', gain: 0.04 }); }
  deselect() { this.tone(520, { dur: 0.05, type: 'triangle', gain: 0.03 }); }
  blocked() { this.tone(150, { dur: 0.08, type: 'triangle', gain: 0.05 }); }
  match(n) {
    const base = [523.25, 587.33, 659.25, 698.46, 783.99][n % 5];
    this.tone(base, { dur: 0.35, gain: 0.05 });
    this.tone(base * 1.5, { at: 0.07, dur: 0.45, gain: 0.04 });
  }
  undo() { this.tone(440, { dur: 0.1, type: 'triangle', gain: 0.05, slide: 0.75 }); }
  hint() { this.tone(880, { dur: 0.25, gain: 0.035 }); this.tone(1318.5, { at: 0.12, dur: 0.3, gain: 0.03 }); }
  shuffle() { for (let i = 0; i < 7; i++) this.tone(900 + Math.random() * 700, { at: i * 0.045, dur: 0.03, type: 'triangle', gain: 0.035 }); }
  stuck() { [392, 329.63].forEach((f, i) => this.tone(f, { at: i * 0.16, dur: 0.4, gain: 0.05 })); }
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => this.tone(f, { at: i * 0.09, dur: 0.7, gain: 0.045 }));
  }
}
