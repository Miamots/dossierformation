// ============================================================
//  RÉGLAGES DE L'APPLICATION — le seul fichier à remplir
// ============================================================

// 1. Collez ici la configuration de votre projet Firebase
//    (Console Firebase › ⚙ Paramètres du projet › Vos applications › Config)
export const firebaseConfig = {
  apiKey: "AIzaSyCFbdfj7wfXkO4Fv_FAsuW-qSFqjyb9ssw",
  authDomain: "dossier-formation-8b838.firebaseapp.com",
  projectId: "dossier-formation-8b838",
  storageBucket: "dossier-formation-8b838.firebasestorage.app",
  messagingSenderId: "499982422113",
  appId: "1:499982422113:web:787abd67510b3c88591a20"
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
