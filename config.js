// ============================================================
//  RÉGLAGES DE L'APPLICATION — le seul fichier à remplir
// ============================================================

// 1. Collez ici la configuration de votre projet Firebase
//    (Console Firebase › ⚙ Paramètres du projet › Vos applications › Config)
export const firebaseConfig = {
  apiKey: "COLLER_ICI",
  authDomain: "COLLER_ICI",
  projectId: "COLLER_ICI",
  storageBucket: "COLLER_ICI",
  messagingSenderId: "COLLER_ICI",
  appId: "COLLER_ICI"
};

// 2. Les seules adresses qui peuvent ouvrir le tableau de bord.
//    (Si vous les changez, changez-les aussi dans firestore.rules.)
export const ADMINS = [
  "valerieferron.ergo@gmail.com",
  "v.clavel@hotmail.com"
];

// 3. Courriel automatique quand un CPE remplit le questionnaire (EmailJS, gratuit).
//    Laissez vide pour ne pas envoyer de courriel : les réponses apparaîtront
//    quand même dans le tableau de bord. Voir LISEZMOI.md, étape 5.
export const EMAILJS = {
  publicKey: "",
  serviceId: "",
  templateId: ""
};

// 4. Tarifs (servent au calcul de la part de Virginie)
export const TARIFS = { heure: 125, deplacementHeure: 65, km: 0.60 };
