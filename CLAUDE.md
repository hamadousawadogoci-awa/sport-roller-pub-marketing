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

## 3 bis. Direction artistique : l'immersion sport + marketing

**Concept : « Le scroll, c'est la vitesse. »** Le visiteur ne lit pas une page, il roule. Chaque défilement fait avancer un roller dans la ville d'Abidjan : la page est une piste, les services sont des étapes de la course, et le marketing se répand dans la rue comme des flyers lancés en l'air.

**Principes :**
- Mouvement = sport : vitesse, glisse, élan, freinage, roues qui tournent, lignes de vitesse.
- Marketing = impact : flyers qui volent et retombent avec la gravité, messages qui s'impriment, compteurs façon tableau de score.
- Noir = asphalte de nuit ; vert néon = lumière, énergie, trajectoire.
- Photos de rollers dans la circulation → scènes PUB ; photos d'enfants → scènes ROLLER TRAINING.
- Stack animation : GSAP (ScrollTrigger, SplitText, MotionPath, DrawSVG) via le hook `useGSAP`, Lenis synchronisé avec ScrollTrigger, React Three Fiber pour la 3D, Matter.js chargé en différé pour la gravité des flyers.
- Règles de performance : animer seulement `transform` et `opacity` ; 60 images/s visées ; versions simplifiées sur mobile via `gsap.matchMedia` ; respect de `prefers-reduced-motion` ; tout le contenu reste lisible et accessible sans animation.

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

## 8 bis. Référencement local

Source des coordonnées et textes : `docs/contenue/infos-entreprise.md` (ne jamais inventer une information absente).

- **Communes desservies** : toujours la même liste, dans cet ordre, partout sur le site (bandeau de l'accueil, pied de page « Nous intervenons à… », scène 4 de l'accueil) :
  Abobo • Adjamé • Attécoubé • Cocody • Koumassi • Marcory • Plateau • Port-Bouët • Treichville • Yopougon • Bingerville • Anyama • Songon
  Les quartiers Riviera, Angré, Deux-Plateaux et Saint-Jean sont rattachés à **Cocody** (cités dans la page de Cocody, pas comme communes).
  Source unique dans le code : un seul fichier de données (ex. `src/content/communes.ts`), jamais de liste recopiée.
- **Titre H1 de l'accueil** : « Visibilité terrain & roller dans tous les quartiers d'Abidjan et partout en Côte d'Ivoire ».
- **Bandeau des communes** (juste sous le H1) : défilement continu dont la vitesse suit le scroll, en **vrai texte HTML** (lisible par Google, liste réelle de liens), noms en néon séparés par une roue de roller (décorative, `aria-hidden`). Version fixe sans défilement en `prefers-reduced-motion`.
- **Scène 4 (la tournée dans Abidjan)** : chaque commune de la carte est un **lien texte** vers sa page.
- **Pages par commune** : route `src/app/(site)/zones/[commune]/page.tsx` (ex. `/zones/cocody`), une page par commune de la liste. Chaque page a un **texte réellement différent** (jamais de copier-coller ni de simple remplacement du nom, pénalisé par Google) : services disponibles dans la commune, lieux de cours s'il y en a (Cocody Campus, Bingerville, Port-Bouët, Marcory, Koumassi, Yopougon), bouton devis et bouton WhatsApp. Métadonnées (title, description) propres à chaque commune.
- **Données structurées** : schéma JSON-LD `LocalBusiness` avec l'adresse à Cocody (Abidjan), le téléphone, WhatsApp, et `areaServed` listant toutes les communes + « Côte d'Ivoire ».
- **Balises SEO de l'accueil** :
  - `title` : « Street marketing, flyers & cours de roller à Abidjan | Sport Roller Pub Marketing »
  - `meta description` : « SPORT ROLLER PUB MARKETING : distribution de flyers, street marketing, publicité terrain et activation de marque partout à Abidjan et en Côte d'Ivoire. Cours de roller à domicile et en groupe. »

---

## 9. Façon de travailler ensemble (mode rapide)

Ces règles remplacent les règles de rythme précédentes.

1. **Décide seul** : pour tout choix mineur (noms, structure, textes provisoires, mise en page), choisir la meilleure option selon CLAUDE.md et le storyboard, sans poser de question. Noter chaque choix en une ligne dans `docs/decisions.md`.
2. **Enchaîne** : lots et étapes à la suite, sans attendre d'accord entre deux lots. Pas de plan à valider : planifier en interne et exécuter.
3. **Arrêt seulement** : (a) à la fin de chaque étape, avec un résumé de 5 lignes maximum et comment voir le résultat ; (b) si une information que seul le client possède est nécessaire (clé, compte, tarif, lien, [À COMPLÉTER] bloquant) ; (c) avant une action irréversible (suppression de données, reset de base, paiement réel).
4. **Vérifications** : après chaque lot, seulement `tsc` et `lint` (sortie « OK » ou erreurs). À la fin de l'étape, une seule vérification complète par `verificateur` (build, 360 et 1440 px, console). Étapes 6, 8 et 10 : ajouter les tests des règles métier critiques (places, stock, paiement unique, accès /admin).
5. **Ne jamais inventer** une information [À COMPLÉTER] ou [À CONFIRMER] : emplacement vide discret ou saut, et l'ajouter à la liste « à me demander » de `docs/avancement.md`.
6. **Modèles** : Sonnet par défaut. Opus seulement pour la sécurité, la base de données et le paiement (étapes 6, 8, 10) via l'agent `backend-paiement`. Haiku pour les médias et vérifications.
7. **Rapports courts**, point de reprise d'une ligne par lot dans `docs/avancement.md`.

