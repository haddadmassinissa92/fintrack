# FinTrack

FinTrack est une application de gestion financière personnelle. Elle permet de suivre les transactions, comptes, catégories, budgets, objectifs d’épargne, dettes, récurrences et notifications.

Le projet est divisé en trois applications :

- `backend/` : API REST Express, MongoDB et Mongoose.
- `frontend/` : interface web Next.js.
- `fintrack-mobile/` : application mobile Expo et React Native.

## Architecture

```text
Navigateur / application mobile
            |
            | HTTP / HTTPS
            v
      API Express
            |
            v
      MongoDB Atlas
```

L’application web utilise principalement des cookies `httpOnly` pour conserver la session. L’application mobile conserve le jeton JWT dans Expo SecureStore et l’envoie dans l’en-tête `Authorization: Bearer <jeton>`.

## Fonctionnalités

- Inscription, connexion, déconnexion et mots de passe oubliés.
- Authentification à deux facteurs avec codes de secours.
- Gestion des revenus, dépenses et virements internes.
- Comptes, portefeuilles, soldes et comptes partagés avec une personne de confiance.
- Catégories personnalisées, avec renommage, couleur, classification budgétaire et suppression.
- Modification du nom d’utilisateur et de l’adresse email depuis les paramètres mobiles.
- Modification du mot de passe avec invalidation des autres sessions.
- Modification de la devise avec conversion automatique des montants existants.
- Thème clair, sombre ou automatique selon le téléphone.
- Budgets mensuels et plans budgétaires.
- Objectifs d’épargne.
- Dettes et suivi des remboursements.
- Transactions récurrentes et abonnements.
- Analyses mensuelles, annuelles et rapports détaillés.
- Notifications navigateur, rappels locaux mobiles et rappels par email.
- Export JSON des données utilisateur avec partage natif sur mobile.
- Suppression complète du compte et des données associées.

## Structure du projet

```text
fintrack/
├── backend/
│   ├── controllers/       Logique des routes HTTP
│   ├── middlewares/       Authentification et protection des données
│   ├── models/            Schémas Mongoose
│   ├── routes/            Déclaration des endpoints Express
│   ├── tests/             Tests Jest
│   ├── app.js             Configuration Express
│   ├── server.js          Démarrage du serveur
│   └── package.json
├── frontend/
│   ├── public/            Ressources publiques et service worker
│   └── src/
│       ├── app/           Pages Next.js
│       ├── components/    Composants d’interface
│       ├── lib/           Utilitaires partagés
│       └── store/         Stores Zustand
├── fintrack-mobile/
│   ├── app/               Écrans Expo Router
│   │   ├── (auth)/        Connexion, inscription et mot de passe oublié
│   │   ├── (tabs)/        Accueil, transactions, budgets, objectifs et profil
│   │   ├── accounts.js    Gestion des comptes et virements
│   │   ├── debts.js      Gestion des dettes
│   │   ├── recurring.js  Transactions récurrentes
│   │   ├── analytics.js  Analyses et rapports
│   │   └── settings-*.js Paramètres, sécurité, catégories et partage
│   └── src/
│       ├── api/           Client HTTP Axios et endpoints
│       ├── components/    Composants mobiles réutilisables
│       ├── lib/           Formatage et utilitaires
│       ├── store/         Session et utilisateur Zustand
│       └── theme.js       Thème clair, sombre et système
└── README.md
```

Documentation détaillée : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Prérequis

- Node.js 20 ou version récente.
- npm.
- MongoDB local ou MongoDB Atlas.
- Expo Go ou Android/iOS Simulator pour l’application mobile.

## Installation

### Backend

```bash
cd fintrack/backend
npm install
```

Créer un fichier `.env` dans `backend/`.

