/* ============================================================
   RaktSetu: configuration. Edit ONLY this file to go live.
   Firebase web keys are meant to be public; the data is protected
   by firestore.rules, not by hiding these values.
   Leave firebase.apiKey empty to run in PREVIEW MODE (demo data
   stored only in this browser; admin password "demo").
   ============================================================ */
window.RS_CONFIG = {
  app: {
    name: "Rotary Blood Bank Goa",
    tagline: "Rotary's blood donor network",
    district: "3170",
    region: "Rotary District 3170",
    club: "Rotary Club of Bhatagram",
    helpline: "",          // e.g. "+91 98xxxxxxxx" (shown in footer and app)
    whatsapp: "",          // digits with country code, e.g. "9198xxxxxxxx"
    email: "rcbhatagram@gmail.com"
  },

  // Admins sign in at /admin.html with these emails (Firebase Email/Password users).
  // Keep this list in sync with firestore.rules.
  admins: ["rcbhatagram@gmail.com"],

  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  },

  // Members sign in with mobile number + password. Firebase stores them as
  // <10-digit-mobile>@<this domain>. No mail is ever sent there.
  loginDomain: "members.raktsetu.app"
};
