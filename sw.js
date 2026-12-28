// Mahjong – Copyright (C) 2026 Poridur
// SPDX-License-Identifier: GPL-3.0-or-later

// Offline-Betrieb: Die App läuft ausschließlich aus dem Speicher.
// Das Internet wird nur bei der Erstinstallation und beim Knopf „Nach Updates suchen“ benutzt.
// Diese Datei bitte möglichst nie ändern – neue Versionen kommen über version.json.
const CACHE = 'mahjong-app';
const STAGING = 'mahjong-staging';

async function download(cacheName) {
  const manifest = await (await fetch('version.json', { cache: 'no-store' })).json();
  await caches.delete(cacheName);
  const cache = await caches.open(cacheName);
  for (const f of manifest.files) {
    const res = await fetch(f, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${f}: ${res.status}`);
    await cache.put(new Request(new URL(f, self.registration.scope)), res);
  }
  return manifest.version;
}

async function copyCache(from, to) {
  const src = await caches.open(from);
  await caches.delete(to);
  const dst = await caches.open(to);
  for (const req of await src.keys()) await dst.put(req, await src.match(req));
  await caches.delete(from);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    // Nur beim allerersten Mal herunterladen; vorhandene Installation bleibt unangetastet.
    const existing = await caches.open(CACHE);
    if (!(await existing.keys()).length) await download(CACHE);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Ausschließlich aus dem Speicher antworten. Nur was dort fehlt, wird aus dem Netz geholt.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const url = new URL(e.request.url);
    const hit = await cache.match(url.href, { ignoreSearch: true })
      || (e.request.mode === 'navigate' && await cache.match(new URL('./', self.registration.scope).href));
    return hit || fetch(e.request);
  })());
});

// Manuelles Update aus den Einstellungen.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'update') return;
  const port = e.ports[0];
  e.waitUntil((async () => {
    let remote;
    try {
      remote = await (await fetch('version.json', { cache: 'no-store' })).json();
    } catch {
      return port.postMessage({ status: 'offline' });
    }
    try {
      const localRes = await (await caches.open(CACHE)).match(new URL('version.json', self.registration.scope).href);
      const local = localRes ? await localRes.json() : null;
      if (local && local.version === remote.version) return port.postMessage({ status: 'current', version: local.version });
      const version = await download(STAGING); // erst komplett laden, dann umschalten
      await copyCache(STAGING, CACHE);
      port.postMessage({ status: 'updated', version });
    } catch (err) {
      await caches.delete(STAGING);
      port.postMessage({ status: 'error', message: String(err) });
    }
  })());
});
