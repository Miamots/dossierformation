// Données de départ, importées une seule fois avec le bouton « Importer nos données de départ ».
// Tirées du registre du projet (décembre 2026). Vous pourrez tout modifier ensuite dans l'application.
const fait = d => ({ fait: true, date: d });

export const SEED = {
  milieux: [
    {
      id: "doux-reveil", nom: "CPE Doux réveil", statut: "Terminée", date: "2026-10-24", mode: "Présentiel",
      horaire: "Formation 6 h", lieu: "", notes: "Proposition d'enrichissement envoyée. Attestations : à confirmer.",
      etapes: { facture: fait("2026-10-28"), paiement: fait("2026-11-09"), enrichissement: fait("2026-11-09") }
    },
    {
      id: "maison-des-amis", nom: "CPE La maison des amis", statut: "Terminée", date: "2026-11-07", mode: "Présentiel",
      horaire: "Formation 6 h", participantes: "31", notes: "31 attestations faites le 16 nov. 2026, à envoyer. Proposition d'enrichissement prête à envoyer (soumission du 9 nov. 2026).",
      etapes: { facture: fait("2026-11-09"), paiement: fait("2026-11-12") }
    },
    {
      id: "rayons-de-soleil", nom: "CPE Rayons de soleil", statut: "Réservée", date: "2027-01-30", mode: "Présentiel",
      horaire: "8 h 45 à 11 h 45 et 12 h 30 à 15 h 30 (arrivée 8 h 15-8 h 30)", lieu: "Roxton Pond", adresse: "Salle à confirmer",
      contact: "Josée Charette (remplace Marie-Claude Choinière)", courriel: "josee@cperayonsdesoleil.ca",
      notes: "Soumission envoyée le 8 juin 2026 (présentiel avec déplacement ou virtuel). Date confirmée le 18 sept. 2026.",
      etapes: {}
    }
  ],
  factures: [
    { numero: "2026-001", milieu: "CPE Doux réveil", service: "Formation 6 h", dateService: "2026-10-24", emise: "2026-10-28", montant: 3700, echeance: "2026-11-27", statut: "Payée", datePaiement: "2026-11-09", vHeuresFormation: 6, vHeuresPrep: 6, vHeuresDepl: 4, vKm: 300, vPayee: "Non", notes: "Paiement confirmé le 9 nov. 2026. Paiement à Virginie : à confirmer." },
    { numero: "2026-002", milieu: "CPE La maison des amis", service: "Formation 6 h (présentiel)", dateService: "2026-11-07", emise: "2026-11-09", montant: 3869, echeance: "2026-12-09", statut: "Payée", datePaiement: "2026-11-12", vHeuresFormation: 6, vHeuresPrep: 6, vHeuresDepl: 5, vKm: 365, vPayee: "Non", notes: "Paiement à Virginie : à confirmer." }
  ],
  soumissions: [
    { milieu: "CPE La maison des amis", date: "2026-07-07", service: "Formation 6 h (option virtuelle : 3 000 $)", montant: "3 869 $", statut: "Acceptée" },
    { milieu: "CPE Rayons de soleil", date: "2026-06-08", service: "Formation 6 h, présentiel avec déplacement ou virtuel", montant: "À confirmer", statut: "Acceptée" },
    { milieu: "CPE Doux réveil", numero: "2027-002", date: "", service: "Rencontre d'enrichissement (virtuel)", montant: "750 $ (option 1) ou 625 $ par rencontre (option 2)", statut: "Envoyée" },
    { milieu: "CPE La maison des amis", date: "2026-11-09", service: "Rencontre d'enrichissement (virtuel)", montant: "750 $ (option 1) ou 625 $ par rencontre (option 2)", statut: "Brouillon" },
    { milieu: "CPE à confirmer", numero: "2027-001", date: "", service: "Formation 6 h, avril 2027 (réservée par courriel, entente à envoyer)", montant: "3 500 $ + déplacement", statut: "Acceptée" }
  ],
  taches: [
    { texte: "Répondre à Josée : horaire, lien du questionnaire et aide-mémoire en PDF", qui: "Valérie", echeance: "2026-12-18", milieuId: "rayons-de-soleil", fait: false },
    { texte: "Envoyer l'entente de service au CPE Rayons de soleil", qui: "Valérie", echeance: "2026-12-22", milieuId: "rayons-de-soleil", fait: false },
    { texte: "Confirmer l'adresse de la salle à Roxton Pond", qui: "Les deux", echeance: "2027-01-09", milieuId: "rayons-de-soleil", fait: false },
    { texte: "Envoyer les 31 attestations au CPE La maison des amis", qui: "Valérie", echeance: "", milieuId: "maison-des-amis", fait: false },
    { texte: "Envoyer la proposition d'enrichissement au CPE La maison des amis", qui: "Valérie", echeance: "", milieuId: "maison-des-amis", fait: false },
    { texte: "Confirmer les attestations du CPE Doux réveil", qui: "Les deux", echeance: "", milieuId: "doux-reveil", fait: false },
    { texte: "Payer les factures de Virginie (Doux réveil et La maison des amis)", qui: "Valérie", echeance: "", milieuId: "", fait: false },
    { texte: "Poser nos questions au comptable (TPS/TVQ, seuil de 30 000 $, structure)", qui: "Les deux", echeance: "", milieuId: "", fait: false },
    { texte: "Trouver quel CPE a réservé la formation d'avril 2027", qui: "Valérie", echeance: "", milieuId: "", fait: false }
  ],
  courriels: [
    { milieuId: "rayons-de-soleil", sens: "reçu", de: "Josée Charette", date: "2026-12-16", sujet: "Formation 30 janvier 2027", par: "Valérie",
      corps: "Bonjour Valérie et Virginie,\n\nJe vous écris concernant la formation que vous offrirez le 30 janvier prochain pour nos équipes. C'est moi qui entre en contact avec vous, puisque Marie-Claude est actuellement en arrêt de travail. J'aurais besoin de connaître l'horaire de la journée, à quelle heure vous souhaitez arriver à la salle et les heures de début et de fin de la formation. Nous souhaitons donner ces informations aux éducatrices sous peu.\n\nJ'attends de vos nouvelles.\n\nMerci et bonne journée!" }
  ],
  documents: [
    { nom: "Aide-mémoire logistique – CPE Rayons de soleil (PDF)", lien: "docs/aide-memoire-rayons-de-soleil.pdf", categorie: "À envoyer aux CPE", milieuId: "rayons-de-soleil", notes: "" },
    { nom: "Sondage d'appréciation de la formation (Google Forms)", lien: "https://docs.google.com/forms/d/1ZdUvoDy8QqsiCwTIAiTCm-r3gtLSDo-g3r4eT3m2cQg/edit", categorie: "Pour la formation", milieuId: "", notes: "Lien de modification ; pour l'envoyer, utilisez « Envoyer » dans Google Forms" },
    { nom: "Dossier de la formation (Google Drive)", lien: "https://drive.google.com/drive/folders/14VXn58Fwf6Urt4mydQefJOKXevZfMOrO", categorie: "Pour la formation", milieuId: "", notes: "Kit de départ, images interoception…" },
    { nom: "Modèle – Fiche de présentation", lien: "https://claude.ai/artifact/RhdEKBUDN9wFyYQ4AnGvqP", categorie: "Modèles", milieuId: "", notes: "S'ouvre avec le compte Claude de Valérie" },
    { nom: "Modèle – Soumission (formation et enrichissement)", lien: "https://claude.ai/artifact/Ag9aM8o3ntCcV3dNj4v7UG", categorie: "Modèles", milieuId: "", notes: "S'ouvre avec le compte Claude de Valérie" },
    { nom: "Modèle – Entente de service", lien: "https://claude.ai/artifact/LTHPoBr5QBUUguqvQT7ydG", categorie: "Modèles", milieuId: "", notes: "S'ouvre avec le compte Claude de Valérie" },
    { nom: "Modèle – Aide-mémoire logistique", lien: "https://claude.ai/artifact/RCXwTsoA8VGBZMC7gPtiz9", categorie: "Modèles", milieuId: "", notes: "S'ouvre avec le compte Claude de Valérie" },
    { nom: "Modèle – Attestation de participation", lien: "https://claude.ai/artifact/NLQjWjxvs6rEbkyGxJrdCA", categorie: "Modèles", milieuId: "", notes: "S'ouvre avec le compte Claude de Valérie" },
    { nom: "Modèle – Facture", lien: "https://claude.ai/artifact/5tTg3gr9D9sn3vpgk4PnmJ", categorie: "Modèles", milieuId: "", notes: "S'ouvre avec le compte Claude de Valérie" }
  ],
  idees: [
    { texte: "Offrir la formation aux écoles et aux bureaux coordonnateurs des milieux familiaux.", categorie: "Nouveaux milieux", par: "Valérie", retenue: false },
    { texte: "Mentionner la rencontre d'enrichissement (suivi virtuel après la formation) sur la fiche de présentation.", categorie: "Outils et documents", par: "Valérie", retenue: false },
    { texte: "Ajouter un court formulaire d'évaluation après la formation, dans l'application.", categorie: "Formation", par: "Valérie", retenue: false }
  ]
};
