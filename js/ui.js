/* RaktSetu UI helpers: icons, formatting, toasts, modals, notifications. */
(function () {
  const P = {
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    scale: '<path d="M12 3v18M5 7h14M5 7l-3 7a4 4 0 0 0 6 0zM19 7l-3 7a4 4 0 0 0 6 0zM8 21h8"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    drop: '<path d="M12 2.7s-7 7.8-7 12.3a7 7 0 0 0 14 0c0-4.5-7-12.3-7-12.3z"/>',
    hospital: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M12 9v6M9 12h6"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    wa: '<path d="M3 21l1.6-4.8A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.3-1.3-2-1-1 .8a4 4 0 0 1-2.3-2.3l.8-1-1-2z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
    pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4M12 17h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    megaphone: '<path d="m3 11 18-5v12L3 14z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    sparkle: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };
  const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmtDate = d => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? d : x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const fmtShort = d => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? d : x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
  function ago(t) {
    const s = Math.max(1, (Date.now() - t) / 1000);
    if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago'; if (s < 604800) return Math.floor(s / 86400) + ' d ago';
    return fmtShort(t);
  }
  function dueLabel(d) {
    if (!d) return 'ASAP';
    const days = Math.ceil((new Date(d).setHours(23, 59) - Date.now()) / 864e5);
    if (days < 0) return 'Overdue'; if (days === 0) return 'Today'; if (days === 1) return 'Tomorrow'; return 'In ' + days + ' days';
  }
  const urgTag = u => `<span class="chip tag-${String(u || 'urgent').toLowerCase()}">${u === 'Emergency' ? icon('zap') : u === 'Planned' ? icon('cal') : icon('clock')}${esc(u || 'Urgent')}</span>`;
  const statusLabel = { pending: 'Awaiting verification', approved: 'Live · donors alerted', fulfilled: 'Fulfilled', rejected: 'Not approved', closed: 'Closed' };
  const statusTag = s => `<span class="chip st-${s}">${s === 'approved' ? '<span class="pulse-dot ok"></span>' : ''}${statusLabel[s] || s}</span>`;
  const telLink = m => 'tel:+91' + String(m || '').replace(/\D/g, '').slice(-10);
  const waLink = (m, text) => 'https://wa.me/91' + String(m || '').replace(/\D/g, '').slice(-10) + (text ? '?text=' + encodeURIComponent(text) : '');

  function toast(title, body = '', kind = '') {
    let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + kind;
    t.innerHTML = `<div class="ti">${icon(kind === 'ok' ? 'check' : kind === 'err' ? 'alert' : 'bell')}</div><div><b>${esc(title)}</b>${body ? `<p>${esc(body)}</p>` : ''}</div>`;
    box.appendChild(t); setTimeout(() => { t.style.transition = 'opacity .4s, transform .4s'; t.style.opacity = 0; t.style.transform = 'translateY(-10px)'; setTimeout(() => t.remove(), 400); }, 4200);
  }
  function modal(html, onMount) {
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    const close = () => { w.remove(); document.removeEventListener('keydown', k); };
    const k = e => { if (e.key === 'Escape') close(); };
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', k); document.body.appendChild(w); onMount && onMount(w.firstElementChild, close); return close;
  }
  function ask(title, body, yes = 'Confirm') {
    return new Promise(res => { let done = false; const close = modal(`<h3>${esc(title)}</h3><p class="muted small" style="margin:6px 0 18px">${esc(body)}</p><div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" data-close>Cancel</button><button class="btn btn-primary" style="flex:1" id="askYes">${esc(yes)}</button></div>`, (m, c) => { m.querySelector('#askYes').onclick = () => { done = true; c(); res(true); }; });
      const iv = setInterval(() => { if (!document.querySelector('#askYes')) { clearInterval(iv); if (!done) res(false); } }, 250); });
  }
  function seg(el, value, onChange) {
    $$('button', el).forEach(b => { b.type = 'button'; b.classList.toggle('on', b.dataset.v === value); b.onclick = () => { $$('button', el).forEach(x => x.classList.remove('on')); b.classList.add('on'); el.dataset.value = b.dataset.v; onChange && onChange(b.dataset.v); }; });
    el.dataset.value = value || '';
  }
  function groupPicker(el, value, onChange) {
    el.innerHTML = RS.GROUPS.map(g => `<button type="button" data-v="${g}" aria-label="Blood group ${g}">${g}</button>`).join('');
    seg(el, value, onChange);
  }
  function countUp(el, to, dur = 1400) {
    const start = performance.now(); to = +to || 0;
    const step = t => { const p = Math.min(1, (t - start) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4))).toLocaleString('en-IN'); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function reveal() {
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 }) : null;
    $$('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('in'));
  }
  /* Notifications: in-app toast always; a system notification when allowed. */
  async function sysNotify(title, body, url) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return false;
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      const opts = { body, icon: 'assets/icon-192.png', badge: 'assets/icon-192.png', tag: 'rs-' + title, data: { url: url || location.href }, vibrate: [120, 60, 120] };
      if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
      return true;
    } catch (e) { return false; }
  }
  function registerSW() { /* handled by js/pwa.js */ }
  function previewBadge() { return RS.LIVE ? '' : `<span class="preview-badge" title="Demo data saved only in this browser">${icon('sparkle')}<span>Preview mode</span></span>`; }

  window.UI = { icon, esc, $, $$, fmtDate, fmtShort, ago, dueLabel, urgTag, statusTag, statusLabel, telLink, waLink, toast, modal, ask, seg, groupPicker, countUp, reveal, sysNotify, registerSW, previewBadge };
})();