Toujours : code propre, composants réutilisables, explications simples (le client n'est pas forcément développeur), rendu mobile vérifié. Commandes : `npm run dev`, `npm run build`, `npm run lint`, `npm test`.

---

## 10. Feuille de route

| # | Étape | Résultat attendu |
|---|---|---|
| 1 | Fondations | Projet Next.js initialisé, charte (couleurs, polices), mise en page, navigation, médias rangés et optimisés |
| 2 | Accueil immersif | Scène 3D, objets flottants, vidéo, transitions, choix des deux univers, version allégée mobile |
| 3 | Pages vitrine | Pages PUB, ROLLER, services, cours, zones, à propos, contact ; **pages par commune** `/zones/[commune]` au texte unique ; **JSON-LD LocalBusiness** (cf. §8 bis) |
| 4 | Base de données & comptes | Schéma, migrations, données de départ, inscription/connexion |
| 5 | Prestations pub | Configurateur d'options, calcul du prix, demande de devis |
| 6 | Cours de roller | Calendrier, créneaux, places restantes, réservation |
| 7 | Boutique | Catalogue, fiches produits, variantes, stock, panier, livraison/retrait |
| 8 | Paiement en ligne | Mobile Money + carte, webhook sécurisé, confirmations |
| 9 | Espace client | Commandes, devis, réservations, paiements, notifications, profil, historique |
| 10 | Administration | Gestion prestations, tarifs, devis, commandes, calendriers, coachs, séances, produits, stocks, paiements, clients, actualités |
| 11 | Finitions | Tests, performance, accessibilité, référencement (SEO local Abidjan), mentions légales, CGV |
| 12 | Mise en ligne | Déploiement, nom de domaine, passage du paiement en mode réel |

**Étape en cours : 8 — Paiement en ligne (en attente des informations de l'agrégateur).**
(Mettre à jour cette ligne à chaque étape validée.)

---

## 11. Modèles, agents et économie de quota

- **Opus** : plans, architecture, paiement, relecture des étapes sensibles (agents `architecte`, `backend-paiement`).
- **Sonnet** : réalisation courante (agents `developpeur-front`, `designer-immersif`).
- **Haiku** : médias, vérifications, recherches (agents `media-optimiseur`, `verificateur`).
- Toujours déléguer les tâches répétitives aux agents Haiku.
- Lire seulement les fichiers nécessaires ; ne pas relire un fichier entier pour une petite modification.
- Proposer `/compact` au-dessus de 60 % de contexte, et `/clear` après chaque étape validée.
- Skills du projet : `charte-srpm`, `ranger-images`, `page-immersive`, `fin-etape` (dans `.claude/skills/`).

---

## 12. Choix du modèle à chaque demande

### Tableau de décision
| Modèle | Quand l'utiliser |
|---|---|
| **Opus** | Planification d'une étape, scénario, architecture, base de données, paiement et sécurité, bug bloquant après 2 essais ratés, relecture finale d'une étape sensible. |
| **Sonnet** (défaut) | Réalisation des scènes, pages, composants, styles, textes, corrections courantes. |
| **Haiku** (via les agents) | Médias, vérifications lint/build, recherches dans le code, rangement de fichiers, synchronisation des contenus. |

### Comportement obligatoire
1. Au début de la réponse à chaque nouvelle demande, écrire une ligne :
   « Tâche : <type> — Modèle conseillé : <Opus/Sonnet/Haiku> — Modèle actuel : <modèle> »
2. Si le modèle actuel est plus puissant que nécessaire et que la tâche est longue, s'arrêter et demander : « Tape /model sonnet puis répète ta demande. » Si la tâche est très courte (moins de 2 minutes), la faire sans s'arrêter.
3. Si la tâche nécessite Opus et que l'utilisateur est sur Sonnet, le dire avant de commencer, sans s'arrêter pour une tâche simple.
4. Pour chaque agent lancé, choisir le modèle selon le tableau (paramètre `model`) et l'indiquer entre parenthèses.
5. Si le quota 5 h dépasse 70 %, proposer spontanément de passer sur Sonnet ou Haiku, ou de faire une pause.

### Configuration
`.claude/settings.json` du projet : `"model": "sonnet"` comme modèle par défaut.
