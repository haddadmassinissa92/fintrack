# Architecture technique de FinTrack

## Vue d’ensemble

FinTrack est une application financière multi-clients reposant sur une API Express centrale.

```text
┌─────────────────────┐      ┌─────────────────────┐
│ Frontend Next.js    │      │ Mobile Expo         │
│ Session via cookie  │      │ Session via JWT     │
└─────────┬───────────┘      └─────────┬───────────┘
          │                            │
          └────────────┬───────────────┘
                       │ HTTP / HTTPS
                       v
              ┌────────────────┐
              │ API Express    │
              │ Services       │
              │ Middleware     │
              └───────┬────────┘
                      │ Mongoose
                      v
              ┌────────────────┐
              │ MongoDB        │
              └────────────────┘
```

La même authentification JWT est utilisée par les deux clients. Le frontend web la transporte dans un cookie `httpOnly`; le mobile la transporte dans un en-tête Bearer.

## Backend

### Points d’entrée

- `server.js` charge l’application Express, démarre le serveur HTTP et initialise les tâches planifiées.
- `app.js` configure les dépendances Express, CORS, les cookies, MongoDB et les routes.
- `routes/*.route.js` associent les méthodes HTTP aux contrôleurs.
- `controllers/*.controller.js` exécutent les opérations demandées par les routes.
- `models/*.model.js` définissent les documents MongoDB.
- `middlewares/` vérifie l’identité et l’accès aux données.
- `*.service.js` encapsule les travaux réutilisables ou planifiés.
- `tests/` contient les tests Jest.

### Middleware d’authentification

`protectRoute` accepte deux formes de jeton :

- un cookie `jwt` pour le navigateur ;
- un en-tête `Authorization: Bearer <jeton>` pour le mobile.

Après vérification, le middleware charge l’utilisateur, supprime les champs sensibles et place le document dans `req.user`.

Le champ `tokenVersion` permet d’invalider toutes les sessions actuelles lors d’une déconnexion globale ou d’une modification sensible du compte.

### Protection des données partagées

Les routes concernant un compte partagé utilisent `protectDataRoute`. Celui-ci vérifie les droits du propriétaire ou d’un membre avant de permettre la lecture ou modification des données du compte.

### Modèles principaux

- `User` : identité, devise, mot de passe, double authentification et version de session.
- `Transaction` : montant, type, catégorie, compte, date et devise.
- `Category` : catégorie personnelle ou par défaut.
- `Account` : compte financier et propriétaire.
- `AccountShare` : membres ayant accès à un compte et leurs permissions.
- `Wallet` : portefeuille du propriétaire.
- `Budget` : limite mensuelle par catégorie ou compte.
- `SavingsGoal` : objectif d’épargne.
- `Debt` : dette, créancier, montant et historique de remboursement.
- `RecurringTransaction` : règle de création automatique.
- `PushSubscription` : abonnement aux notifications navigateur ou appareil.

Les noms exacts peuvent évoluer. Consultez les fichiers Mongoose avant d’ajouter un champ afin de vérifier les relations et les index.

## Frontend web

### Routing

Next.js utilise le dossier `src/app/` comme arborescence de routes.

Exemples :

- `src/app/page.tsx` redirige vers la connexion ou le tableau de bord.
- `src/app/login/page.tsx` affiche la connexion.
- `src/app/dashboard/page.tsx` affiche les données principales.
- `src/app/settings/page.tsx` affiche les préférences utilisateur.
- `src/app/reset-password/[token]/page.tsx` traite un lien de réinitialisation.

### État global

Zustand centralise les domaines métier :

- authentification ;
- transactions ;
- comptes ;
- portefeuilles ;
- budgets ;
- objectifs ;
- dettes ;
- récurrences ;
- analyses.

Un store doit contenir l’état du domaine, les appels API associés et les mutations locales cohérentes avec la réponse du serveur.

### Communication HTTP

`src/lib/axios.js` utilise une instance Axios configurée avec :

- l’URL API provenant de `NEXT_PUBLIC_API_URL` ;
- l’envoi automatique des cookies ;
- une gestion centralisée des erreurs, si présente dans le fichier.

