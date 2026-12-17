/* RaktSetu data layer.
   One API, two backends:
   - PREVIEW (no Firebase keys): everything lives in this browser's localStorage,
     seeded with demo data. Shared between index/app/admin pages on the same site,
     so a request raised in the app shows up in admin and its alert comes back.
   - LIVE: Firebase Auth (Google, or mobile number + password) + Cloud Firestore. */
(function () {
  const C = window.RS_CONFIG || {};
  const LIVE = !!(C.firebase && C.firebase.apiKey);
  const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  const RECEIVES_FROM = {
    'O-': ['O-'], 'O+': ['O+', 'O-'], 'A-': ['A-', 'O-'], 'A+': ['A+', 'A-', 'O+', 'O-'],
    'B-': ['B-', 'O-'], 'B+': ['B+', 'B-', 'O+', 'O-'], 'AB-': ['AB-', 'A-', 'B-', 'O-'], 'AB+': GROUPS.slice()
  };
  const donorsFor = g => RECEIVES_FROM[g] || [];
  const canGiveTo = g => GROUPS.filter(r => RECEIVES_FROM[r].includes(g));
  const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => 'RS-' + Array.from({ length: 6 }, () => ALPH[Math.floor(Math.random() * ALPH.length)]).join('');
  const now = () => Date.now();
  const digits = m => String(m || '').replace(/\D/g, '').slice(-10);
  const isAdminEmail = e => (C.admins || []).map(x => x.toLowerCase()).includes(String(e || '').toLowerCase());
  const DAY = 864e5;

  /* Who should see a broadcast */
  function relevant(b, me) {
    if (!me) return false;
    if (b.by && b.by === me.uid) return false;   // never alert the person who raised the request
    if (b.uids && b.uids.includes(me.uid)) return true;
    if (b.city && me.city && b.city.toLowerCase() !== String(me.city).toLowerCase()) return false;
    const roles = me.roles || [];
    switch (b.audience) {
      case 'all': return true;
      case 'donors': return roles.includes('donor');
      case 'receivers': return roles.includes('receiver');
      case 'matching': return roles.includes('donor') && me.available !== false && (b.groups || []).includes(me.bloodGroup);
      default: return false;
    }
  }
  function nextEligible(me) {
    if (!me || !me.lastDonation) return 0;
    const gap = (me.gender === 'F' ? 120 : 90) * DAY;
    return new Date(me.lastDonation).getTime() + gap;
  }
  function audienceCount(users, a) {
    return users.filter(u => u.active !== false && relevant({ ...a, uids: a.uids || [] }, u)).length;
  }
  function computeStats(users, reqs) {
    const act = users.filter(u => u.active !== false);
    const byGroup = Object.fromEntries(GROUPS.map(g => [g, 0]));
    act.forEach(u => { if ((u.roles || []).includes('donor') && byGroup[u.bloodGroup] != null) byGroup[u.bloodGroup]++; });
    const done = reqs.filter(r => r.status === 'fulfilled');
    return {
      donors: act.filter(u => (u.roles || []).includes('donor')).length,
      members: act.length,
      live: reqs.filter(r => r.status === 'approved').length,
      pending: reqs.filter(r => r.status === 'pending').length,
      fulfilled: done.length,
      units: done.reduce((s, r) => s + (+r.units || 0), 0),
      byGroup, updatedAt: now()
    };
  }

  /* ---------------- PREVIEW backend (localStorage) ---------------- */
  function localBackend() {
    const KEY = 'rs_db_v2', SKEY = 'rs_session', AKEY = 'rs_admin';
    let mem = null; const subs = new Set();
    const ls = {
      get(k) { try { return localStorage.getItem(k); } catch (e) { return ls._m[k] ?? null; } },
      set(k, v) { try { localStorage.setItem(k, v); } catch (e) { ls._m[k] = v; } },
      del(k) { try { localStorage.removeItem(k); } catch (e) { delete ls._m[k]; } }, _m: {}
    };
    function db() {
      if (mem) return mem;
      try { mem = JSON.parse(ls.get(KEY)); } catch (e) { mem = null; }
      if (!mem || !mem.users) { mem = seed(); persist(); }
      return mem;
    }
    function persist() { ls.set(KEY, JSON.stringify(mem)); emit(); }
    function emit() { subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
    window.addEventListener('storage', e => { if (e.key === KEY) { mem = null; emit(); } if (e.key === SKEY) emit(); });
    const id = () => Math.random().toString(36).slice(2, 10) + now().toString(36).slice(-4);
    const wait = (v) => new Promise(r => setTimeout(() => r(v), 180));
    const meUid = () => ls.get(SKEY);
    const me = () => db().users.find(u => u.uid === meUid() && u.active !== false) || null;
    const clone = o => JSON.parse(JSON.stringify(o));
    const strip = u => { if (!u) return u; const c = clone(u); delete c.password; return c; };

    return {
      mode: 'preview',
      subscribe(f) { subs.add(f); return () => subs.delete(f); },
      async googleSignIn() {
        // Preview only: pretend Google returned an account.
        let g = null; try { g = JSON.parse(ls.get('rs_guser')); } catch (e) {}
        if (!g) { g = { uid: 'g' + id(), name: 'Preview Member', email: 'preview@example.com', photo: '' }; ls.set('rs_guser', JSON.stringify(g)); }
        const u = db().users.find(x => x.uid === g.uid); if (u && u.active === false) throw new Error('This account is paused. Please contact the Life Drop admin.');
        ls.set(SKEY, g.uid); emit(); return wait(strip(u) || null);
      },
      async mobileSignIn(mobile, pw) {
        // Preview only: accounts live in this browser (rs_musers: mobile -> {uid, pw}).
        const m = digits(mobile); if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        let accs = {}; try { accs = JSON.parse(ls.get('rs_musers')) || {}; } catch (e) {}
        const a = accs[m]; if (!a || a.pw !== pw) throw new Error('Mobile number or password is incorrect.');
        const u = db().users.find(x => x.uid === a.uid); if (u && u.active === false) throw new Error('This account is paused. Please contact the Life Drop admin.');
        ls.set('rs_guser', JSON.stringify({ uid: a.uid, name: '', email: '', photo: '', mobile: m })); ls.set(SKEY, a.uid); emit(); return wait(strip(u) || null);
      },
      async mobileSignUp(mobile, pw) {
        const m = digits(mobile); if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        if ((pw || '').length < 6) throw new Error('Password must be at least 6 characters.');
        let accs = {}; try { accs = JSON.parse(ls.get('rs_musers')) || {}; } catch (e) {}
        if (accs[m]) throw new Error('This mobile number is already registered. Please sign in.');
        const uid_ = 'm' + id(); accs[m] = { uid: uid_, pw }; ls.set('rs_musers', JSON.stringify(accs));
        ls.set('rs_guser', JSON.stringify({ uid: uid_, name: '', email: '', photo: '', mobile: m })); ls.set(SKEY, uid_); emit(); return wait(null);
      },
      async authUser() { const id_ = meUid(); if (!id_) return null; let g = null; try { g = JSON.parse(ls.get('rs_guser')); } catch (e) {} return g && g.uid === id_ ? g : { uid: id_, name: '', email: '', photo: '' }; },
      async completeProfile(p) {
        const d = db(); const a = await this.authUser(); if (!a) throw new Error('Please sign in first.');
        const m = a.mobile || digits(p.mobile); if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        const u = { uid: a.uid, code: newCode(), name: p.name.trim(), email: a.email || '', login: a.mobile ? 'mobile' : 'google', photo: a.photo || '', mobile: m, gender: p.gender, age: +p.age || null,
          bloodGroup: p.bloodGroup, roles: p.roles, city: p.city.trim(), area: (p.area || '').trim(), lastDonation: p.lastDonation || '',
          available: p.roles.includes('donor'), active: true, createdAt: now() };
        d.users = d.users.filter(x => x.uid !== a.uid); d.users.push(u); persist(); return wait(strip(u));
      },
      async logout() { ls.del(SKEY); emit(); },
      async enablePush() { return false; },
      async me() { return strip(me()); },
      async updateMe(patch) { const u = me(); if (!u) throw new Error('Not signed in'); Object.assign(u, patch); persist(); return strip(u); },
      async createRequest(r) {
        const u = me(); const d = db();
        // Admin review is paused: a request goes live at once and alerts all matching donors.
        const req = { ...r, id: id(), by: u.uid, byName: u.name, byCode: u.code, byMobile: u.mobile, status: 'approved', createdAt: now(), approvedAt: now() };
        d.requests.unshift(req); d.broadcasts.unshift({ ...makeBroadcast(req, { audience: 'matching' }, id()), by: u.uid }); persist(); return wait(req.id);
      },
      async myRequests() { const u = me(); return clone(db().requests.filter(r => r.by === u.uid)); },
      async liveRequests() { return clone(db().requests.filter(r => r.status === 'approved')); },
      async getRequest(rid) { const r = db().requests.find(x => x.id === rid); return r ? clone(r) : null; },
      async respond(rid) {
        const u = me(); const d = db();
        if (!d.responses.some(x => x.requestId === rid && x.uid === u.uid))
          d.responses.push({ requestId: rid, uid: u.uid, name: u.name, mobile: u.mobile, bloodGroup: u.bloodGroup, city: u.city, at: now() });
        persist(); return wait(true);
      },
      async hasResponded(rid) { const u = me(); return db().responses.some(x => x.requestId === rid && x.uid === u.uid); },
      async responses(rid) { return clone(db().responses.filter(x => x.requestId === rid)); },
      async closeMyRequest(rid, status) {
        const r = db().requests.find(x => x.id === rid); if (r && r.by === meUid()) { r.status = status; r.closedAt = now(); db().broadcasts.forEach(b => { if (b.requestId === rid) b.active = false; }); persist(); }
      },
      async feed() { const u = me(); return clone(db().broadcasts.filter(b => relevant(b, u)).sort((a, b) => b.createdAt - a.createdAt)); },
      async publicStats() { const d = db(); return computeStats(d.users, d.requests); },
      async publicLive() { return clone(db().broadcasts.filter(b => b.kind === 'request' && b.active !== false).sort((a, b) => b.createdAt - a.createdAt)); },
      admin: {
        async googleSignIn() { const e = (C.admins || [])[0] || 'admin'; ls.set(AKEY, e); emit(); return { email: e }; },
        async logout() { ls.del(AKEY); emit(); },
        async current() { const e = ls.get(AKEY); return e ? { email: e } : null; },
        async users() { return db().users.map(strip); },
        async requests() { return clone(db().requests); },
        async broadcasts() { return clone(db().broadcasts.sort((a, b) => b.createdAt - a.createdAt)); },
        async responses(rid) { return clone(db().responses.filter(x => x.requestId === rid)); },
        async approve(rid, a) {
          const d = db(); const r = d.requests.find(x => x.id === rid);
          r.status = 'approved'; r.approvedAt = now();
          d.broadcasts.unshift(makeBroadcast(r, a, id())); persist(); return wait(true);
        },
        async renotify(rid, a) { const d = db(); const r = d.requests.find(x => x.id === rid); d.broadcasts.unshift(makeBroadcast(r, a, id())); persist(); },
        async reject(rid, reason) { const r = db().requests.find(x => x.id === rid); r.status = 'rejected'; r.reason = reason || ''; persist(); },
        async setStatus(rid, status) { const d = db(); const r = d.requests.find(x => x.id === rid); r.status = status; r.closedAt = now(); d.broadcasts.forEach(b => { if (b.requestId === rid) b.active = false; }); persist(); },
        async setUser(uid, patch) { const u = db().users.find(x => x.uid === uid); Object.assign(u, patch); persist(); },
        async announce(a) { db().broadcasts.unshift({ id: id(), kind: 'announce', title: a.title, body: a.body, audience: a.audience, city: a.city || '', uids: [], active: true, createdAt: now() }); persist(); },
        async resetDemo() { mem = seed(); persist(); }
      }
    };
  }

  function makeBroadcast(r, a, bid) {
    const groups = a.groups && a.groups.length ? a.groups : donorsFor(r.bloodGroup);
    return {
      id: bid, kind: 'request', requestId: r.id, active: true, createdAt: now(),
      title: a.title || `${r.bloodGroup} blood needed · ${r.hospital}`,
      body: a.body || `${r.units} donor(s) needed (${r.donationType || 'whole blood'}) by ${fmtDate(r.neededBy)} at ${r.hospital}${String(r.hospital).toLowerCase().includes(String(r.city).toLowerCase()) ? '' : ', ' + r.city}.`,
      bloodGroup: r.bloodGroup, groups, component: r.donationType || r.component || 'Whole blood', donationType: r.donationType || '', operation: r.operation || '', units: +r.units || 1,
      hospital: r.hospital, place: r.city, neededBy: r.neededBy, urgency: r.urgency || 'Urgent',
      audience: a.audience || 'matching', city: a.city || '', uids: a.uids || []
    };
  }
  function fmtDate(d) { if (!d) return 'soon'; try { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); } catch (e) { return d; } }

  /* ---------------- LIVE backend (Firebase) ---------------- */
  function firebaseBackend() {
    const V = '10.12.5'; let ready = null; const subs = new Set(); let unsub = null;
    const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
    function fb() {
      if (!ready) ready = (async () => {
        for (const m of ['app', 'auth', 'firestore']) await load(`https://www.gstatic.com/firebasejs/${V}/firebase-${m}-compat.js`);
        if (!firebase.apps.length) firebase.initializeApp(C.firebase);
        const auth = firebase.auth(), db = firebase.firestore();
        await auth.getRedirectResult().catch(() => {});
        await new Promise(r => { const u = auth.onAuthStateChanged(() => { u(); r(); }); });
        auth.onAuthStateChanged(() => { watch(); emit(); });
        watch();
        return { auth, db, FV: firebase.firestore.FieldValue };
      })();
      return ready;
    }
    function emit() { subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
    function watch() {
      if (unsub) { unsub(); unsub = null; }
      if (!firebase.auth().currentUser) return;
      let first = true;
      unsub = firebase.firestore().collection('broadcasts').orderBy('createdAt', 'desc').limit(1)
        .onSnapshot(() => { if (first) { first = false; return; } emit(); }, () => {});
    }
    const email = m => digits(m) + '@' + (C.loginDomain || 'members.raktsetu.app');
    const docs = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
    const uid = () => firebase.auth().currentUser && firebase.auth().currentUser.uid;
    const friendly = e => {
      const c = (e && e.code) || '';
      if (c.includes('unauthorized-domain')) return new Error('This website address is not yet allowed for Google sign-in. Please contact the Life Drop admin.');
      if (c.includes('network-request-failed')) return new Error('No internet connection. Please try again.');
      if (c.includes('email-already-in-use')) return new Error('This mobile number is already registered. Please sign in.');
      if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-email')) return new Error('Mobile number or password is incorrect.');
      if (c.includes('operation-not-allowed')) return new Error('Mobile sign-in is not switched on yet. Please use Continue with Google, or contact the Life Drop admin.');
      if (c.includes('weak-password')) return new Error('Password must be at least 6 characters.');
      if (c.includes('too-many-requests')) return new Error('Too many attempts. Please wait a minute and try again.');
      if (c.includes('permission-denied')) return new Error('Permission denied. Please contact the Life Drop admin.');
      return e instanceof Error ? e : new Error(String(e));
    };
    const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { throw friendly(e); } };

    const api = {
      mode: 'live',
      subscribe(f) { subs.add(f); fb(); return () => subs.delete(f); },
      googleSignIn: guard(async () => {
        const { auth, db } = await fb(); const prov = new firebase.auth.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
        try { await auth.signInWithPopup(prov); }
        catch (e) {
          const c = (e && e.code) || '';
          if (c.includes('popup-closed') || c.includes('cancelled-popup')) return null;
          if (c.includes('popup-blocked') || c.includes('operation-not-supported')) { await auth.signInWithRedirect(prov); return null; }
          throw e;
        }
        const s = await db.collection('users').doc(auth.currentUser.uid).get();
        if (s.exists && s.data().active === false) { await auth.signOut(); throw new Error('This account is paused. Please contact the Life Drop admin.'); }
        return s.exists ? s.data() : null;
      }),
      // Mobile + password: Firebase Email/Password provider with <mobile>@<loginDomain> as the login. No SMS or email is sent.
      mobileSignIn: guard(async (mobile, pw) => {
        const m = digits(mobile); if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        const { auth, db } = await fb(); await auth.signInWithEmailAndPassword(email(m), pw);
        const s = await db.collection('users').doc(auth.currentUser.uid).get();
        if (s.exists && s.data().active === false) { await auth.signOut(); throw new Error('This account is paused. Please contact the Life Drop admin.'); }
        return s.exists ? s.data() : null;
      }),
      mobileSignUp: guard(async (mobile, pw) => {
        const m = digits(mobile); if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        const { auth } = await fb(); await auth.createUserWithEmailAndPassword(email(m), pw); return null;
      }),
      async authUser() {
        const { auth } = await fb(); const u = auth.currentUser; if (!u) return null;
        const dom = '@' + (C.loginDomain || 'members.raktsetu.app'); const mob = (u.email || '').endsWith(dom) ? u.email.slice(0, -dom.length) : '';
        return { uid: u.uid, name: u.displayName || '', email: mob ? '' : (u.email || ''), photo: u.photoURL || '', mobile: mob };
      },
      completeProfile: guard(async p => {
        const { auth, db } = await fb(); const a = await api.authUser(); if (!a) throw new Error('Please sign in first.');
        const m = a.mobile || digits(p.mobile); if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        const u = { uid: a.uid, code: newCode(), name: p.name.trim(), email: a.email || '', login: a.mobile ? 'mobile' : 'google', photo: a.photo || '', mobile: m, gender: p.gender, age: +p.age || null,
          bloodGroup: p.bloodGroup, roles: p.roles, city: p.city.trim(), area: (p.area || '').trim(), lastDonation: p.lastDonation || '',
          available: p.roles.includes('donor'), active: true, createdAt: now() };
        await db.collection('users').doc(u.uid).set(u); emit(); return u;
      }),
      async logout() { const { auth } = await fb(); await auth.signOut(); },
      async me() { const { db } = await fb(); if (!uid()) return null; const s = await db.collection('users').doc(uid()).get(); const d = s.exists ? s.data() : null; return d && d.active !== false ? d : null; },
      updateMe: guard(async patch => { const { db } = await fb(); await db.collection('users').doc(uid()).update(patch); return api.me(); }),
      createRequest: guard(async r => {
        // Admin review is paused: the request goes live at once and a 'matching donors' alert is written with it.
        // The Cloud Function (functions/index.js) turns that alert into a home-screen push on each matching donor's phone.
        const { db } = await fb(); const u = await api.me();
        const ref = db.collection('requests').doc(); const bref = db.collection('broadcasts').doc();
        const req = { ...r, by: u.uid, byName: u.name, byCode: u.code, byMobile: u.mobile, status: 'approved', createdAt: now(), approvedAt: now() };
        const batch = db.batch(); batch.set(ref, req); batch.set(bref, { ...makeBroadcast({ ...req, id: ref.id }, { audience: 'matching' }, bref.id), by: u.uid });
        await batch.commit(); return ref.id;
      }),
      async myRequests() { const { db } = await fb(); return docs(await db.collection('requests').where('by', '==', uid()).get()).sort((a, b) => b.createdAt - a.createdAt); },
      async liveRequests() { const { db } = await fb(); return docs(await db.collection('requests').where('status', '==', 'approved').get()); },
      async getRequest(id) { const { db } = await fb(); try { const s = await db.collection('requests').doc(id).get(); return s.exists ? { id: s.id, ...s.data() } : null; } catch (e) { return null; } },
      respond: guard(async id => {
        const { db } = await fb(); const u = await api.me();
        await db.collection('requests').doc(id).collection('responses').doc(u.uid).set({ requestId: id, uid: u.uid, name: u.name, mobile: u.mobile, bloodGroup: u.bloodGroup, city: u.city, at: now() });
        return true;
      }),
      async hasResponded(id) { const { db } = await fb(); try { return (await db.collection('requests').doc(id).collection('responses').doc(uid()).get()).exists; } catch (e) { return false; } },
      async responses(id) { const { db } = await fb(); try { return docs(await db.collection('requests').doc(id).collection('responses').get()); } catch (e) { return []; } },
      closeMyRequest: guard(async (id, status) => {
        const { db } = await fb(); await db.collection('requests').doc(id).update({ status, closedAt: now() });
        const bs = await db.collection('broadcasts').where('requestId', '==', id).where('by', '==', uid()).get();
        await Promise.all(bs.docs.map(d => d.ref.update({ active: false }).catch(() => {})));
      }),
      // Home-screen alerts: register this phone with Firebase Cloud Messaging and save its token on the member.
      async enablePush() {
        const vapid = (C.push && C.push.vapidKey) || ''; if (!vapid || !uid() || !('serviceWorker' in navigator) || !('PushManager' in window)) return false;
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
        try {
          const { db, FV } = await fb();
          if (!firebase.messaging) await load(`https://www.gstatic.com/firebasejs/${V}/firebase-messaging-compat.js`);
          if (firebase.messaging.isSupported && !firebase.messaging.isSupported()) return false;
          const reg = await navigator.serviceWorker.register('sw.js');
          const token = await firebase.messaging().getToken({ vapidKey: vapid, serviceWorkerRegistration: reg });
          if (!token) return false;
          await db.collection('users').doc(uid()).update({ fcmTokens: FV.arrayUnion(token), pushAt: now() });
          return true;
        } catch (e) { console.warn('push', e); return false; }
      },
      async feed() { const { db } = await fb(); const u = await api.me(); const s = await db.collection('broadcasts').orderBy('createdAt', 'desc').limit(60).get(); return docs(s).filter(b => relevant(b, u)); },
      async publicStats() { const { db } = await fb(); try { const s = await db.collection('meta').doc('stats').get(); return s.exists ? s.data() : computeStats([], []); } catch (e) { return computeStats([], []); } },
      async publicLive() { const { db } = await fb(); try { return docs(await db.collection('broadcasts').where('active', '==', true).limit(30).get()).filter(b => b.kind === 'request').sort((a, b) => b.createdAt - a.createdAt); } catch (e) { return []; } },
      admin: {
        googleSignIn: guard(async () => {
          const { auth } = await fb(); const prov = new firebase.auth.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
          try { await auth.signInWithPopup(prov); }
          catch (e) { const c = (e && e.code) || ''; if (c.includes('popup-closed') || c.includes('cancelled-popup')) return null; if (c.includes('popup-blocked')) { await auth.signInWithRedirect(prov); return null; } throw e; }
          const u = auth.currentUser;
          if (!isAdminEmail(u.email) || !u.emailVerified) { const em = u.email; await auth.signOut(); throw new Error(em + ' is not a Life Drop admin. Sign in with ' + (C.admins || [])[0] + '.'); }
          return { email: u.email };
        }),
        async logout() { const { auth } = await fb(); await auth.signOut(); },
        async current() { const { auth } = await fb(); const u = auth.currentUser; return u && u.emailVerified && isAdminEmail(u.email) ? { email: u.email } : null; },
        async users() { const { db } = await fb(); return docs(await db.collection('users').get()).map(u => ({ ...u, uid: u.uid || u.id })); },
        async requests() { const { db } = await fb(); return docs(await db.collection('requests').get()).sort((a, b) => b.createdAt - a.createdAt); },
        async broadcasts() { const { db } = await fb(); return docs(await db.collection('broadcasts').orderBy('createdAt', 'desc').limit(100).get()); },
        async responses(id) { return api.responses(id); },
        approve: guard(async (id, a) => {
          const { db } = await fb(); const r = await api.getRequest(id);
          await db.collection('requests').doc(id).update({ status: 'approved', approvedAt: now() });
          const ref = db.collection('broadcasts').doc(); await ref.set(makeBroadcast({ ...r, id }, a, ref.id));
          await api.admin.refreshStats();
        }),
        renotify: guard(async (id, a) => { const { db } = await fb(); const r = await api.getRequest(id); const ref = db.collection('broadcasts').doc(); await ref.set(makeBroadcast({ ...r, id }, a, ref.id)); }),
        reject: guard(async (id, reason) => { const { db } = await fb(); await db.collection('requests').doc(id).update({ status: 'rejected', reason: reason || '' }); await api.admin.refreshStats(); }),
        setStatus: guard(async (id, status) => {
          const { db } = await fb(); await db.collection('requests').doc(id).update({ status, closedAt: now() });
          const bs = await db.collection('broadcasts').where('requestId', '==', id).get();
          await Promise.all(bs.docs.map(d => d.ref.update({ active: false }))); await api.admin.refreshStats();
        }),
        setUser: guard(async (u, patch) => { const { db } = await fb(); await db.collection('users').doc(u).update(patch); await api.admin.refreshStats(); }),
        announce: guard(async a => { const { db } = await fb(); const ref = db.collection('broadcasts').doc(); await ref.set({ id: ref.id, kind: 'announce', title: a.title, body: a.body, audience: a.audience, city: a.city || '', uids: [], active: true, createdAt: now() }); }),
        async refreshStats() { const { db } = await fb(); const [u, r] = await Promise.all([api.admin.users(), api.admin.requests()]); await db.collection('meta').doc('stats').set(computeStats(u, r)); },
        async resetDemo() { throw new Error('Not available in live mode.'); }
      }
    };
    return api;
  }

  /* No demo data: the app starts empty (preview mode included). */
  function seed() { return { users: [], requests: [], broadcasts: [], responses: [], v: 2 }; }

  const backend = LIVE ? firebaseBackend() : localBackend();
  window.RS = Object.assign(backend, { LIVE, GROUPS, RECEIVES_FROM, donorsFor, canGiveTo, relevant, nextEligible, audienceCount, computeStats, digits, cfg: C, DAY });
})();
