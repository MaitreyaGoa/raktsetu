/* Rotary Blood Bank Goa: PWA helpers
   - registers the service worker and shows "Update ready" when a new version is deployed
   - shows an "Install app" banner (Android/desktop Chrome prompt, iPhone/iPad instructions)
   - app badge count on the home-screen icon */
(function () {
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua);
  const KEY = 'rbbg_install_dismissed';
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let deferred = null; const listeners = new Set();
  const notify = () => listeners.forEach(f => { try { f(); } catch (e) {} });

  /* service worker + update flow */
  function register() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').then(reg => {
      const ask = w => {
        if (!w || !navigator.serviceWorker.controller) return;
        window.UI && UI.toast('Update ready', 'Tap here to load the latest version.');
        const t = document.querySelector('.toasts .toast:last-child');
        if (t) { t.style.cursor = 'pointer'; t.onclick = () => w.postMessage('skipWaiting'); }
      };
      if (reg.waiting) ask(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') ask(w); }); });
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  }

  /* install */
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; window._bip = e; notify(); showBanner(); });
  window.addEventListener('appinstalled', () => { deferred = null; window._bip = null; hideBanner(); window.UI && UI.toast('Installed', 'Rotary Blood Bank Goa is on your home screen.', 'ok'); notify(); });
  const canInstall = () => !isStandalone() && (!!deferred || (isIOS && isSafari));

  async function install() {
    if (deferred) { deferred.prompt(); const r = await deferred.userChoice.catch(() => ({})); deferred = null; window._bip = null; hideBanner(); notify(); return r && r.outcome === 'accepted'; }
    if (isIOS) { iosHelp(); return false; }
    window.UI && UI.toast('Install from your browser menu', 'Open the browser menu (⋮) and choose "Install app" or "Add to Home screen".');
    return false;
  }
  function iosHelp() {
    const share = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:-4px"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4M12 2v13"/></svg>';
    UI.modal(`<h3>Add to your iPhone</h3><p class="muted small" style="margin:6px 0 18px">Install Rotary Blood Bank Goa in three taps:</p>
      <ol style="display:grid;gap:14px;padding-left:20px;margin-bottom:20px">
        <li>Tap the <b>Share</b> button ${share} at the bottom of Safari.</li>
        <li>Scroll and tap <b>Add to Home Screen</b>.</li>
        <li>Tap <b>Add</b>. Then open the app from your home screen and allow notifications.</li></ol>
      <button class="btn btn-primary btn-block" data-close>Got it</button>`);
  }

  function showBanner() {
    if (!canInstall() || document.getElementById('installBar')) return;
    const until = +get(KEY) || 0; if (Date.now() < until) return;
    const bar = document.createElement('div'); bar.id = 'installBar'; bar.className = 'install-bar glass';
    bar.innerHTML = `<img src="assets/mark.webp" alt="" width="44" height="44"><div class="tx"><b>Install the app</b><span>Get blood alerts straight on your home screen</span></div>
      <button class="btn btn-primary btn-sm" id="ibGo">Install</button><button class="ib-x" id="ibX" aria-label="Not now">✕</button>`;
    document.body.appendChild(bar);
    bar.querySelector('#ibGo').onclick = install;
    bar.querySelector('#ibX').onclick = () => { set(KEY, String(Date.now() + 7 * 864e5)); hideBanner(); };
  }
  function hideBanner() { const b = document.getElementById('installBar'); b && b.remove(); }

  /* home-screen badge */
  function badge(n) { try { if (n > 0 && navigator.setAppBadge) navigator.setAppBadge(n); else if (navigator.clearAppBadge) navigator.clearAppBadge(); } catch (e) {} }

  const css = document.createElement('style');
  css.textContent = `.install-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom));z-index:70;width:min(520px,calc(100% - 24px));display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;border-radius:22px;animation:ibIn .5s cubic-bezier(.2,.8,.2,1)}
  body.has-tabbar .install-bar{bottom:calc(100px + env(safe-area-inset-bottom))}
  .install-bar img{width:44px;height:44px;flex:none}.install-bar .tx{flex:1;min-width:0}.install-bar b{display:block;font-size:.94rem}.install-bar span{display:block;font-size:.78rem;color:var(--mute)}
  .install-bar .ib-x{width:32px;height:32px;border-radius:10px;color:var(--faint);flex:none}@keyframes ibIn{from{opacity:0;transform:translate(-50%,20px)}}`;
  document.head.appendChild(css);

  window.PWA = { register, install, canInstall, isStandalone, isIOS, badge, onChange: f => listeners.add(f), showBanner };
  register();
  window.addEventListener('load', () => setTimeout(() => { if (isIOS && isSafari) showBanner(); }, 2500));
})();
