# CLAUDE.md — SPORT ROLLER PUB MARKETING

> Fichier de consignes pour Claude Code. À lire au début de chaque session.
> Langue de travail : **français** (code et noms de variables en anglais, contenus du site en français).

---

## 1. Le projet en bref

SPORT ROLLER PUB MARKETING est une entreprise basée à **Abidjan (Côte d'Ivoire)** qui réunit deux activités :

1. **SPORT ROLLER PUB** : publicité terrain, street marketing, distribution de flyers et prospectus, activation de marque, animation commerciale, campagnes de sensibilisation, parades publicitaires avec camions, hôtesses événementielles, collecte de données commerciales par des agents.
2. **ROLLER TRAINING & SHOP** : cours de roller (domicile, individuel, collectif, perfectionnement) et boutique d'équipements (rollers, protections, casques, roues, pièces).

Le site n'est **pas une vitrine** : c'est une plateforme commerciale autonome où le client découvre, configure, réserve, demande un devis, achète et **paie en ligne**, et où l'entreprise gère tout depuis un tableau de bord.

**Cible :** entreprises, commerces, marques, associations, organisateurs d'événements, particuliers. Très majoritairement sur **mobile**, souvent avec une connexion variable.

---

## 2. Ressources déjà présentes dans ce dossier

Le dossier contient déjà **un fichier image et un fichier vidéo** fournis par le client.

- Au début du projet : lister ces fichiers, les **déplacer dans `public/media/`** sans les modifier, et me dire leur nom, leur poids et leurs dimensions.
- L'image sert en priorité d'identité visuelle (logo ou visuel principal) ; la vidéo sert d'arrière-plan ou de séquence d'ouverture de l'accueil immersif. **Demander confirmation** avant de décider de leur usage.
- Créer des versions optimisées (WebP/AVIF pour l'image ; MP4 H.264 compressé + poster pour la vidéo) en **conservant les originaux**.

---

## 3. Identité visuelle et expérience

- **Couleurs dominantes** : noir profond et vert lumineux (néon).
  - `--color-bg: #050505`
  - `--color-surface: #111111`
  - `--color-neon: #39FF14` (accent principal, lueurs, boutons)
  - `--color-neon-soft: #00E676`
  - `--color-text: #F5F5F5`, `--color-muted: #9CA3AF`
- Typographie : une police display énergique pour les titres (ex. *Bebas Neue* ou *Archivo Black*), une police lisible pour le texte (ex. *Inter*).
- **Accueil immersif** : scène 3D (rollers, flyers, roues, éléments urbains flottants), effets de lueur verte, parallaxe, transitions fluides, défilement doux. L'accueil propose clairement le choix entre les **deux univers**.
- **Règles impératives** pour l'immersion :
  - Mobile d'abord : tout doit fonctionner et être beau à 360 px de large.
  - La 3D est **chargée en différé** et ne bloque jamais l'affichage du contenu.
  - Prévoir une **version allégée** (image/vidéo à la place de la 3D) pour les appareils modestes, les connexions lentes et `prefers-reduced-motion`.
  - Objectif : LCP < 2,5 s en 4G sur mobile, score Lighthouse mobile ≥ 85.
  - Contraste suffisant : le vert néon ne doit pas servir pour du petit texte sur fond clair.

---

## 4. Stack technique

| Rôle | Outil |
|---|---|
| Framework | **Next.js** (App Router) + **TypeScript** strict |
| Style | **Tailwind CSS** + variables CSS de la charte |
| 3D | **React Three Fiber** + **@react-three/drei** |
| Animations | **GSAP** (ScrollTrigger) et/ou **Framer Motion**, **Lenis** pour le défilement |
| Base de données | **PostgreSQL** via **Supabase** (auth, stockage des images, base) |
| ORM / validation | **Prisma** (ou client Supabase) + **Zod** pour toutes les entrées |
| Paiement | Agrégateur ivoirien compatible **Orange Money, MTN MoMo, Moov Money, Wave et carte bancaire** (ex. CinetPay — à confirmer avec le client avant intégration) |
| Emails | Resend (ou équivalent) ; WhatsApp/SMS en phase ultérieure |
| Hébergement | Vercel (front) + Supabase |

Ne pas ajouter de dépendance importante sans me l'expliquer et attendre mon accord.

---

## 5. Arborescence du code

```
/
├── CLAUDE.md
├── public/
│   ├── media/            # image et vidéo fournies + versions optimisées
│   └── models/           # modèles 3D (.glb compressés)
├── src/
│   ├── app/
│   │   ├── (site)/
│   │   │   ├── page.tsx                 # accueil immersif
│   │   │   ├── pub/                     # univers SPORT ROLLER PUB
│   │   │   │   ├── page.tsx
│   │   │   │   ├── services/[slug]/     # fiche + configurateur
│   │   │   │   ├── devis/
│   │   │   │   └── zones/
│   │   │   ├── roller/                  # univers ROLLER TRAINING & SHOP
│   │   │   │   ├── page.tsx
│   │   │   │   ├── cours/
│   │   │   │   ├── reservation/
│   │   │   │   └── actualites/
│   │   │   ├── boutique/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── [slug]/
│   │   │   │   └── panier/
│   │   │   ├── paiement/
│   │   │   ├── a-propos/  contact/  mentions-legales/  cgv/
│   │   ├── compte/                      # espace client (connecté)
│   │   ├── admin/                       # tableau de bord (rôle admin)
│   │   └── api/
│   │       └── webhooks/paiement/       # confirmation de paiement
│   ├── components/
│   │   ├── three/        # scènes et objets 3D
│   │   ├── ui/           # boutons, cartes, formulaires
│   │   ├── layout/       # en-tête, pied de page, navigation
│   │   └── sections/     # blocs de pages
│   ├── lib/              # db, paiement, emails, prix, dates
│   ├── server/           # actions serveur et logique métier
│   └── styles/
├── prisma/ (ou supabase/)  # schéma, migrations, données de départ
└── tests/
```

---

## 6. Modèle de données (principal)

- **User** (client / coach / admin), **Profile**
- **Zone** : communes d'Abidjan (Plateau, Cocody, Riviera, Angré, Deux-Plateaux, Marcory, Treichville, Adjamé, Yopougon, Abobo, Koumassi, Port-Bouët, Attécoubé, Bingerville) + autres villes
- **Service** (prestation pub) → **ServiceOption** (quantité, durée, nombre d'agents, type d'opération, zone…) avec `pricingMode` : `FIXED` | `CALCULATED` | `QUOTE_ONLY`
- **Quote** (devis) : statuts `REQUESTED → PRICED → ACCEPTED → PAID` (ou `REJECTED`)
- **Order** (commande pub ou boutique) + **OrderItem**
- **Coach**, **CourseType** (domicile, individuel, collectif, perfectionnement), **Level**
- **Session** (créneau) avec `capacity` et `bookedCount`
- **Booking** (réservation de cours)
- **Product** → **ProductVariant** (taille, couleur) avec `stock`
- **Payment** : fournisseur, référence, montant, statut, données brutes du webhook
- **Availability** (jours/créneaux disponibles pour prestations et coachs)
- **Article** (actualités roller), **Notification**, **ContactRequest**

---

## 7. Règles métier à ne jamais enfreindre

1. **Monnaie : FCFA (XOF)**, montants stockés en **entiers**, sans décimales. Affichage : `25 000 FCFA`.
2. **Le prix est toujours recalculé côté serveur.** Ne jamais faire confiance à un montant envoyé par le navigateur.
3. **Devis** : un projet complexe ou personnalisé passe par une demande de devis **sans paiement**. Le paiement n'est possible qu'après validation du prix par l'entreprise.
4. **Paiement confirmé uniquement par le webhook** du fournisseur (signature vérifiée), jamais par la simple redirection de retour. Les webhooks doivent être idempotents.
5. **Cours collectifs** : impossible de réserver au-delà de la capacité. Le contrôle des places se fait dans une **transaction** (pas de surréservation en cas de clics simultanés). Une place est bloquée temporairement pendant le paiement puis libérée si le paiement échoue ou expire.
6. **Stock boutique** : décrémenté à la confirmation du paiement ; pas de vente d'une variante à stock nul.
7. Cours à domicile : l'adresse et la zone sont obligatoires ; vérifier que la zone est desservie.
8. Chaque commande, réservation et paiement envoie une **confirmation** au client et une **notification** à l'entreprise.
9. Fuseau horaire des réservations : **Africa/Abidjan**.

---

## 8. Sécurité et données

- Aucune clé secrète dans le code : tout passe par `.env.local` (fournir un `.env.example` sans valeurs réelles).
- Validation **Zod** de toutes les entrées, côté serveur.
- Accès `/admin` réservé au rôle admin, contrôlé côté serveur (pas seulement masqué dans l'interface).
- Ne jamais stocker de numéro de carte ; le paiement est entièrement géré par l'agrégateur.
- Les numéros de téléphone sont au format ivoirien (+225, 10 chiffres).

---

## 9. Façon de travailler ensemble

- On avance **étape par étape** selon la feuille de route ci-dessous. À la fin de chaque étape : résumé de ce qui a été fait, comment le tester, et **attendre ma validation** avant l'étape suivante.
- Avant une modification importante (structure, base de données, dépendance, paiement), **expliquer le plan et attendre mon accord**.
- Expliquer simplement : je ne suis pas forcément développeur.
- Code propre, composants réutilisables, commentaires seulement là où c'est utile.
- Vérifier régulièrement le rendu sur mobile.
- Commandes : `npm run dev` (développement), `npm run build` (vérification), `npm run lint`, `npm test`.

---

## 10. Feuille de route

| # | Étape | Résultat attendu |
|---|---|---|
| 1 | Fondations | Projet Next.js initialisé, charte (couleurs, polices), mise en page, navigation, médias rangés et optimisés |
| 2 | Accueil immersif | Scène 3D, objets flottants, vidéo, transitions, choix des deux univers, version allégée mobile |
| 3 | Pages vitrine | Pages PUB, ROLLER, services, cours, zones, à propos, contact |
| 4 | Base de données & comptes | Schéma, migrations, données de départ, inscription/connexion |
| 5 | Prestations pub | Configurateur d'options, calcul du prix, demande de devis |
| 6 | Cours de roller | Calendrier, créneaux, places restantes, réservation |
| 7 | Boutique | Catalogue, fiches produits, variantes, stock, panier, livraison/retrait |
| 8 | Paiement en ligne | Mobile Money + carte, webhook sécurisé, confirmations |
| 9 | Espace client | Commandes, devis, réservations, paiements, notifications, profil, historique |
| 10 | Administration | Gestion prestations, tarifs, devis, commandes, calendriers, coachs, séances, produits, stocks, paiements, clients, actualités |
| 11 | Finitions | Tests, performance, accessibilité, référencement (SEO local Abidjan), mentions légales, CGV |
| 12 | Mise en ligne | Déploiement, nom de domaine, passage du paiement en mode réel |

**Étape en cours : 1 — Fondations.**
(Mettre à jour cette ligne à chaque étape validée.)
