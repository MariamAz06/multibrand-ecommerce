# Pour L Ameni — Boutique de mode en ligne

Boutique e-commerce de mode tunisienne (collection SS27), multilingue **FR / EN / AR** (avec RTL), construite en monorepo :

- **`web/`** : frontend React 19 + Vite + TypeScript + Tailwind CSS 4 (PWA)
- **`api/`** : backend NestJS 12 + Mongoose 9 sur **MongoDB Atlas**
- **`render.yaml`** : Blueprint de déploiement sur [Render](https://render.com)

Les prix sont exprimés en **millimes** partout (1 TND = 1000 millimes) et la devise est le dinar tunisien (TND).

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Architecture et structure du dépôt](#architecture-et-structure-du-dépôt)
3. [Stack technique](#stack-technique)
4. [Prérequis](#prérequis)
5. [Installation rapide](#installation-rapide)
6. [Configuration MongoDB Atlas](#configuration-mongodb-atlas)
7. [Variables d'environnement](#variables-denvironnement)
8. [Données de démo (seed)](#données-de-démo-seed)
9. [Scripts npm](#scripts-npm)
10. [Règles métier](#règles-métier)
11. [Référence de l'API](#référence-de-lapi)
12. [Modèle de données](#modèle-de-données)
13. [Frontend](#frontend)
14. [Internationalisation](#internationalisation)
15. [Design system](#design-system)
16. [Emails transactionnels](#emails-transactionnels)
17. [Tests et qualité](#tests-et-qualité)
18. [Déploiement sur Render](#déploiement-sur-render)
19. [Sécurité](#sécurité)
20. [Limites connues et pistes d'amélioration](#limites-connues-et-pistes-damélioration)
21. [Dépannage](#dépannage)

---

## Fonctionnalités

**Côté client**

- Catalogue par genre (`femme`, `homme`, `enfant`) et par type (`vetements`, `chaussures`, `accessoires`)
- Filtres : taille, couleur, marque, fourchette de prix, promotions, disponibilité, tranche d'âge (enfant), sous-catégorie
- Tris : nouveautés, prix croissant/décroissant, popularité
- Recherche plein texte (titre FR/EN, marque, tags), palette de commandes (`CommandPalette`)
- Pages marques (liste + détail), fiche produit avec variantes (taille × couleur), produits associés, produits récemment consultés
- Avis clients (note 1–5, titre, commentaire), badge « achat vérifié » (commande livrée contenant le produit)
- Alerte « retour en stock » par email sur une variante en rupture
- Panier invité (identifié par `X-Session-Id`) avec **fusion automatique** dans le compte à la connexion / inscription
- Checkout invité ou connecté, paiement à la livraison (`cod`) ou en ligne (`online`, stub)
- Codes promo, points de fidélité, frais de livraison par gouvernorat (24 gouvernorats tunisiens)
- Suivi de commande (par numéro + téléphone pour les invités), annulation tant que la commande est `en_attente` ou `confirmee`
- Compte : profil, carnet d'adresses, favoris, historique de commandes, solde et historique de fidélité
- Mot de passe oublié / réinitialisation par email
- Thème clair/sombre, PWA installable avec page hors-ligne

**Côté administration** (`/:lang/admin`, rôle `admin`)

- Tableau de bord (commandes, chiffre d'affaires, ruptures) et analytics avancés (période 7–365 jours, comparaison à la période précédente, série quotidienne, top 5 produits, top 5 gouvernorats, répartition des statuts/paiements, nouveaux clients, impact fidélité)
- Commandes : filtres (statut, dates, recherche), changement de statut avec note, transporteur et numéro de suivi, **export CSV**
- Produits : création, édition (prix, promo, stock par variante), suppression, upload d'images par glisser-déposer
- Marques, coupons, utilisateurs (activation / désactivation, rôle), modération des avis, vue des stocks bas (seuil par défaut : 3)

---

## Architecture et structure du dépôt

```
projet/
├── api/                          # Backend NestJS
│   ├── src/
│   │   ├── main.ts               # Bootstrap : préfixe /api/v1, helmet, cookies, CORS, validation
│   │   ├── app.module.ts         # Module racine (Mongoose + modules métier)
│   │   ├── admin/                # Endpoints d'administration (rôle admin)
│   │   ├── auth/                 # JWT (cookie httpOnly), guards, rôles
│   │   ├── brands/               # Marques
│   │   ├── cart/                 # Panier par session
│   │   ├── categories/           # Catégories (genre × type)
│   │   ├── common/               # Enums, i18n (locale), filtre d'exceptions, DTO communs
│   │   ├── coupons/              # Codes promo
│   │   ├── health/               # GET /health (Terminus + ping MongoDB)
│   │   ├── loyalty/              # Points de fidélité
│   │   ├── mail/                 # Nodemailer + templates FR/EN/AR
│   │   ├── orders/               # Commandes, devis, livraison (shipping.ts)
│   │   ├── payments/             # Paiement en ligne (stub)
│   │   ├── products/             # Catalogue, recherche, produits associés
│   │   ├── reviews/              # Avis clients
│   │   ├── stock-alerts/         # Alertes retour en stock
│   │   ├── users/                # Profil, adresses, favoris, fidélité
│   │   └── scripts/              # seed.ts, repair-demo-images.ts
│   ├── test/                     # Tests e2e (Vitest + supertest)
│   ├── .env.example
│   └── package.json
├── web/                          # Frontend React
│   ├── src/
│   │   ├── App.tsx               # Routes (lazy loading) préfixées par /:lang
│   │   ├── pages/                # Home, Category, Product, Brands, Brand, Cart, Checkout, Account, Admin…
│   │   ├── components/           # Header, ProductCard, CartDrawer, ui/ (kit de composants), admin/
│   │   ├── hooks/                # useProducts, useLocalePath, useRecentlyViewed…
│   │   ├── lib/                  # api.ts (client HTTP), format, shipping, seo, session, theme…
│   │   ├── store/                # Zustand : authStore, cartStore
│   │   ├── i18n/                 # i18next + locales fr/en/ar
│   │   ├── styles/               # tokens.css, ui-kit.css, shell-2027.css, features.css
│   │   └── types/                # Types partagés
│   ├── e2e/                      # Tests Playwright (smoke + axe)
│   ├── scripts/                  # analyze, prerender, check-image-urls, capture-screenshots
│   ├── public/                   # Logos, manifest PWA, offline.html, favicon
│   ├── docs/                     # ci.md, screenshots
│   ├── DESIGN.md                 # Design system
│   └── .env.example
├── .github/workflows/web-ci.yml  # CI du frontend
├── render.yaml                   # Blueprint Render (API + site statique)
└── README.md
```

**Flux général**

```
Navigateur ──► web (React SPA, Render static / Vite en dev)
                 │  fetch(credentials: include, X-Session-Id, Accept-Language)
                 ▼
              api (NestJS, /api/v1/*, /health) ──► MongoDB Atlas
                 │
                 └──► SMTP (optionnel) pour les emails
```

En développement, Vite proxifie `/api` et `/health` vers `http://localhost:3000`, ce qui garde les cookies en same-origin.

---

## Stack technique

| Couche | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS 4, React Router 7, TanStack Query 5, Zustand 5, react-hook-form + Zod, i18next / react-i18next, vite-plugin-pwa (Workbox) |
| Backend | NestJS 12, Mongoose 9, Passport JWT, class-validator / class-transformer, bcryptjs, helmet, cookie-parser, Nodemailer, Terminus |
| Base de données | MongoDB Atlas (cluster M0 gratuit suffisant) |
| Tests | Vitest (API + web), Testing Library, Playwright + axe-core (e2e / accessibilité), supertest |
| Qualité | oxlint, Prettier, `tsc -b` |
| Déploiement | Render (Blueprint `render.yaml`), GitHub Actions pour la CI web |

L'API est en ESM (`"type": "module"`) : les imports relatifs utilisent l'extension `.js`.

---

## Prérequis

- **Node.js 20+** (la CI utilise Node 22) et npm
- Un compte [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
- Un compte [Render](https://render.com) pour le déploiement
- Optionnel : un serveur SMTP (sans lui, les emails sont seulement journalisés)
- Optionnel : Chromium pour Playwright (`npx playwright install chromium`)

---

## Installation rapide

```bash
# 1. API
cd api
cp .env.example .env          # puis éditer MONGODB_URI, JWT_SECRET, etc.
npm install
npm run seed                  # données de démo + compte admin + coupon
npm run start:dev             # http://localhost:3000

# 2. Web (autre terminal)
cd web
cp .env.example .env          # laisser VITE_API_URL vide en local
npm install
npm run dev                   # http://localhost:5173
```

Sous PowerShell, remplacez `cp` par `Copy-Item`.

Vérifications :

- `http://localhost:3000/health` répond avec l'état de l'API et de MongoDB
- `http://localhost:5173` redirige vers `/fr`

---

## Configuration MongoDB Atlas

1. Créez un projet puis un cluster **M0 (Free)**.
2. **Network Access** : ajoutez `0.0.0.0/0` en développement (ou votre IP). Pour Render, autorisez les IP sortantes de votre service ou `0.0.0.0/0`.
3. **Database Access** : créez un utilisateur (identifiant + mot de passe).
4. **Connect → Drivers** : copiez l'URI `mongodb+srv://…`, remplacez `<password>` et ajoutez le nom de base `boutique` après `.mongodb.net/`.

> Les **transactions** MongoDB sont utilisées à la création de commande : elles nécessitent un replica set (c'est le cas d'Atlas, y compris M0).

---

## Variables d'environnement

### API (`api/.env`)

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `MONGODB_URI` | oui | URI `mongodb+srv://…/boutique`. L'API refuse de démarrer sans elle. |
| `JWT_SECRET` | oui | Secret de signature des JWT. **Changez la valeur par défaut `change-me`.** |
| `CLIENT_URL` | oui | Origine(s) autorisée(s) par CORS, séparées par des virgules (ex. `https://boutique-web.onrender.com`). Les origines `localhost` / `127.0.0.1` sont toujours acceptées. La première valeur sert aussi aux liens dans les emails. |
| `PORT` | non | Port d'écoute (défaut `3000`). Render l'injecte automatiquement. |
| `ADMIN_EMAIL` | seed | Email du compte admin créé/mis à jour par `npm run seed`. |
| `ADMIN_PASSWORD` | seed | Mot de passe de ce compte. `ADMIN_EMAIL` et `ADMIN_PASSWORD` doivent être définis ensemble. |
| `ADMIN_NAME` | non | Nom affiché (défaut `Administrateur`). |
| `SMTP_HOST` | non | Hôte SMTP. Vide = emails journalisés (dry-run). |
| `SMTP_PORT` | non | Port SMTP (défaut `587`). |
| `SMTP_SECURE` | non | `true` pour TLS implicite (port 465). |
| `SMTP_USER` / `SMTP_PASS` | non | Identifiants SMTP. |
| `MAIL_FROM` | non | Expéditeur (défaut `Boutique <no-reply@boutique.tn>`). |
| `NODE_ENV` | non | Avec `production` : cookie `secure`, le token de reset n'est plus renvoyé dans la réponse. |

### Web (`web/.env`)

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | **Local** : laisser vide (proxy Vite, cookies same-origin). **Production** : URL publique de l'API, sans slash final. |

Les fichiers `.env` sont ignorés par Git (`.gitignore`) : ne les commitez jamais.

---

## Données de démo (seed)

```bash
cd api
npm run seed
```

Le script **vide** les collections `brands`, `categories` et `products`, puis recrée :

- **8 marques** : Zara, Bershka, Mango, Stradivarius, Guess, Lacoste, Armani, Polo Ralph Lauren
- **9 catégories** : genre × type (ex. `femme-vetements`, `homme-chaussures`, `enfant-accessoires`)
- **25 produits** multilingues FR/EN/AR avec variantes (taille, couleur, stock, SKU), images Unsplash, promotions éventuelles
- **Un compte admin** si `ADMIN_EMAIL` et `ADMIN_PASSWORD` sont définis (upsert par email)
- **Le coupon `BIENVENUE10`** : −10 %, sous-total minimum 50 TND, 1000 utilisations max

> Le seed ne touche pas aux utilisateurs clients, commandes, avis ni favoris existants, mais les produits sont recréés avec de nouveaux identifiants : les références existantes (favoris, commandes) vers d'anciens produits deviennent orphelines. À éviter sur une base de production.

`npm run repair:demo-images` corrige les URL d'images de démo (voir `api/src/scripts/repair-demo-images.ts`), et `npm run check:images` côté web vérifie que les URL d'images répondent.

---

## Scripts npm

### `api/`

| Commande | Rôle |
| --- | --- |
| `npm run start:dev` | Build puis `node --watch dist/main.js` |
| `npm run start` / `start:debug` | Démarrage Nest / avec debugger et watch |
| `npm run start:prod` | `node dist/main.js` |
| `npm run build` | Compile vers `dist/` |
| `npm run seed` | Remplit catalogue, admin et coupon |
| `npm run repair:demo-images` | Répare les images de démo |
| `npm run lint` | oxlint (type-aware) sur `src/` et `test/` |
| `npm run format` | Prettier |
| `npm test` / `test:watch` / `test:cov` | Tests unitaires Vitest |
| `npm run test:e2e` | Tests e2e (`vitest.config.e2e.ts`) |

### `web/`

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Vite avec HMR (port 5173) |
| `npm run build` | `tsc -b` puis build de production (PWA incluse) |
| `npm run preview` | Sert le build |
| `npm run prerender` | Après `build` : copie `index.html` pour les routes clés |
| `npm run lint` | oxlint |
| `npm run format` / `format:check` | Prettier (écriture / vérification) |
| `npm run typecheck` | `tsc -b` |
| `npm test` / `test:watch` | Vitest (jsdom) |
| `npm run test:e2e` | Playwright (build + preview sur le port 4173) |
| `npm run analyze` | Build + treemap `dist/stats.html` |
| `npm run check:images` | Vérifie les URL d'images |

---

## Règles métier

### Prix et devise

Tous les montants sont des entiers en **millimes**. Le formatage (« 12,500 TND ») est fait côté affichage (`web/src/lib/format.ts`, `formatTnd` côté API pour les emails).

### Livraison

Définie dans `api/src/orders/shipping.ts` et dupliquée dans `web/src/lib/shipping.ts` (les deux doivent rester alignés).

- Forfait : **7,000 TND**
- **Gratuite** dès **200 TND** (calculé après remises coupon et fidélité)
- Supplément par gouvernorat :

| Supplément | Gouvernorats |
| --- | --- |
| 0 | Tunis, Ariana, Ben Arous, Manouba |
| +1,000 TND | Nabeul, Zaghouan |
| +1,500 TND | Bizerte |
| +2,000 TND | Sousse, Monastir, Béja (et valeur par défaut pour un gouvernorat inconnu) |
| +2,500 TND | Mahdia, Sfax, Kairouan, Siliana, Jendouba, Kef |
| +3,000 TND | Gabès, Gafsa, Kasserine, Sidi Bouzid |
| +3,500 TND | Médenine, Tozeur, Kébili |
| +4,000 TND | Tataouine |

### Codes promo

Types `percent` (0–100) ou `fixed` (millimes). Validations : code actif, non expiré (`expiresAt`), non épuisé (`maxUses`, 0 = illimité), sous-total ≥ `minSousTotal`. La remise ne dépasse jamais le sous-total. Le compteur d'usage est incrémenté à la commande et décrémenté à l'annulation.

### Fidélité

- **Gain** : 1 point par tranche de 1 TND dépensée (après remises), uniquement pour les clients connectés
- **Crédit** des points gagnés lorsque la commande passe à `livree` (une seule fois, drapeau `pointsCredites`)
- **Utilisation** : 1 point = 50 millimes (100 points = 5 TND), plafonné au solde et au montant restant à payer ; débit atomique
- **Annulation** : les points utilisés sont restitués (`refund`)
- Historique des 50 derniers mouvements (`earn`, `redeem`, `refund`, `adjust`)

### Ordre de calcul d'une commande

```
sous-total  →  − coupon  →  − points fidélité  →  + livraison  =  total
```

### Commandes

- Numéro : `BTQ-AAAAMMJJ-NNNN`, séquence atomique par jour dans la collection `counters` (`_id: "orders:AAAAMMJJ"`, `$inc` dans la transaction de création, qui est rejouée automatiquement en cas de conflit d'écriture)
- Statuts : `en_attente` → `confirmee` → `expediee` → `livree`, ou `annulee`
- Création **transactionnelle** : décrément atomique du stock par SKU (échec `OUT_OF_STOCK` si insuffisant), incrément de `popularite`, débit des points, usage du coupon
- Annulation client : depuis `en_attente` ou `confirmee`. Annulation admin : aussi depuis `expediee`. Une commande annulée ne peut plus changer de statut.
- L'annulation restitue stock, coupon et points, passe le paiement à `refunded` s'il était `paid`, et notifie les abonnés aux alertes de retour en stock
- Paiement : `cod` (à la livraison) ou `online` (statuts `pending`, `paid`, `failed`, `refunded`). Un paiement en ligne réussi confirme automatiquement la commande.
- Chaque changement de statut est tracé dans `historiqueStatuts`

### Avis

Un avis par utilisateur et par produit (upsert). `verifie` est vrai si l'utilisateur a une commande `livree` contenant le produit. La note moyenne et le nombre d'avis sont dénormalisés sur le produit. L'auteur est affiché abrégé (« Sarra B. »). Pagination par curseur.

### Alertes retour en stock

Un email par couple (produit, SKU, email). Les abonnés sont notifiés quand une variante repasse en stock après une annulation.

---

## Référence de l'API

- Préfixe : **`/api/v1`** (sauf `GET /health`, à la racine)
- Authentification : JWT dans le cookie httpOnly `boutique_token` (7 jours) ; le header `Authorization: Bearer <token>` est aussi accepté
- Panier : header **`X-Session-Id`** obligatoire
- Langue : paramètre `?lang=fr|en|ar` (ou header `Accept-Language` envoyé par le front)
- Validation globale : `whitelist` + `transform` ; erreurs normalisées par `HttpExceptionFilter` (objet avec `code` et `message`)

Légende : 🔓 public · 🔐 utilisateur connecté · 👤 connecté optionnel · 🛡️ admin

### Santé

| Méthode | Route | Accès | Description |
| --- | --- | --- | --- |
| GET | `/health` | 🔓 | État de l'API et de MongoDB (utilisé par Render) |

### Authentification

| Méthode | Route | Accès | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | 🔓 | Inscription, pose le cookie, fusionne le panier de session |
| POST | `/auth/login` | 🔓 | Connexion (refus si compte désactivé) |
| POST | `/auth/logout` | 🔓 | Supprime le cookie |
| GET | `/auth/me` | 🔐 | Utilisateur courant |
| PATCH | `/auth/me` | 🔐 | Modifier nom / téléphone |
| POST | `/auth/forgot-password` | 🔓 | Génère un lien (valide 1 h) ; réponse identique que le compte existe ou non |
| POST | `/auth/reset-password` | 🔓 | Définit un nouveau mot de passe avec le token |

### Catalogue

| Méthode | Route | Accès | Description |
| --- | --- | --- | --- |
| GET | `/products` | 🔓 | Liste paginée par curseur (`limit` ≤ 20) avec filtres : `genre`, `type`, `taille`, `couleur`, `marque`/`brandSlug`, `prixMin`, `prixMax`, `promotion`, `disponible`, `trancheAge` (`0-2`, `3-6`, `7-12`), `sousCategorie`, `tri` (`nouveautes`, `prix_asc`, `prix_desc`, `popularite`) |
| GET | `/products/search?q=` | 🔓 | Recherche plein texte |
| GET | `/products/by-ids` | 🔓 | Produits par identifiants (favoris, récemment vus) |
| GET | `/products/:slug` | 🔓 | Détail produit |
| GET | `/products/:slug/related` | 🔓 | Produits associés |
| GET | `/categories`, `/categories/:slug` | 🔓 | Catégories |
| GET | `/brands`, `/brands/:slug` | 🔓 | Marques |

### Avis et alertes de stock

| Méthode | Route | Accès | Description |
| --- | --- | --- | --- |
| GET | `/products/:slug/reviews` | 🔓 | Avis visibles + résumé (moyenne, distribution), curseur |
| GET | `/products/:slug/reviews/mine` | 🔐 | Mon avis et droit à l'achat vérifié |
| PUT | `/products/:slug/reviews` | 🔐 | Créer / modifier mon avis |
| DELETE | `/products/:slug/reviews/mine` | 🔐 | Supprimer mon avis |
| POST | `/products/:slug/stock-alert` | 👤 | S'abonner à une variante en rupture |

### Panier (header `X-Session-Id`)

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/cart` | Contenu du panier |
| POST | `/cart/items` | Ajouter une ligne |
| PATCH | `/cart/items/:itemId` | Modifier la quantité |
| DELETE | `/cart/items/:itemId` | Retirer une ligne |
| DELETE | `/cart` | Vider le panier |

### Commandes

| Méthode | Route | Accès | Description |
| --- | --- | --- | --- |
| POST | `/orders/quote` | 👤 | Aperçu du total (coupon, points, livraison) sans créer de commande |
| POST | `/orders` | 👤 | Créer une commande (invité ou connecté) |
| GET | `/orders/mine` | 🔐 | Mes commandes |
| GET | `/orders/mine/:numero` | 🔐 | Détail d'une de mes commandes |
| POST | `/orders/mine/:numero/cancel` | 🔐 | Annuler ma commande |
| GET | `/orders/:numero?telephone=` | 🔓 | Suivi invité (numéro + téléphone) |
| POST | `/orders/:numero/cancel` | 🔓 | Annulation invité (téléphone dans le corps) |

### Paiements (stub)

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/payments/checkout/:numero` | Infos de paiement (`provider: "stub"`, montant, devise TND) |
| POST | `/payments/webhook` | Reçoit `{ numero, status: "paid" \| "failed", ref? }` — en-tête `x-webhook-secret` requis |
| POST | `/payments/simulate/:numero?telephone=` | Simule un paiement réussi (démo) — propriétaire de la commande uniquement |

### Compte (`/users/me`, 🔐)

| Méthode | Route | Description |
| --- | --- | --- |
| GET / POST | `/users/me/adresses` | Lister / ajouter une adresse |
| PATCH / DELETE | `/users/me/adresses/:index` | Modifier / supprimer une adresse |
| GET | `/users/me/fidelite` | Solde, valeur et historique des points |
| GET | `/users/me/favoris` | Favoris |
| POST | `/users/me/favoris/:productId` | Ajouter / retirer un favori (toggle) |

### Administration (`/admin`, 🛡️)

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/admin/dashboard` | Commandes, chiffre d'affaires, ruptures |
| GET | `/admin/dashboard/advanced?days=` | Analytics (7 à 365 jours, défaut 30) |
| GET | `/admin/stock-alerts?seuil=` | Stocks bas (seuil par défaut 3) |
| GET | `/admin/orders` | Filtres : `statut`, `from`, `to`, `q`, `limit` (≤ 2000) |
| GET | `/admin/orders/export` | Export CSV (`commandes.csv`, UTF-8 avec BOM, protégé contre l'injection de formules) |
| PATCH | `/admin/orders/:numero/status` | Changer le statut (note, transporteur, suivi) |
| GET / POST | `/admin/products` | Lister / créer |
| PATCH / DELETE | `/admin/products/:id` | Modifier / supprimer |
| PATCH | `/admin/products/:id/variants/:sku/stock` | Réapprovisionner / corriger le stock d'une variante (`{ delta }` ou `{ stock }`, atomique) |
| GET / POST | `/admin/brands` | Lister / créer |
| PATCH / DELETE | `/admin/brands/:id` | Modifier / supprimer |
| GET / POST | `/admin/coupons` | Lister / créer |
| PATCH / DELETE | `/admin/coupons/:id` | Modifier / supprimer |
| GET | `/admin/users?q=&role=&limit=` | Lister les utilisateurs |
| PATCH | `/admin/users/:id` | Modifier (activation, rôle) |
| GET | `/admin/reviews?visible=` | Lister les avis |
| PATCH / DELETE | `/admin/reviews/:id` | Masquer / afficher / supprimer |

### Codes d'erreur courants

`EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `ACCOUNT_DISABLED`, `RESET_INVALID`, `SESSION_REQUIRED`, `OUT_OF_STOCK`, `VARIANT_NOT_FOUND`, `INVALID_PRODUCT`, `COUPON_INVALID`, `COUPON_EXPIRED`, `COUPON_EXHAUSTED`, `COUPON_MIN`, `LOYALTY_INSUFFICIENT`, `ORDER_NOT_FOUND`, `ORDER_NOT_CANCELLABLE`, `ORDER_CANCELLED`, `INVALID_STATUS`, `INVALID_DATE`, `PRODUCT_NOT_FOUND`, `REVIEW_NOT_FOUND`, `NOT_ONLINE`.

---

## Modèle de données

Collections MongoDB (Mongoose, `timestamps: true`) :

| Collection | Champs principaux |
| --- | --- |
| `products` | `titre`, `description`, `brandNom` (localisés FR/EN/AR), `slug` (unique), `brandId`, `brandSlug`, `genre`, `type`, `sousCategorie`, `prix`, `prixPromo`, `images[]`, `variantes[]` (`taille`, `couleur`, `stock`, `sku`), `tags[]`, `trancheAge`, `actif`, `popularite`, `noteMoyenne`, `nbAvis`. Index : `genre+type+createdAt`, `brandId+genre+type`, `brandSlug`, `prix`, index texte (`titre.fr`, `titre.en`, `brandNom.fr`, `tags`) |
| `brands` | `slug`, `nom`, `description` (localisés), `coverImage`, `paysOrigine`, `actif` |
| `categories` | `nom` (localisé), `slug` (`genre-type`), `genre`, `type` |
| `users` | `email` (unique), `passwordHash`, `nom`, `telephone`, `role` (`client` / `admin`), `adresses[]`, `favoris[]`, `actif`, `pointsFidelite`, `fideliteHistorique[]`, `resetTokenHash`, `resetTokenExpires` |
| `orders` | `numero` (unique), `userId?`, `invite` (nom, téléphone, adresse, gouvernorat, email, notes), `items[]` (instantané titre/prix/variante), `sousTotal`, `remise`, `couponCode`, `fraisLivraison`, `total`, `paiement`, `paiementStatut`, `paiementRef`, `statut`, `historiqueStatuts[]`, `transporteur`, `suiviNumero`, `pointsUtilises`, `remiseFidelite`, `pointsGagnes`, `pointsCredites`, `lang`. Index : téléphone, statut, utilisateur, date |
| `coupons` | `code` (unique, majuscules), `type`, `valeur`, `minSousTotal`, `expiresAt`, `maxUses`, `usedCount`, `actif` |
| `carts` | Panier rattaché à une session (puis fusionné dans l'utilisateur) ; expire après 30 jours d'inactivité |
| `reviews` | `productId`, `productSlug`, `userId`, `auteur`, `note`, `titre`, `commentaire`, `verifie`, `visible` |
| `stock_subscriptions` | `productId`, `variantSku`, `email`, `lang`, `userId?`, `notifiedAt` |

Les contenus textuels du catalogue sont stockés sous la forme `{ fr, en, ar }`.

---

## Frontend

### Routes

Toutes les routes sont préfixées par la langue (`/` redirige vers `/fr`). Les pages sont chargées en lazy loading.

| Route | Page |
| --- | --- |
| `/:lang` | Accueil |
| `/:lang/:genre/:type` | Catalogue (ex. `/fr/femme/vetements`) |
| `/:lang/:genre/:type/:slug` | Fiche produit |
| `/:lang/marques`, `/:lang/marques/:slug` | Marques |
| `/:lang/panier` | Panier |
| `/:lang/checkout` | Paiement / livraison |
| `/:lang/commande/:numero` | Confirmation / suivi de commande |
| `/:lang/connexion`, `/inscription` | Authentification |
| `/:lang/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe` | Récupération de compte |
| `/:lang/compte` | Espace client (profil, adresses, commandes, fidélité) |
| `/:lang/favoris` | Favoris |
| `/:lang/admin` | Back-office (onglets : aperçu, commandes, produits, stock, coupons, marques, utilisateurs, avis) |

### Points clés

- **Client HTTP** (`lib/api.ts`) : `credentials: "include"`, envoie `Accept-Language` et `X-Session-Id`, normalise les erreurs
- **État** : TanStack Query pour les données serveur, Zustand pour l'auth et le panier
- **SEO** : composant `Seo.tsx` (titres, meta), `prerender.mjs` génère des shells HTML pour les routes clés (ce n'est pas du SSR)
- **PWA** : `vite-plugin-pwa` en `generateSW`, fallback `offline.html`, les routes `/api` et `/health` ne sont jamais mises en cache en navigation. Manifest : « Pour L Ameni », thème `#141210`
- **Renommer la marque** : modifier `web/src/lib/brand.ts` (nom, slogan trilingue, saison, ville)
- **Accessibilité** : WCAG AA visé, focus visible, zones tactiles 44 px, `prefers-reduced-motion` respecté

---

## Internationalisation

- Langues : `fr` (défaut), `en`, `ar` (écriture RTL, police Noto Sans Arabic)
- Fichiers : `web/src/i18n/locales/{fr,en,ar}.json`
- La langue est lue dans l'URL (`/fr`, `/en`, `/ar`) et synchronisée (`LocaleSync`, `LanguageSwitcher`)
- L'API renvoie les textes dans la langue demandée (`resolveLocalized`) et les emails sont envoyés dans la langue de la commande

---

## Design system

Détails complets dans [`web/DESIGN.md`](web/DESIGN.md). En résumé : direction « magazine de mode » éditoriale et ludique.

- **Couleurs** : crème `#F4EFE6`, encre `#111111`, orange `#FF5B2E` (femme), bleu `#3B5BFF` (homme), jaune `#FFE27A` (enfant), sauge `#C9D8B6` ; fond sombre `#0E0E0E`
- **Typographie** : Archivo (titres), Instrument Serif italique (accents), Inter (corps)
- **Matière** : grain SVG, contours nets, boutons en pilule, ombres dures décalées
- **Mouvement** : View Transitions, animations scroll-driven CSS, titre cinétique, curseur custom desktop ; uniquement `transform` / `opacity`
- **Tokens** : `web/src/styles/tokens.css`, composants UI dans `web/src/components/ui/`

---

## Emails transactionnels

Envoyés via Nodemailer, en FR / EN / AR, sans jamais bloquer ni faire échouer la requête appelante.

| Type | Déclencheur |
| --- | --- |
| `order_created` | Commande créée |
| `order_confirmed` | Statut `confirmee` ou paiement en ligne reçu |
| `order_shipped` | Statut `expediee` (transporteur et suivi inclus) |
| `order_delivered` | Statut `livree` (points gagnés) |
| `order_cancelled` | Commande annulée |
| `password_reset` | Demande de réinitialisation (lien valide 1 h) |
| `back_in_stock` | Variante de nouveau disponible |

Sans `SMTP_HOST`, chaque email est simplement journalisé (`[mail:dry-run]`). Hors production, `POST /auth/forgot-password` renvoie aussi `devResetToken` pour tester sans SMTP.

---

## Tests et qualité

```bash
# API
cd api
npm test            # unitaires (ex. loyalty.service, mail.templates)
npm run test:e2e    # e2e (supertest)
npm run lint

# Web
cd web
npm run lint
npm run format:check
npm run typecheck
npm test            # Button, cartStore, format…
npx playwright install chromium
npm run test:e2e    # smoke FR, navigation catalogue femme, audit axe (violations critiques)
```

**CI** : `.github/workflows/web-ci.yml` exécute sur chaque push / pull request touchant `web/` : `npm ci`, `lint`, `format:check`, `typecheck`, `test` (Node 22). Les e2e Playwright ne tournent pas en CI par défaut. Détails dans [`web/docs/ci.md`](web/docs/ci.md). Il n'existe pas de CI pour l'API.

**Budget** : lancez `npm run analyze` avant d'ajouter une dépendance volumineuse et consultez `dist/stats.html`.

---

## Déploiement sur Render

Le Blueprint `render.yaml` déclare deux services :

| Service | Type | Détails |
| --- | --- | --- |
| `boutique-api` | Web service Node (`rootDir: api`) | Build `npm ci && npm run build`, start `node dist/main.js`, healthcheck `/health` |
| `boutique-web` | Site statique (`rootDir: web`) | Build `npm ci && npm run build`, publication `dist`, réécriture `/*` → `/index.html` (SPA) |

**Étapes**

1. Poussez le dépôt sur GitHub / GitLab / Bitbucket.
2. Dashboard Render : **New → Blueprint** et sélectionnez le dépôt.
3. Renseignez les variables `sync: false` :
   - API : `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (URL du site statique), et si besoin `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` (`SMTP_PORT=587` et `SMTP_SECURE=false` sont préremplis)
   - Web : `VITE_API_URL` (URL publique de l'API, sans slash final)
4. Déployez. Après le premier déploiement, lancez le seed depuis votre poste avec un `MONGODB_URI` pointant sur la base de production (ou via le shell Render).

**Contraintes Render à garder en tête**

- Le serveur écoute sur `0.0.0.0:$PORT` (déjà le cas).
- Le système de fichiers est éphémère : aucune donnée n'est écrite localement (tout est dans MongoDB).
- Un web service gratuit se met en veille après 15 min d'inactivité (premier appel lent).
- Render tourne sous Linux : les chemins sont sensibles à la casse.
- Un service par application.

**Important — cookies et domaines** : l'authentification repose sur un cookie `SameSite=Lax`. Si le front et l'API sont sur deux domaines distincts (`*.onrender.com` sont des sites différents), le navigateur n'enverra pas le cookie sur les appels cross-site. Pour une authentification fiable en production, servez le front et l'API sous le même domaine parent (ex. `www.exemple.tn` et `api.exemple.tn` via des domaines personnalisés) ou faites passer l'API par le même origin (réécriture/proxy). Adaptez `sameSite` / `secure` si vous choisissez le cross-site.

---

## Sécurité

Déjà en place :

- Mots de passe hachés avec bcrypt (10 tours)
- JWT dans un cookie `httpOnly`, `SameSite=Lax`, `secure` en production, durée 7 jours
- `helmet`, validation stricte des DTO (`whitelist`), CORS restreint à `CLIENT_URL` (+ localhost)
- Routes admin protégées par `JwtAuthGuard` + `RolesGuard` (`admin`)
- Réinitialisation de mot de passe : token aléatoire de 32 octets, seul son hash SHA-256 est stocké, expiration 1 h, pas d'énumération d'emails
- Export CSV neutralisant l'injection de formules
- Débit des points et stock en opérations atomiques

---

## Limites connues et pistes d'amélioration

À traiter avant une vraie mise en production :

- **Paiement en ligne = stub** : le webhook exige l'en-tête `x-webhook-secret` (`PAYMENT_WEBHOOK_SECRET`, refusé en production s'il n'est pas défini) et `POST /payments/simulate/:numero` n'est réservé qu'au propriétaire de la commande (compte connecté ou `?telephone=`), et désactivé en production sauf `ENABLE_PAYMENT_STUB=true` (activé dans `render.yaml` pour la démo). Intégrer un vrai prestataire (Konnect, Paymee, Flouci…) et vérifier la signature de ses webhooks avant une vraie mise en production.
- **Pas de rate limiting** sur l'API (notamment `/auth/login`, `/auth/forgot-password`).
- **Cookie d'authentification** : `SameSite=None; Secure` en production (front et API sur des domaines Render différents), `Lax` en développement.
- **Frais de livraison dupliqués** entre `api` et `web` : l'API fait foi, le front ne sert qu'à l'affichage.
- **CI** limitée au frontend ; pas de tests e2e Playwright en CI.
- **Seed** : relançable (upsert par slug, stock et compteurs conservés) ; `npm run seed -- --reset` repart d'un catalogue vierge, et le script refuse de tourner avec `NODE_ENV=production` sans `SEED_FORCE=true`.
- **Index texte de recherche** : il couvre `titre.fr`, `titre.en`, `brandNom.fr` et `tags` ; l'arabe et les noms de marque en/ar passent par la recherche de secours par préfixe. Étendre l'index nécessite de le recréer (`syncIndexes`).
- **Produits d'une marque désactivée** : masqués du catalogue via le champ dénormalisé `brandActif` (anciens produits sans champ = visibles).
- Le fichier `api/README.md` est le gabarit NestJS par défaut ; les dossiers `api/.agents` et `api/.claude` contiennent des skills d'assistance IA et ne font pas partie de l'application.

---

## Dépannage

| Symptôme | Cause probable / solution |
| --- | --- |
| L'API ne démarre pas : `MONGODB_URI` manquant | Créez `api/.env` depuis `.env.example`. |
| `MongooseServerSelectionError` | IP non autorisée dans Atlas, identifiants ou URI incorrects. |
| Erreur de transaction à la commande | La base n'est pas un replica set (utilisez Atlas). |
| Erreur CORS dans le navigateur | Ajoutez l'origine du front à `CLIENT_URL` (séparées par des virgules). |
| Connexion impossible en production, cookie absent | Voir « Cookies et domaines » : front et API sur domaines distincts. |
| `SESSION_REQUIRED` sur `/cart` | Le header `X-Session-Id` est manquant (envoyé automatiquement par le front). |
| Les emails n'arrivent pas | `SMTP_HOST` vide (mode journal) ou identifiants SMTP incorrects : consultez les logs de l'API. |
| Le seed échoue : `ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis ensemble` | Définissez les deux variables, ou aucune. |
| Premier appel très lent sur Render | Service gratuit en veille. |
| `npm run test:e2e` (web) échoue | Installez Chromium : `npx playwright install chromium`. |
