/* ==========================================================================
   FRONTON RACKET CHALLENGE - installable application (PWA)
   Installation, updates and the "no internet" notices. It is separate from the
   game: it only asks in which state the game is. If anything here fails or the
   browser does not support it, the game works as a normal page.

   It is loaded after translations.js (t) and game.js (frontonGame).
   ========================================================================== */
'use strict';

const PWA_CONFIG = {
  /* DEVELOPMENT. false: with Live Server (localhost or 127.0.0.1) there is no
     offline copy, so you always see your last changes, and a copy left by an
     earlier test is removed. The records are never touched.
     To test: set it to true, or add ?pwa=1 to the address just for that tab. */
  enableOnLocalhost: false,

  // Minimum time between two searches for a new version (minutes)
  updateCheckMinutes: 30
};

(() => {
  const find = (selector) => document.querySelector(selector);
  const isLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const isWebPage = location.protocol.startsWith('http') && window.isSecureContext;

  const hasMatch = () => Boolean(window.frontonGame) && ['playing', 'paused'].includes(window.frontonGame.state);
  const isInMenus = () => !window.frontonGame || window.frontonGame.state === 'menu';

  /* ---------- Short messages ---------- */

  let messageTimer = 0;

  /** key: text of translations.js, so it also follows a change of language. */
  function showMessage(key) {
    const box = find('#pwaMessage');
    box.dataset.i18n = key;
    box.textContent = t(key);
    box.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => { box.hidden = true; }, 5000);
  }

  /* ---------- Without internet ---------- */

  function setupConnection() {
    const update = () => { find('#offlineBadge').hidden = navigator.onLine; };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();

    // In the capture phase, before the link or the game react. The other ways
    // to share (system menu, copy, image) also work without internet.
    document.addEventListener('click', (event) => {
      if (navigator.onLine || !event.target.closest('a[data-link], [data-action="share-whatsapp"]')) return;
      event.preventDefault();
      event.stopPropagation();
      showMessage('pwa.needsConnection');
    }, true);
  }

  /* ---------- Installation ---------- */

  let installPrompt = null; // given by the browser when it can install

  const isInstalledApp = () => window.navigator.standalone === true ||
    ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay']
      .some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches && !document.fullscreenElement);

  /** Which instructions are useful here, or null if it cannot be installed. */
  function installGuide() {
    const agent = navigator.userAgent;
    // An iPad presents itself as a Mac, but with a touch screen
    const isIpad = /Macintosh/.test(agent) && navigator.maxTouchPoints > 1;
    if (/iPhone|iPad|iPod/.test(agent) || isIpad) return 'ios';
    if (/Android/.test(agent)) return 'android';
    if (/Chrome\//.test(agent) && !/OPR\//.test(agent)) return 'desktop'; // Chrome and Edge
    // Safari on a Mac can install since version 17
    const safari = agent.match(/Macintosh.*Version\/(\d+).*Safari\//);
    return safari && Number(safari[1]) >= 17 ? 'mac' : null;
  }

  function updateInstallButton() {
    const canInstall = isWebPage && window.top === window.self && !isInstalledApp() &&
      Boolean(installPrompt || installGuide());
    find('#installButton').hidden = !canInstall;
  }

  function showInstallInstructions() {
    const guide = installGuide();
    document.querySelectorAll('[data-install-guide]').forEach((block) => {
      block.hidden = !block.dataset.installGuide.split(' ').includes(guide);
    });
    window.frontonGame.ui.show('install');
  }

  async function installApp() {
    if (!installPrompt) {
      showInstallInstructions();
      return;
    }
    const prompt = installPrompt;
    installPrompt = null; // each one can only be used once
    try {
      await prompt.prompt();
      await prompt.userChoice; // accepted or not, 'appinstalled' does the rest
    } catch (error) {
      showInstallInstructions();
    }
    updateInstallButton();
  }

  function setupInstallation() {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault(); // it is shown only when the player asks for it
      installPrompt = event;
      updateInstallButton();
    });
    window.addEventListener('appinstalled', () => {
      installPrompt = null;
      find('#installButton').hidden = true;
    });
    window.matchMedia('(display-mode: standalone)').addEventListener('change', updateInstallButton);
    find('#installButton').addEventListener('click', installApp);
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape' && !find('#screen-install').hidden) window.frontonGame.ui.show('menu');
    });
    updateInstallButton();
    // Asks the browser not to delete the records when it needs space
    if (isInstalledApp() && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
  }

  /* ---------- Offline copy and updates ---------- */

  let registration = null;
  let postponed = null;       // version for which the player chose "later"
  let mustReload = false;     // a new version is active: reload when possible
  let isReloading = false;
  let lastCheck = 0;

  const waitingVersion = () => registration && registration.waiting;

  /** The notice and the reload only happen in the menus, never in a match. */
  function refreshUpdate() {
    if (mustReload && isInMenus() && !isReloading) {
      isReloading = true; // only once
      location.reload();
      return;
    }
    const waiting = waitingVersion();
    // Without an active copy there is nothing older to replace
    find('#updateNotice').hidden = !(waiting && registration.active && waiting !== postponed && isInMenus() && !mustReload);
  }

  function reloadWhenSafe() {
    mustReload = true;
    refreshUpdate();
  }

  function watchInstalling(worker) {
    if (worker) worker.addEventListener('statechange', refreshUpdate);
  }

  /** "Update" button. The service worker checks the other open windows first. */
  function acceptUpdate() {
    const waiting = waitingVersion();
    if (!waiting) return;
    postponed = waiting; // hides the notice and avoids a second click
    refreshUpdate();
    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') reloadWhenSafe();
    });
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => {
      if (event.data !== 'busy') return;
      postponed = null;
      showMessage('pwa.otherWindow');
      refreshUpdate();
    };
    waiting.postMessage({ type: 'ACTIVATE_UPDATE' }, [channel.port2]);
  }

  function checkForUpdate() {
    const now = Date.now();
    if (!registration || !navigator.onLine || now - lastCheck < PWA_CONFIG.updateCheckMinutes * 60000) return;
    lastCheck = now;
    registration.update().catch(() => {}); // no internet: next time
  }

  async function registerServiceWorker() {
    const { serviceWorker } = navigator;
    // On the first visit there is no copy in use, so there is nothing to reload
    const hadVersion = Boolean(serviceWorker.controller);
    serviceWorker.addEventListener('controllerchange', () => { if (hadVersion) reloadWhenSafe(); });
    // Another window wants to update: does this one have a match open?
    serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'HAS_MATCH' && event.ports[0]) event.ports[0].postMessage(hasMatch());
    });
    try {
      registration = await serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    } catch (error) {
      console.warn('[pwa.js] The offline copy is not available:', error.message);
      return;
    }
    lastCheck = Date.now(); // registering already looks for a new version
    watchInstalling(registration.installing);
    registration.addEventListener('updatefound', () => watchInstalling(registration.installing));
    refreshUpdate();

    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
    // Every change of screen is a chance to show the notice or to hide it
    const observer = new MutationObserver(refreshUpdate);
    document.querySelectorAll('.screen').forEach((screen) => {
      observer.observe(screen, { attributes: true, attributeFilter: ['hidden'] });
    });
    find('#updateButton').addEventListener('click', acceptUpdate);
    find('#updateLaterButton').addEventListener('click', () => {
      postponed = waitingVersion();
      refreshUpdate();
    });
  }

  /** Development: removes the copy of this game. Never the localStorage. */
  async function removeServiceWorker() {
    try {
      const scope = new URL('./', location.href).href;
      const all = await navigator.serviceWorker.getRegistrations();
      await Promise.all(all.filter((item) => item.scope === scope).map((item) => item.unregister()));
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith('fronton-racket-challenge-')).map((name) => caches.delete(name)));
    } catch (error) {
      // Storage not available: there was nothing to remove.
    }
  }

  function setupServiceWorker() {
    if (!('serviceWorker' in navigator) || !isWebPage) return;
    const isEnabled = !isLocalhost || PWA_CONFIG.enableOnLocalhost || new URLSearchParams(location.search).get('pwa') === '1';
    if (!isEnabled) removeServiceWorker();
    // After the game has loaded, so that the download does not slow it down
    else if (document.readyState === 'complete') registerServiceWorker();
    else window.addEventListener('load', registerServiceWorker);
  }

  // Each part is independent: a problem in one does not stop the others.
  for (const setup of [setupConnection, setupInstallation, setupServiceWorker]) {
    try {
      setup();
    } catch (error) {
      console.warn('[pwa.js]', error);
    }
  }
})();