Toutes les données privées reposent sur l’authentification vérifiée côté backend. Le frontend ne doit pas être considéré comme une frontière de sécurité.

## Application mobile

### Navigation

Expo Router utilise `app/` comme arborescence de routes.

- `_layout.js` initialise la session et protège les écrans.
- `(auth)/` contient les écrans d’authentification.
- `(tabs)/` contient les onglets principaux.
- `transaction.js` contient la feuille modale de transaction.

### Session

`src/store/auth.js` contient la session active.

Au démarrage :

1. Lecture du jeton dans Expo SecureStore.
2. Vérification auprès de `/auth/check`.
3. Chargement de l’utilisateur ou affichage d’une erreur réseau.
4. Suppression de la session si le backend renvoie 401.

`src/api/client.js` ajoute automatiquement le jeton aux requêtes puis retire la session sur un 401 hors endpoints d’authentification.

## Double authentification

Le flux TOTP est partagé entre web et mobile.

```text
Configuration :
/auth/2fa/setup -> création du secret
/auth/2fa/enable -> activation après vérification du code

Connexion :
/auth/login -> requires2FA + preAuthToken
/auth/2fa/verify-login -> jeton de session final

Suppression :
/auth/2fa/disable -> désactivation avec mot de passe ou code
```

Les secrets TOTP et les codes de secours ne doivent jamais être renvoyés après leur utilisation. Les codes de secours doivent être hashés comme des mots de passe.

## Tâches planifiées

Le backend démarre plusieurs dispatchers depuis `server.js` :

- transactions récurrentes ;
- alertes de budget ;
- récapitulatif mensuel ;
- rappels d’échéances ;
- mise à jour initiale des styles de catégories.

Ces traitements doivent rester idempotents lorsque possible : le processus peut redémarrer ou plusieurs instances peuvent être lancées.

## Notifications

Le projet prend en charge :

- les notifications push navigateur avec Service Worker;
- les notifications push appareil avec les abonnements enregistrés;
- les rappels email pour les échéances;
- les emails de réinitialisation de mot de passe.

Les clés VAPID publiques peuvent être exposées côté client. La clé privée VAPID reste strictement côté backend.

## Export et suppression

`GET /api/auth/export-data` exporte les données personnelles dans un fichier JSON côté web.

`DELETE /api/auth/me` doit supprimer :

- l’utilisateur ;
- ses transactions ;
- ses comptes personnels ;
- ses budgets ;
- ses objectifs ;
- ses dettes ;
- ses abonnements ;
- les données auxquelles seule cette suppression donne droit.

Toute modification de ce flux doit vérifier les données partagées afin d’éviter la suppression involontaire d’un compte appartenant à plusieurs utilisateurs.

## Gestion des erreurs

L’API doit répondre avec :

- `400` pour une saisie invalide ;
- `401` pour une session absente ou invalide ;
- `403` pour une autorisation insuffisante ;
- `404` pour une ressource absente ;
- `409` pour un conflit métier ;
- `500` pour une erreur serveur inattendue.

Les logs utilisent Pino côté backend. Les erreurs HTTP ne doivent pas exposer les détails internes, secrets ou traces de base de données au client.

## Ajout d’une fonctionnalité

Pour ajouter une fonctionnalité complète :

1. Définir ou modifier le modèle Mongoose.
2. Ajouter la validation dans la route Express.
3. Ajouter le middleware d’autorisation nécessaire.
4. Implémenter le contrôleur ou extraire la logique dans un service.
5. Ajouter le store ou l’écran web concerné.
6. Ajouter l’écran ou la fonction mobile si nécessaire.
7. Ajouter les tests Jest.
8. Ajouter la documentation dans `README.md` ou ce fichier.

## Critères de revue

Avant toute livraison :

- les données privées passent-elles `protectRoute` ?
- les données partagées passent-elles `protectDataRoute` ?
- les montants sont-ils validés côté serveur ?
- les secrets restent-ils hors du frontend et du mobile ?
- les opérations destructrices demandent-elles une confirmation ?
- les erreurs réseau et serveur sont-elles affichées clairement ?
- les tests couvrent-ils les cas autorisés et refusés ?
