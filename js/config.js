/* ============================================================
   RaktSetu: configuration. Edit ONLY this file to go live.
   Firebase web keys are meant to be public; the data is protected
   by firestore.rules, not by hiding these values.
   Leave firebase.apiKey empty to run in PREVIEW MODE (demo data
   stored only in this browser; admin password "demo").
   ============================================================ */
window.RS_CONFIG = {
  app: {
    name: "Life Drop",
    tagline: "Goa's blood donor network",
    district: "3170",
    region: "Goa",
    club: "Rotary Club of Bhatagram",
    helpline: "",          // e.g. "+91 98xxxxxxxx" (shown in footer and app)
    whatsapp: "",          // digits with country code, e.g. "9198xxxxxxxx"
    email: "rcbhatagram@gmail.com"
  },

  // Admins sign in at /admin.html with Google using these emails. (Admin review of requests is paused:
  // requests now go live at once. The admin console still works for members, broadcasts and closing requests.)
  // Keep this list in sync with firestore.rules.
  admins: ["rcbhatagram@gmail.com", "maitreyahhh@gmail.com"],

  firebase: {
    apiKey: "AIzaSyCvFg8CyJy23oOvtyc71ttUK_Iu3E57dxA",
    authDomain: "rotary-blood-bank-goa.firebaseapp.com",
    projectId: "rotary-blood-bank-goa",
    storageBucket: "rotary-blood-bank-goa.firebasestorage.app",
    messagingSenderId: "555128936916",
    appId: "1:555128936916:web:9bb5d56ed7f6da30871e41"
  },

  // Home-screen alerts (Firebase Cloud Messaging). Paste the "Web Push certificate" key pair here:
  // Firebase console -> Project settings -> Cloud Messaging -> Web configuration -> Generate key pair.
  // Leave empty to keep alerts in-app only.
  push: { vapidKey: "" },

  // Members sign in with mobile number + password. Firebase stores them as
  // <10-digit-mobile>@<this domain>. No mail is ever sent there.
  loginDomain: "members.raktsetu.app"
};
