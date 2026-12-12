/* ==========================================================================
   FRONTON RACKET CHALLENGE - service worker
   Keeps a copy of the game in the device, so that it opens without internet,
   and replaces the whole copy at once when there is a new version.

   EVERY TIME YOU PUBLISH A CHANGE in any file of the game, do ONE of these:
     a) run:  node tools/update-version.js     (updates BUILD by itself)
     b) or change CACHE_VERSION by hand, for example to 'v1.0.1'
   Without it, the people who already have the game keep the previous version.

   The records and preferences are in localStorage. This file cannot even read
   it: they are never affected by the updates or by the cleaning of copies.
   ========================================================================== */
'use strict';

const CACHE_VERSION = 'v1.0.0';
const BUILD = '8af46993'; // written by tools/update-version.js

const CACHE_PREFIX = 'fronton-racket-challenge-';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}-${BUILD}`;

/* Without these the game cannot run: if one fails, this version is not
   installed and the previous one keeps working. './' is index.html.       */
const CORE_ASSETS = [
  './',
  './style.css',
  './translations.js',
  './game.js',
  './pwa.js',
  './manifest.webmanifest'
];

/* The game has a drawing for each missing picture, so one of these can fail.
   It is tried again the next time it is needed.                            */
const OPTIONAL_ASSETS = [
  './assets/optimized/fr-logo.webp',
  './assets/optimized/wolf.webp',
  './assets/optimized/paddle-classic.webp',
  './assets/optimized/paddle-fire.webp',
  './assets/optimized/paddle-control.webp',
  './assets/optimized/favicon-32.png',
  './assets/optimized/apple-touch-icon.png',
  './assets/optimized/icon-192.png',
  './assets/optimized/icon-512.png',
  './assets/optimized/maskable-512.png'
];

const toUrl = (path) => new URL(path, self.location).href;
const HOME = toUrl('./');
const OWN_FILES = new Set([...CORE_ASSETS, ...OPTIONAL_ASSETS].map(toUrl));

/* ---------- Install: download the whole version ---------- */

/** Downloads a file, skipping the browser's own cache, and stores it. */
async function store(cache, path) {
  let response = await fetch(toUrl(path), { cache: 'reload' });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  // Browsers reject a stored redirection as an answer for a page
  if (response.redirected) {
    response = new Response(await response.blob(), { status: 200, headers: response.headers });
  }
  await cache.put(toUrl(path), response);
}

/**
 * A new deployment could arrive in the middle of the download, and the files
 * would be a mixture. If sw.js is no longer this one, this version is dropped.
 */
async function checkSameDeployment() {
  const response = await fetch(toUrl('./sw.js'), { cache: 'no-store' });
  const text = await response.text();
  if (!text.includes(`'${CACHE_VERSION}'`) || !text.includes(`'${BUILD}'`)) {
    throw new Error('A newer version was published during the download');
  }
}

async function install() {
  try {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(CORE_ASSETS.map((path) => store(cache, path)));
    await Promise.allSettled(OPTIONAL_ASSETS.map((path) => store(cache, path)));
    await checkSameDeployment();
  } catch (error) {
    await caches.delete(CACHE_NAME); // nothing half done is left
    throw error;
  }
}

self.addEventListener('install', (event) => {
  // There is no skipWaiting() here: a new version waits for the player.
  event.waitUntil(install());
});

/* ---------- Activate: remove the copies of older versions ---------- */

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const old = names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME);
    await Promise.all(old.map((name) => caches.delete(name)));
  })());
});

/* ---------- Fetch: answer from the copy ---------- */

/** The game, always from this version. Other pages go to the internet. */
async function answerPage(request, url) {
  const isGame = url.origin + url.pathname === HOME || url.origin + url.pathname === toUrl('./index.html');
  if (isGame) {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(HOME)) || fetch(request);
  }
  try {
    return await fetch(request);
  } catch (error) {
    return Response.redirect(HOME); // no internet: to the game
  }
}

async function answerFile(request, file) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(file);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') await cache.put(file, response.clone()).catch(() => {});
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(HOME)) return;
  if (request.mode === 'navigate') {
    event.respondWith(answerPage(request, url));
    return;
  }
  // Only the files of the lists. Anything else is left to the browser, and a
  // missing file gives its real error, never index.html.
  const file = url.origin + url.pathname;
  if (OWN_FILES.has(file)) event.respondWith(answerFile(request, file));
});

/* ---------- Update accepted by the player (message from pwa.js) ----------
   Keep the names of the messages: the page that sends them may belong to the
   previous version of the game.                                            */

/** Is there a match open in that window? A frozen window does not answer. */
function hasMatch(client) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => resolve(event.data === true);
    setTimeout(() => resolve(false), 800);
    client.postMessage({ type: 'HAS_MATCH' }, [channel.port2]);
  });
}

async function activateUpdate(event) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const others = windows.filter((client) => client.url.startsWith(HOME) && client.id !== event.source.id);
  const isBusy = (await Promise.all(others.map(hasMatch))).includes(true);
  if (event.ports[0]) event.ports[0].postMessage(isBusy ? 'busy' : 'activating');
  if (!isBusy) await self.skipWaiting();
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'ACTIVATE_UPDATE') event.waitUntil(activateUpdate(event));
});
