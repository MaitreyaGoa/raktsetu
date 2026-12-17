/* Life Drop Cloud Functions (region asia-south1, Mumbai).
   1. sendAlert: when an alert (broadcast) is created, push a home-screen notification to every
      member it is meant for (matching, available donors for a blood request), using the
      FCM tokens the app saves in users/{uid}.fcmTokens. Dead tokens are removed.
   2. refreshStats: keeps the public counters on the landing page (meta/stats) up to date.
   Deploy: firebase deploy --only functions   (needs the Blaze plan; usage at this scale is normally free) */
const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const admin = require('firebase-admin');
admin.initializeApp();
setGlobalOptions({ region: 'asia-south1', maxInstances: 5 });
const db = admin.firestore();
const SITE = 'https://www.rcbloodbank.com/';
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

// Same targeting rule as js/store.js relevant()
function relevant(b, me) {
  if (!me || me.active === false) return false;
  if (b.by && b.by === me.uid) return false;                       // don't alert the person who raised it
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

exports.sendAlert = onDocumentCreated('broadcasts/{id}', async event => {
  const b = event.data && event.data.data(); if (!b || b.active === false) return;
  const users = (await db.collection('users').where('active', '==', true).get()).docs.map(d => ({ uid: d.id, ...d.data() }));
  const targets = users.filter(u => relevant(b, u) && Array.isArray(u.fcmTokens) && u.fcmTokens.length);
  const tokens = []; const owner = new Map();
  targets.forEach(u => u.fcmTokens.forEach(t => { tokens.push(t); owner.set(t, u.uid); }));
  logger.info(`alert ${event.params.id}: ${targets.length} member(s), ${tokens.length} device(s)`);
  if (!tokens.length) return;

  const url = SITE + 'app.html#/' + (b.requestId ? 'req/' + b.requestId : 'alerts');
  const urgent = b.urgency === 'Emergency';
  const data = { title: String(b.title || 'Blood needed · Life Drop'), body: String(b.body || ''), url, tag: 'ld-' + (b.requestId || event.params.id), urgent: urgent ? '1' : '0' };
  const dead = [];
  for (let i = 0; i < tokens.length; i += 500) {
    const chunk = tokens.slice(i, i + 500);
    const res = await admin.messaging().sendEachForMulticast({ tokens: chunk, data, webpush: { headers: { Urgency: 'high', TTL: '86400' }, fcmOptions: { link: url } } });
    res.responses.forEach((r, k) => {
      const c = r.error && r.error.code;
      if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token' || c === 'messaging/invalid-argument') dead.push(chunk[k]);
    });
  }
  await Promise.all(dead.map(t => db.collection('users').doc(owner.get(t)).update({ fcmTokens: admin.firestore.FieldValue.arrayRemove(t) }).catch(() => {})));
  await event.data.ref.update({ pushed: tokens.length - dead.length, pushedMembers: targets.length }).catch(() => {});
});

async function computeStats() {
  const [us, rs] = await Promise.all([db.collection('users').get(), db.collection('requests').get()]);
  const users = us.docs.map(d => d.data()).filter(u => u.active !== false); const reqs = rs.docs.map(d => d.data());
  const byGroup = Object.fromEntries(GROUPS.map(g => [g, 0]));
  users.forEach(u => { if ((u.roles || []).includes('donor') && byGroup[u.bloodGroup] != null) byGroup[u.bloodGroup]++; });
  const done = reqs.filter(r => r.status === 'fulfilled');
  await db.collection('meta').doc('stats').set({
    donors: users.filter(u => (u.roles || []).includes('donor')).length, members: users.length,
    live: reqs.filter(r => r.status === 'approved').length, pending: reqs.filter(r => r.status === 'pending').length,
    fulfilled: done.length, units: done.reduce((s, r) => s + (+r.units || 0), 0), byGroup, updatedAt: Date.now()
  });
}
exports.statsOnRequest = onDocumentWritten('requests/{id}', () => computeStats());
exports.statsOnUser = onDocumentWritten('users/{id}', e => {
  const a = e.data.before.exists ? e.data.before.data() : {}, b = e.data.after.exists ? e.data.after.data() : {};
  if (a.active === b.active && String(a.roles) === String(b.roles) && a.bloodGroup === b.bloodGroup && e.data.before.exists === e.data.after.exists) return null;
  return computeStats();
});