```env
PORT=5002
MONGO_URI=mongodb://127.0.0.1:27017
JWT_SECRET=changez-ce-secret-long-et-aleatoire
CLIENT_URL=http://localhost:3000
NODE_ENV=development

EMAIL_USER=votre_adresse_email
EMAIL_PASS=votre_mot_de_passe_d_application

VAPID_PUBLIC_KEY=cle_publique_vapid
VAPID_PRIVATE_KEY=cle_privee_vapid
VAPID_SUBJECT=mailto:votre_adresse_email
```

Démarrer l’API :

```bash
npm run dev
```

L’API est disponible sur `http://localhost:5002`.

### Interface web

```bash
cd fintrack/frontend
npm install
```

Créer un fichier `.env.local` dans `frontend/` :

```env
NEXT_PUBLIC_API_URL=http://localhost:5002/api
NEXT_PUBLIC_VAPID_PUBLIC_KEY=cle_publique_vapid
```

Démarrer l’application :

```bash
npm run dev
```

L’interface est disponible sur `http://localhost:3000`.

### Application mobile

```bash
cd fintrack/fintrack-mobile
npm install
```

Créer un fichier `.env` dans `fintrack-mobile/` :

```env
EXPO_PUBLIC_API_URL=http://192.168.1.20:5002/api
EXPO_PUBLIC_PRIVACY_URL=https://votre-domaine.example/privacy
```

`localhost` désigne le téléphone lui-même sur un appareil réel. Utilisez l’adresse IP locale de l’ordinateur exécutant le backend.

Démarrer Expo sur le téléphone :

```bash
npx expo start --clear --lan --port 8081
```

Le téléphone doit être connecté au même réseau Wi-Fi que l’ordinateur. Scannez ensuite le QR code avec Expo Go ou saisissez l’adresse affichée, par exemple `exp://192.168.1.35:8081`.

Les anciennes instances Metro peuvent être arrêtées avant le démarrage :

```powershell
Get-NetTCPConnection -State Listen -LocalPort 8081,8082 -ErrorAction SilentlyContinue
```

Vous pouvez arrêter le serveur actuel avec `Ctrl+C` dans son terminal.

Lancer directement une plateforme :

```bash
npm run android
npm run ios
npm run web
```

## Commandes

### Backend

```bash
npm run dev       # Démarre avec redémarrage automatique
npm start         # Démarre en production
npm test          # Lance les tests Jest
```

### Frontend

```bash
npm run dev       # Serveur de développement
npm run build     # Build de production
npm start         # Serveur Next.js de production
npm run lint      # Analyse ESLint
```

### Mobile

```bash
npm start                                      # Lance Expo avec le port disponible
npx expo start --clear --lan --port 8081       # Lance Expo sur LAN et le port 8081
npm run android                                # Ouvre sur Android
npm run ios                                    # Ouvre sur iOS
npm run web                                    # Lance la version web
npx expo export --platform web                 # Vérifie le bundle web Expo
npx expo-doctor --verbose                      # Vérifie les dépendances Expo
```

## Flux d’authentification

### Navigation web

1. Le navigateur envoie les identifiants à `POST /api/auth/login`.
2. Le backend vérifie les identifiants et crée un JWT.
3. Le JWT est placé dans un cookie `httpOnly`.
4. `protectRoute` lit le cookie, vérifie le JWT et charge l’utilisateur.
5. Le contrôleur reçoit l’utilisateur authentifié dans `req.user`.

### Application mobile

1. Le mobile envoie les identifiants à l’API.
2. Le backend renvoie un JWT dans le corps de la réponse.
3. `src/store/auth.js` conserve le JWT dans Expo SecureStore.
4. `src/api/client.js` ajoute le jeton aux requêtes suivantes.
5. `protectRoute` accepte le jeton dans l’en-tête Bearer.

Si la double authentification est activée, une première connexion renvoie `requires2FA` et `preAuthToken`. Le code TOTP est ensuite vérifié avec `POST /api/auth/2fa/verify-login` avant la création de la session finale.

## Organisation du backend

La route définit les endpoints, les validations et les middlewares.

