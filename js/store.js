/* RaktSetu data layer.
   One API, two backends:
   - PREVIEW (no Firebase keys): everything lives in this browser's localStorage,
     seeded with demo data. Shared between index/app/admin pages on the same site,
     so a request raised in the app shows up in admin and its alert comes back.
   - LIVE: Firebase Auth (mobile number + password) + Cloud Firestore. */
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
    const KEY = 'rs_db_v1', SKEY = 'rs_session', AKEY = 'rs_admin';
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
      async register(p) {
        const d = db(); const m = digits(p.mobile);
        if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        if (d.users.some(u => u.mobile === m)) throw new Error('This mobile number is already registered. Please sign in.');
        const u = { uid: id(), code: newCode(), name: p.name.trim(), mobile: m, password: p.password, gender: p.gender, age: +p.age || null,
          bloodGroup: p.bloodGroup, roles: p.roles, city: p.city.trim(), area: (p.area || '').trim(), lastDonation: p.lastDonation || '',
          available: p.roles.includes('donor'), active: true, createdAt: now() };
        d.users.push(u); ls.set(SKEY, u.uid); persist(); return wait(strip(u));
      },
      async login(mobile, password) {
        const u = db().users.find(x => x.mobile === digits(mobile));
        if (!u || u.password !== password) throw new Error('Mobile number or password is incorrect.');
        if (u.active === false) throw new Error('This account is paused. Please contact the Rotary admin.');
        ls.set(SKEY, u.uid); emit(); return wait(strip(u));
      },
      async logout() { ls.del(SKEY); emit(); },
      async me() { return strip(me()); },
      async updateMe(patch) { const u = me(); if (!u) throw new Error('Not signed in'); Object.assign(u, patch); persist(); return strip(u); },
      async createRequest(r) {
        const u = me(); const d = db();
        const req = { ...r, id: id(), by: u.uid, byName: u.name, byCode: u.code, byMobile: u.mobile, status: 'pending', createdAt: now() };
        d.requests.unshift(req); persist(); return wait(req.id);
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
        async login(email, pw) { if (pw !== 'demo') throw new Error('Preview mode: the admin password is "demo".'); ls.set(AKEY, email || 'admin'); emit(); return { email }; },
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
      title: a.title || `${r.bloodGroup} ${r.component || 'blood'} needed · ${r.hospital}`,
      body: a.body || `${r.units} unit(s) needed by ${fmtDate(r.neededBy)} at ${r.hospital}${String(r.hospital).toLowerCase().includes(String(r.city).toLowerCase()) ? '' : ', ' + r.city}.`,
      bloodGroup: r.bloodGroup, groups, component: r.component || 'Whole blood', units: +r.units || 1,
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
      if (c.includes('email-already-in-use')) return new Error('This mobile number is already registered. Please sign in.');
      if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return new Error('Mobile number / email or password is incorrect.');
      if (c.includes('weak-password')) return new Error('Password must be at least 6 characters.');
      if (c.includes('too-many-requests')) return new Error('Too many attempts. Please wait a minute and try again.');
      if (c.includes('permission-denied')) return new Error('Permission denied. Please contact the Rotary admin.');
      return e instanceof Error ? e : new Error(String(e));
    };
    const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { throw friendly(e); } };

    const api = {
      mode: 'live',
      subscribe(f) { subs.add(f); fb(); return () => subs.delete(f); },
      register: guard(async p => {
        const { auth, db } = await fb(); const m = digits(p.mobile);
        if (m.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
        const cred = await auth.createUserWithEmailAndPassword(email(m), p.password);
        const u = { uid: cred.user.uid, code: newCode(), name: p.name.trim(), mobile: m, gender: p.gender, age: +p.age || null, bloodGroup: p.bloodGroup,
          roles: p.roles, city: p.city.trim(), area: (p.area || '').trim(), lastDonation: p.lastDonation || '', available: p.roles.includes('donor'), active: true, createdAt: now() };
        await db.collection('users').doc(u.uid).set(u); emit(); return u;
      }),
      login: guard(async (mobile, pw) => {
        const { auth, db } = await fb(); const c = await auth.signInWithEmailAndPassword(email(mobile), pw);
        const s = await db.collection('users').doc(c.user.uid).get();
        if (s.exists && s.data().active === false) { await auth.signOut(); throw new Error('This account is paused. Please contact the Rotary admin.'); }
        return s.data();
      }),
      async logout() { const { auth } = await fb(); await auth.signOut(); },
      async me() { const { db } = await fb(); if (!uid()) return null; const s = await db.collection('users').doc(uid()).get(); const d = s.exists ? s.data() : null; return d && d.active !== false ? d : null; },
      updateMe: guard(async patch => { const { db } = await fb(); await db.collection('users').doc(uid()).update(patch); return api.me(); }),
      createRequest: guard(async r => {
        const { db } = await fb(); const u = await api.me();
        const ref = await db.collection('requests').add({ ...r, by: u.uid, byName: u.name, byCode: u.code, byMobile: u.mobile, status: 'pending', createdAt: now() });
        return ref.id;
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
      closeMyRequest: guard(async (id, status) => { const { db } = await fb(); await db.collection('requests').doc(id).update({ status, closedAt: now() }); }),
      async feed() { const { db } = await fb(); const u = await api.me(); const s = await db.collection('broadcasts').orderBy('createdAt', 'desc').limit(60).get(); return docs(s).filter(b => relevant(b, u)); },
      async publicStats() { const { db } = await fb(); try { const s = await db.collection('meta').doc('stats').get(); return s.exists ? s.data() : computeStats([], []); } catch (e) { return computeStats([], []); } },
      async publicLive() { const { db } = await fb(); try { return docs(await db.collection('broadcasts').where('active', '==', true).limit(30).get()).filter(b => b.kind === 'request').sort((a, b) => b.createdAt - a.createdAt); } catch (e) { return []; } },
      admin: {
        login: guard(async (em, pw) => { const { auth } = await fb(); if (!isAdminEmail(em)) throw new Error('This email is not on the admin list.'); await auth.signInWithEmailAndPassword(em, pw); return { email: em }; }),
        async logout() { const { auth } = await fb(); await auth.signOut(); },
        async current() { const { auth } = await fb(); const u = auth.currentUser; return u && isAdminEmail(u.email) ? { email: u.email } : null; },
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

  /* ---------------- demo seed ---------------- */
  function seed() {
    const first = ['Aarav', 'Rohan', 'Siddhesh', 'Pranav', 'Vishal', 'Nikhil', 'Sanket', 'Omkar', 'Kunal', 'Rahul', 'Aditya', 'Shubham', 'Neha', 'Pooja', 'Sneha', 'Ankita', 'Rutuja', 'Shruti', 'Prachi', 'Sanjana', 'Joel', 'Ryan', 'Clinton', 'Melissa', 'Sarah', 'Faisal', 'Imran', 'Ayesha'];
    const last = ['Naik', 'Gaonkar', 'Kamat', 'Prabhu', 'Parab', 'Sawant', 'Malik', 'Desai', 'Gawas', 'Shirodkar', 'Pereira', 'Fernandes', 'Dsouza', 'Rodrigues', 'Shaikh', 'Kerkar', 'Velip', 'Mandrekar', 'Halarnkar', 'Salgaonkar'];
    const cities = ['Bicholim', 'Bicholim', 'Bicholim', 'Mapusa', 'Panaji', 'Ponda', 'Margao', 'Sanquelim', 'Valpoi', 'Pernem', 'Vasco', 'Belagavi'];
    const wg = ['O+', 'O+', 'O+', 'B+', 'B+', 'B+', 'A+', 'A+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];
    let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; const pick = a => a[Math.floor(rnd() * a.length)];
    const t = now(); const users = [];
    users.push({ uid: 'demo', code: 'RS-D3MO17', name: 'Demo Member', mobile: '9999999999', password: 'demo123', gender: 'M', age: 32, bloodGroup: 'B+', roles: ['donor', 'receiver'], city: 'Bicholim', area: 'Bordem', lastDonation: new Date(t - 120 * DAY).toISOString().slice(0, 10), available: true, active: true, createdAt: t - 40 * DAY });
    for (let i = 0; i < 64; i++) {
      const f = pick(first), g = ['Neha', 'Pooja', 'Sneha', 'Ankita', 'Rutuja', 'Shruti', 'Prachi', 'Sanjana', 'Melissa', 'Sarah', 'Ayesha'].includes(f) ? 'F' : 'M';
      const roles = rnd() < .82 ? (rnd() < .3 ? ['donor', 'receiver'] : ['donor']) : ['receiver'];
      users.push({ uid: 'u' + i, code: newCode(), name: f + ' ' + pick(last), mobile: '9' + String(Math.floor(rnd() * 1e9)).padStart(9, '0'), password: 'x', gender: g, age: 19 + Math.floor(rnd() * 40), bloodGroup: pick(wg), roles, city: pick(cities), area: '', lastDonation: rnd() < .6 ? new Date(t - (20 + rnd() * 300) * DAY).toISOString().slice(0, 10) : '', available: rnd() < .88, active: true, createdAt: t - rnd() * 90 * DAY });
    }
    const iso = d => new Date(t + d * DAY).toISOString().slice(0, 10);
    const reqs = [
      { id: 'r1', patient: 'Mrs. S. Gawas', bloodGroup: 'O-', component: 'Whole blood', units: 2, hospital: 'Goa Medical College, Bambolim', city: 'Panaji', neededBy: iso(1), urgency: 'Emergency', contactName: 'Ravi Gawas', contactPhone: '9822000001', note: 'Post-surgery. Blood bank, GMC ground floor.', status: 'approved', by: 'u3', byName: 'Ravi Gawas', createdAt: t - 5 * 36e5, approvedAt: t - 4 * 36e5 },
      { id: 'r2', patient: 'Baby of Pooja Naik', bloodGroup: 'B+', component: 'Platelets', units: 3, hospital: 'North Goa District Hospital, Mapusa', city: 'Mapusa', neededBy: iso(2), urgency: 'Urgent', contactName: 'Sanket Naik', contactPhone: '9822000002', note: 'Dengue, platelet count falling.', status: 'approved', by: 'u8', byName: 'Sanket Naik', createdAt: t - 20 * 36e5, approvedAt: t - 18 * 36e5 },
      { id: 'r3', patient: 'Mr. A. Fernandes', bloodGroup: 'A+', component: 'Whole blood', units: 1, hospital: 'Hospicio Hospital, Margao', city: 'Margao', neededBy: iso(4), urgency: 'Planned', contactName: 'Melissa Fernandes', contactPhone: '9822000003', note: 'Planned knee replacement.', status: 'approved', by: 'u11', byName: 'Melissa Fernandes', createdAt: t - 30 * 36e5, approvedAt: t - 26 * 36e5 },
      { id: 'r4', patient: 'Mr. K. Parab', bloodGroup: 'AB+', component: 'Plasma', units: 2, hospital: 'Sub-District Hospital, Ponda', city: 'Ponda', neededBy: iso(3), urgency: 'Urgent', contactName: 'Prachi Parab', contactPhone: '9822000004', note: '', status: 'pending', by: 'u15', byName: 'Prachi Parab', createdAt: t - 50 * 6e4 }
    ];
    const hosp = ['Goa Medical College, Bambolim', 'North Goa District Hospital, Mapusa', 'Hospicio Hospital, Margao', 'Manipal Hospital, Dona Paula'];
    for (let i = 0; i < 14; i++) reqs.push({ id: 'f' + i, patient: 'Patient ' + (i + 1), bloodGroup: pick(wg), component: 'Whole blood', units: 1 + Math.floor(rnd() * 3), hospital: pick(hosp), city: pick(cities), neededBy: iso(-3 - i * 4), urgency: 'Urgent', contactName: '—', contactPhone: '', status: 'fulfilled', by: 'u' + i, byName: '—', createdAt: t - (5 + i * 4) * DAY, closedAt: t - (4 + i * 4) * DAY });
    const broadcasts = [];
    reqs.filter(r => r.status === 'approved').forEach((r, i) => { const b = makeBroadcast(r, { audience: 'matching' }, 'b' + i); b.createdAt = r.approvedAt; broadcasts.push(b); });
    broadcasts.push({ id: 'a1', kind: 'announce', title: 'Blood donation camp · Sunday 9 AM', body: 'Rotary Club of Bhatagram blood donation camp at Hirabai Zantye Hall, Bicholim. Walk in with an ID card. Refreshments provided.', audience: 'all', city: '', uids: [], active: true, createdAt: t - 2 * DAY });
    const responses = [
      { requestId: 'r1', uid: 'u20', name: 'Joel Pereira', mobile: '9890011122', bloodGroup: 'O-', city: 'Panaji', at: t - 3 * 36e5 },
      { requestId: 'r2', uid: 'u21', name: 'Omkar Kamat', mobile: '9890011133', bloodGroup: 'B+', city: 'Mapusa', at: t - 12 * 36e5 },
      { requestId: 'r2', uid: 'u22', name: 'Shruti Desai', mobile: '9890011144', bloodGroup: 'O+', city: 'Bicholim', at: t - 10 * 36e5 }
    ];
    return { users, requests: reqs, broadcasts, responses, v: 1 };
  }

  const backend = LIVE ? firebaseBackend() : localBackend();
  window.RS = Object.assign(backend, { LIVE, GROUPS, RECEIVES_FROM, donorsFor, canGiveTo, relevant, nextEligible, audienceCount, computeStats, digits, cfg: C, DAY });
})();
