# FinTrack Mobile

Application mobile de gestion de finances personnelles (React Native / Expo), qui se connecte à l'API Express de FinTrack.

<!-- Ajoute ici 3 à 4 captures d'écran : accueil, budgets, objectifs, paramètres -->
<!-- ![Accueil](docs/screenshots/accueil.png) -->

## Fonctionnalités

- **Accueil** : patrimoine total, revenus / dépenses du mois, graphiques, échéances à venir
- **Coach financier** : budget libre par jour calculé après tes budgets et tes objectifs, marge restante pour aujourd'hui, notification du matin
- **Transactions** : ajout, modification, recherche et filtres
- **Budgets** par catégorie avec alertes à 80 % et en cas de dépassement
- **Objectifs d'épargne** avec date cible ou versement mensuel prévu, et projection « atteint en mars 2027 »
- **Alertes budget** en notification à 80 % puis à 100 % de la limite
- **Portefeuilles**, **dettes**, **dépenses récurrentes**, **analyses et rapports**
- **Profil & paramètres** : thème clair / sombre / système, devise, mot de passe, double authentification (2FA), export des données, partage du compte, suppression du compte

## Stack technique

| Domaine | Choix |
| --- | --- |
| Framework | Expo + React Native |
| Navigation | Expo Router (routes dans `app/`) |
| État | Zustand |
| Réseau | Axios (client partagé) |
| Session | Jeton JWT dans `expo-secure-store` |
| Notifications | `expo-notifications` (locales) |
| Tests | Jest (`jest-expo`) |

## Structure

```
app/            écrans (un fichier = une route)
  (auth)/       connexion, inscription, mot de passe oublié
  (tabs)/       onglets : accueil, transactions, budgets, objectifs, plus
src/
  api/          client axios + une fonction par route de l'API
  components/   composants d'interface réutilisables
  lib/          fonctions utilitaires (format, budget par jour, notifications…)
  store/        états globaux (session, compte actif)
  theme.js      palettes clair / sombre
```

## Lancer le projet

```bash
npm install
```

Crée un fichier `.env` à la racine (il n'est pas versionné) :

```
EXPO_PUBLIC_API_URL=http://192.168.1.35:5002/api
```

> Sur un téléphone, `localhost` ne pointe pas vers ton ordinateur : utilise l'adresse IP de ta machine sur le réseau local. Ces variables sont intégrées à l'application : n'y mets jamais de secret.

```bash
npm start            # même Wi-Fi que le téléphone, scanner le QR code avec Expo Go
npm run start:tunnel # si le Wi-Fi ou le pare-feu bloque la connexion
```

## Tests et intégration continue

```bash
npx expo install jest-expo jest -- --save-dev   # une seule fois
npm test
```

La logique métier est dans des fonctions pures testées : `src/lib/dailyBudget.js` (budget par jour) et `src/lib/goalProjection.js` (projection d'un objectif).

À chaque `push`, GitHub Actions installe le projet et lance ces tests (`.github/workflows/mobile-ci.yml`, à la racine du dépôt).

Pour vérifier le style du code : `npx expo lint`.

## Générer un APK installable

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Le profil `preview` de `eas.json` produit un fichier `.apk` que tu peux installer directement sur un téléphone Android.

## Décisions techniques

- **Jeton dans le coffre sécurisé** (Keychain / Keystore) plutôt que dans un stockage en clair. Il est joint à chaque requête par un intercepteur Axios.
- **Un 401 en cours d'utilisation** déconnecte localement l'utilisateur ; les erreurs de saisie des écrans de connexion n'ont pas cet effet.
- **`Promise.allSettled` sur l'accueil** : si une requête échoue, le reste s'affiche quand même.
- **Calcul du budget par jour isolé et testé** : budgets en premier, prélèvements à venir, objectifs ensuite, puis répartition sur les jours restants.
- **Estimation masquée si les données sont incomplètes**, plutôt que de montrer un chiffre trop optimiste.