```text
route -> middleware -> contrôleur -> modèle Mongoose -> MongoDB
```

- Une route ne doit contenir que le routage, les validations et l’assemblage des middlewares.
- Un contrôleur traite la requête HTTP, appelle les services ou modèles et construit la réponse.
- Un modèle décrit la structure MongoDB et ses validations.
- Un service contient une logique réutilisable ou planifiée.
- Un middleware vérifie une requête avant qu’elle atteigne le contrôleur.

## Organisation du frontend

- `src/app/` contient les pages et layouts Next.js.
- `src/components/` contient les composants réutilisables.
- `src/store/` contient les stores Zustand liés aux domaines métier.
- `src/lib/axios.js` configure les appels vers le backend.
- `public/sw.js` contient la logique du service worker.

## Organisation mobile

- `app/(auth)/` contient les écrans de connexion et inscription.
- `app/(tabs)/` contient la navigation principale.
- `app/transaction.js` contient le formulaire de transaction en modal.
- `src/api/` contient Axios et les fonctions d’endpoints.
- `src/store/` contient la session Zustand.
- `src/theme.js` contient les couleurs et styles globaux.

## Variables d’environnement

Les variables publiques sont visibles côté client. Elles ne doivent jamais contenir de secret.

Ne jamais exposer dans une variable frontend ou mobile :

- `JWT_SECRET`.
- Mot de passe email.
- `VAPID_PRIVATE_KEY`.
- Identifiants MongoDB.
- Toute clé réservée au backend.

## Tests

Les tests du backend utilisent Jest. Ils se trouvent dans `backend/tests/` et peuvent être exécutés avec :

```bash
cd fintrack/backend
npm test
```

Pour une modification importante, ajoutez un test sur :

- les règles métier pures ;
- les contrôleurs ou routes concernés ;
- les cas d’erreur et les autorisations ;
- les restrictions d’accès aux données partagées.

## Sécurité

- Ne jamais enregistrer de mot de passe en clair.
- Ne jamais renvoyer les secrets TOTP ou les codes de secours.
- Toujours vérifier l’identité du propriétaire des données côté backend.
- Toujours utiliser `protectRoute` pour les données privées.
- Toujours utiliser `protectDataRoute` pour les données dépendant d’un compte partagé.
- Ne jamais faire confiance aux montants ou identifiants envoyés par le navigateur.
- Toujours définir des limites de taille sur les données utilisateur.

## Conventions de code

- Utiliser des noms anglais pour les fonctions techniques et les variables internes.
- Utiliser des messages utilisateur en français.
- Ajouter un commentaire JSDoc à une fonction dont les paramètres ou effets ne sont pas évidents.
- Ajouter un commentaire avant une branche importante, une règle métier ou une sécurité.
- Éviter les commentaires qui répètent le nom de la ligne.
- Garder les contrôleurs assez petits et déplacer les opérations réutilisables dans les services.
- Ne pas ajouter de logique métier dupliquée entre web, mobile et backend.

## Débogage courant

### Le mobile ne contacte pas le backend

- Vérifiez que le backend écoute sur `0.0.0.0` ou sur toutes les interfaces.
- Remplacez `localhost` par l’adresse IP locale de votre ordinateur.
- Vérifiez que le téléphone et l’ordinateur sont sur le même réseau.
- Vérifiez `EXPO_PUBLIC_API_URL`.

### MongoDB ne se connecte pas

- Vérifiez `MONGO_URI`.
- Vérifiez les règles réseau MongoDB Atlas.
- Vérifiez les identifiants MongoDB.
- En développement local, vérifiez que MongoDB est démarré.

### Les cookies ne sont pas envoyés depuis le frontend

- Vérifiez `NEXT_PUBLIC_API_URL`.
- Vérifiez `CLIENT_URL` côté backend.
- Vérifiez les options CORS `credentials: true`.
- Pour un déploiement HTTPS, vérifiez que les domaines autorisent les cookies cross-site.
