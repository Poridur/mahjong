// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Ersatz für Funktionen, die ältere Safari-Versionen (bis iOS 12) nicht kennen.
// Wird vor allem anderen geladen.

// <dialog> gibt es erst ab Safari 15.4: einfache Nachbildung von showModal/close/returnValue.
if (typeof HTMLDialogElement !== 'function' || !HTMLDialogElement.prototype.showModal) {
  document.documentElement.classList.add('no-dialog');
  const backdrop = document.createElement('div');
  backdrop.className = 'dlg-backdrop';
  document.body.appendChild(backdrop);
  const openCount = () => document.querySelectorAll('dialog[open]').length;

  Array.prototype.forEach.call(document.querySelectorAll('dialog'), (dlg) => {
    dlg.returnValue = '';
    Object.defineProperty(dlg, 'open', { get: () => dlg.hasAttribute('open') });
    dlg.showModal = () => {
      dlg.setAttribute('open', '');
      backdrop.style.display = 'block';
    };
    dlg.close = (value) => {
      if (!dlg.hasAttribute('open')) return;
      dlg.removeAttribute('open');
      if (value !== undefined) dlg.returnValue = value;
      if (!openCount()) backdrop.style.display = 'none';
      const ev = document.createEvent('Event');
      ev.initEvent('close', false, false);
      dlg.dispatchEvent(ev);
    };
    const form = dlg.querySelector('form[method="dialog"]');
    if (!form) return;
    let clicked = null;
    form.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button') : null;
      if (b) clicked = b;
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      // Ohne geklickten Knopf (Return-Taste) zählt wie im Browser der erste Knopf.
      const b = clicked || form.querySelector('button');
      clicked = null;
      dlg.close(b ? b.value : '');
    });
  });
}
