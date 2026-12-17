# Application Formations – mode d'emploi

L'application a deux parties :

- **`index.html`** : votre tableau de bord privé (milieux, suivi, réponses, facturation, à faire, idées). Seules vos deux adresses peuvent l'ouvrir.
- **`questionnaire.html`** : le questionnaire que vous envoyez aux CPE. Chaque milieu a son propre lien, que vous copiez dans sa fiche.

Comptez environ 20 minutes pour l'installation. Vous ne la faites qu'une fois.

---

## 1. Créer le projet Firebase

1. Allez sur https://console.firebase.google.com et cliquez sur **Créer un projet** (par exemple « formations-ergo »). Vous pouvez refuser Google Analytics.
2. Dans le menu de gauche, ouvrez **Firestore Database**, puis **Créer une base de données**. Choisissez la région **northamerica-northeast1 (Montréal)** et le **mode production**.
3. Ouvrez **Authentication**, puis **Commencer**. Dans l'onglet **Sign-in method**, activez :
   - **Google**
   - **Adresse e-mail/Mot de passe**, puis cochez **Lien envoyé par e-mail (connexion sans mot de passe)**. Virginie se connectera ainsi avec son adresse Hotmail.

> Utilisez un projet distinct de celui du carnet d'observation, pour que les données de votre entreprise ne soient jamais mélangées avec celles des enfants.

## 2. Copier vos clés dans `config.js`

1. Dans Firebase, cliquez sur l'engrenage ⚙, puis **Paramètres du projet**.
2. En bas, sous **Vos applications**, cliquez sur l'icône **</>** (Web). Donnez un nom (par exemple « tableau de bord ») et cliquez sur **Enregistrer l'application**.
3. Firebase affiche un bloc `firebaseConfig`. Copiez les six valeurs (apiKey, authDomain, etc.) dans le fichier **`config.js`**, à la place des `COLLER_ICI`.

Ces clés ne sont pas des mots de passe : elles peuvent être publiques sur GitHub. La sécurité vient des règles de l'étape 3.

## 3. Coller les règles de sécurité

1. Dans Firebase, ouvrez **Firestore Database**, puis l'onglet **Règles**.
2. Effacez tout et collez le contenu du fichier **`firestore.rules`**.
3. Cliquez sur **Publier**.

Ces règles font en sorte que les CPE peuvent seulement *ajouter* une réponse au questionnaire, et que vous seules pouvez lire et modifier le reste.

## 4. Mettre en ligne avec GitHub

1. Sur GitHub, créez un nouveau dépôt (par exemple `formations`). Il peut être public : il ne contient aucune donnée.
2. Cliquez sur **Add file › Upload files** et déposez tous les fichiers du dossier (`index.html`, `questionnaire.html`, `app.js`, `config.js`, `donnees-depart.js`, `style.css`, `logo.png`). Cliquez sur **Commit changes**.
3. Ouvrez **Settings › Pages**. Sous **Branch**, choisissez **main** et **/ (root)**, puis **Save**. Après une minute, GitHub affiche l'adresse, par exemple `https://votrenom.github.io/formations/`.
4. De retour dans Firebase : **Authentication › Settings › Domaines autorisés › Ajouter un domaine**, et ajoutez `votrenom.github.io` (sans https ni barre oblique).

C'est tout ! Ouvrez l'adresse, connectez-vous, puis cliquez sur **Importer nos données de départ** pour retrouver vos milieux, factures, soumissions et tâches.

## 5. (Facultatif) Recevoir un courriel à chaque réponse

Les réponses apparaissent toujours dans le tableau de bord, avec une pastille « nouvelle ». Pour recevoir aussi un courriel :

1. Créez un compte gratuit sur https://www.emailjs.com (200 courriels par mois).
2. **Email Services › Add New Service › Gmail**, et connectez valerieferron.ergo@gmail.com. Notez le **Service ID**.
3. **Email Templates › Create New Template** :
   - **To Email** : `valerieferron.ergo@gmail.com` (et Virginie en **Cc** ou **Bcc** si elle le souhaite)
   - **Subject** : `Nouvelle réponse au questionnaire – {{milieu}}`
   - **Content** : `{{nom}} a répondu au questionnaire pour {{milieu}} :` puis, sur une autre ligne, `{{resume}}`
   Enregistrez et notez le **Template ID**.
4. **Account › General** : notez la **Public Key**.
5. Collez les trois valeurs dans `config.js`, dans la section `EMAILJS`, puis redéposez `config.js` sur GitHub.

## Au quotidien

- **Nouveau CPE** : Milieux › + Nouveau milieu. Le suivi (entente, questionnaire, aide-mémoire, etc.) se crée tout seul, avec les dates à respecter.
- **Écrire à un CPE** : dans la fiche du milieu, **Écrire un courriel**. Choisissez un modèle (questionnaire, horaire, entente, documents, attestations, facture…) : le message se remplit tout seul avec le nom, la date et le lien du questionnaire. L'autre formatrice est en copie. Votre boîte courriel (Gmail ou Outlook) s'ouvre avec le message prêt : ajoutez les pièces jointes, puis Envoyer. Le message reste dans le journal du milieu, et l'étape du suivi peut se cocher en même temps.
- **Quand le CPE répond** : copiez le texte de sa réponse, puis **Coller une réponse reçue** dans la fiche. Vous voyez ainsi toutes les deux l'historique complet des échanges.
- **Envoyer le questionnaire** : modèle « Questionnaire préparatoire », ou **Copier le lien** dans la fiche du milieu.
- **Accueil** : ce qui est en retard ou à faire cette semaine, les prochaines formations et les nouvelles réponses.
- Tout est enregistré en direct et partagé entre vous deux.

## Modifier l'application plus tard

Demandez à Claude ! Redéposez ensuite le fichier modifié sur GitHub (Add file › Upload files, même nom), et la nouvelle version est en ligne une minute plus tard.
