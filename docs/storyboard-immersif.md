# Storyboard de l'accueil immersif — SPORT ROLLER PUB MARKETING

> Étape 2 de la feuille de route. Ce document décrit scène par scène l'accueil « Le scroll, c'est la vitesse » (CLAUDE.md §3 et §3 bis).
> Il sert de référence aux agents `designer-immersif`, `developpeur-front` et `media-optimiseur`.
> **Rien n'est installé ni codé tant que le client n'a pas validé ce document, les dépendances (§5) et les questions ouvertes (§9).**

---

## 1. Intention et fil rouge

Le visiteur ne lit pas une page : **il fait une course**. Le départ est donné (scène 1). Le visiteur traverse Abidjan de nuit en roller (2), sème des flyers qui deviennent nos prestations (3), fait la tournée des communes (4) puis regarde le score (5). Il change ensuite de piste vers l'entraînement (6), s'arrête devant la vitrine (7) et franchit la ligne d'arrivée (8).

- **Noir** = asphalte de nuit. **Vert néon** = lumière, trajectoire, énergie.
- Scènes 2 à 5 = univers **SPORT ROLLER PUB** (photos de rollers dans la circulation). Scènes 6 et 7 = univers **ROLLER TRAINING & SHOP** (photos d'enfants, boutique). La scène 8 rassemble les deux.
- **Le choix entre les deux univers est proposé dès le premier écran**, reste accessible pendant tout le parcours (barre de piste) et revient à l'arrivée. Ce point est détaillé au §2.7.

---

## 2. Principes techniques communs

### 2.1 Amélioration progressive (règle n° 1)
- **Tout le texte est rendu côté serveur** : H1, titres H2, listes de services, de communes et de formules, chiffres, boutons. Sans JavaScript, la page est complète, lisible et navigable.
- **Aucun état caché en CSS côté serveur** : pas d'`opacity: 0` dans le HTML initial. Les états de départ des animations sont posés par `gsap.set` au montage, et seulement pour des éléments **hors écran**. Rien n'est donc caché au-dessus de la ligne de flottaison, et si le JS ne se charge pas, rien ne reste invisible.
- Le HTML serveur affiche la **version statique** (SVG, poster, grille). Le JS la remplace par la version animée **dans des emplacements de taille réservée** (`aspect-ratio`, hauteurs fixes), donc CLS = 0.

### 2.2 Architecture des scènes (peu de JS initial)
- Chaque scène = un **composant serveur** (le balisage) enveloppé dans un petit **« animateur » client** qui reçoit le balisage en `children`. Les enfants restent des composants serveur : ils ne sont ni ajoutés au bundle client ni hydratés. L'animateur cible les éléments par `data-anim="…"` avec `useGSAP({ scope })`.
- La logique d'animation lourde de chaque scène (timelines, plugins) est chargée par **`import()` dynamique** quand la scène approche (IntersectionObserver, `rootMargin: "100% 0px"`, soit un écran d'avance).
- **Épinglage = `position: sticky` CSS** dans un conteneur haut, et non `pin: true`. La hauteur du conteneur est fixée côté serveur (ex. `h-[250svh]`). Charger l'animation plus tard ne décale donc rien (pas d'ajout de *pin-spacer*). ScrollTrigger se contente de lire la progression (`trigger: conteneur, start: "top top", end: "bottom bottom", scrub`).
  - Condition : aucun ancêtre en `overflow: hidden/auto`. Utiliser `overflow-x: clip` pour couper les couches horizontales.
  - En `prefers-reduced-motion`, une media query CSS remet la hauteur à `auto` et l'élément sticky en `static`. Aucun saut, car c'est décidé avant le premier affichage.
- Plugins GSAP enregistrés une seule fois dans `src/lib/gsap.ts` (`useGSAP`, `ScrollTrigger`, `SplitText`). `MotionPathPlugin` et `DrawSVGPlugin` sont importés dynamiquement avec la scène 4.
- Tous les animateurs utilisent `gsap.matchMedia()` :
  ```ts
  mm.add({
    isMobile: "(max-width: 767px)",
    isDesktop: "(min-width: 768px)",
    reduce: "(prefers-reduced-motion: reduce)",
    finePointer: "(hover: hover) and (pointer: fine)",
  }, (ctx) => { /* … */ });
  ```
  Le nettoyage (`revert`) est automatique au démontage, ce qui est indispensable avec la navigation Next.
- Après chargement des polices (`document.fonts.ready`) et après chaque import dynamique : `ScrollTrigger.sort(); ScrollTrigger.refresh();` (les déclencheurs étant créés dans le désordre). `ScrollTrigger.config({ ignoreMobileResize: true })` contre les sauts de la barre d'adresse sur iOS.

### 2.3 Détection du niveau d'immersion
Fichier `src/lib/device-tier.ts`, exécuté côté client une seule fois, résultat partagé par `ImmersionProvider` :

| Niveau | Conditions | Effet |
|---|---|---|
| `static` | `prefers-reduced-motion: reduce` | Aucun mouvement automatique ni au défilement, pas de WebGL, pas de physique, vidéo remplacée par le poster, pas d'intro |
| `lite` | `connection.saveData`, ou `effectiveType` ∈ `slow-2g`/`2g`/`3g`, ou `deviceMemory < 4`, ou `hardwareConcurrency < 4`, ou WebGL indisponible (test avec `failIfMajorPerformanceCaveat: true`) | Animations GSAP conservées, **pas de WebGL** (SVG à la place), **pas de Matter.js** (pluie GSAP simple), poster au lieu de la vidéo si connexion lente ou économie de données, parallaxe réduite |
| `full` | Tous les autres cas | Expérience complète. Sur mobile : DPR plafonné à 1,5, antialiasing désactivé, couches réduites |

- `deviceMemory` et `connection` n'existent pas sur Safari/iOS : valeur inconnue = pas de pénalité. Le vrai filet de sécurité est **à l'exécution** : `PerformanceMonitor` (drei) baisse le DPR, puis bascule en `lite` si le nombre d'images par seconde s'effondre. La bascule est mémorisée en `sessionStorage`.
- **Paramètre de test** `?immersion=full|lite|static` pour forcer un niveau (sans danger en production).

### 2.4 3D : un seul contexte WebGL à la fois
- Choix retenu : **canvas montés et démontés à la demande** (`ThreeSlot`), et non un Canvas fixe partagé (`drei/View`). Les scènes 1 et 7 sont éloignées et ne sont jamais visibles ensemble. On libère ainsi la mémoire GPU entre les deux et on évite un calque plein écran composité en permanence sur mobile. Le module `three` déjà chargé reste en cache : le second montage ne coûte que la création du contexte (≈ 100–200 ms, masquée par un préchargement un écran à l'avance).
- Un verrou global garantit au plus un `<Canvas>` monté.
- `frameloop="demand"` quand rien ne bouge, `invalidate()` pilotée par le défilement. Pause automatique hors écran et quand l'onglet est caché.
- Canvas `aria-hidden="true"`, non focalisable, dans un conteneur à `aspect-ratio` fixe.
- **Pas de post-traitement** (bloom) : la lueur est simulée par un plan additif à dégradé radial (`GlowSprite`) et des matériaux émissifs.

### 2.5 Performance
- N'animer que `transform` et `opacity`. **Seule exception** : `stroke-dashoffset` (DrawSVG) sur un unique tracé SVG de la scène 4. Les lueurs de texte et les changements de couleur de fond passent par l'**opacité d'un calque dupliqué**, jamais par `text-shadow` ou `background-color` animés.
- `will-change: transform` posé uniquement pendant l'animation.
- Une seule boucle : `gsap.ticker` (déjà partagée avec Lenis). La physique (Matter) et l'audio s'y branchent aussi.
- En-tête : `backdrop-blur` coûteux au-dessus de couches en mouvement. Sur l'accueil mobile, fond opaque `bg-bg/95` sans flou (à valider avec `developpeur-front`).

### 2.6 Accessibilité
- Un seul `<h1>` (scène 1), un `<h2>` par scène, chaque `<section>` avec `aria-labelledby`.
- Tout élément décoratif (calques, flyers animés, canvas, compte à rebours, bandes de chiffres) est en `aria-hidden="true"`. L'information existe toujours en HTML réel à côté.
- **WCAG 2.2.2** : tout mouvement automatique de plus de 5 s doit pouvoir être arrêté. La vidéo de fond a un bouton pause de 44 px. La roue 3D ralentit puis s'arrête 5 s après l'intro (elle ne tourne ensuite qu'au défilement).
- Le néon `#39FF14` n'est utilisé que pour les titres et les grands chiffres sur fond sombre. Les petits textes sont en `--color-text` ou `--color-muted`.
- Cibles tactiles de 44 px minimum, focus visible (déjà dans `globals.css`), liens d'ancre via `lenis.scrollTo` (instance exposée par `src/lib/lenis.ts`).
- Lenis est déjà désactivé en `prefers-reduced-motion` (`SmoothScroll.tsx`), à conserver.

### 2.7 Choix des deux univers (exigence CLAUDE.md §3)
La trame du client ne présente l'univers ROLLER qu'à la scène 6, ce qui est trop tard pour un parent qui cherche un cours. Solution en trois points, sans casser le récit :
1. **Scène 1** : sous le H1, **double bouton** visible sans défiler à 360 px : « Visibilité pour ma marque → » (`/pub`) et « Cours & boutique roller → » (`/roller`), plus un lien discret « ou suivez la course ↓ ».
2. **Barre de piste persistante** (`UniverseBar`), qui apparaît après la scène 1 et disparaît à la scène 8 :
   - mobile : barre fixe en bas (56 px + `safe-area-inset-bottom`) avec deux moitiés PUB | ROLLER ; la moitié de l'univers en cours s'allume (scènes 2–5 = PUB, 6–7 = ROLLER) ;
   - ordinateur : rail vertical à droite avec 8 repères de scènes et les deux étiquettes d'univers ;
   - une fine ligne de progression avec une mini-roue (`scaleX` / `translateX`).
3. **Scène 8** : les deux appels à l'action côte à côte.

### 2.8 Mise en page (modification de structure à valider)
`src/app/(site)/layout.tsx` enveloppe aujourd'hui tout le contenu dans `max-w-7xl px-4 pt-8`, ce qui empêche les scènes pleine largeur. Proposition :
- retirer ce conteneur du layout ;
- créer `src/components/layout/Container.tsx`, utilisé par les autres pages ;
- garder `id="contenu"` sur le `<main>` de chaque page pour le lien d'évitement.

---

## 3. Les scènes

Conventions : les chemins d'images sont relatifs à `public/`. Le mobile utilise `-640`, l'ordinateur `-1080`, en AVIF avec repli WebP. La hauteur « svh » des conteneurs sticky est réservée côté serveur.

### Scène 1 — LA LIGNE DE DÉPART (`#depart`)

| | |
|---|---|
| **Ce que voit le visiteur** | Fond noir. En haut, le cartouche du logo de l'en-tête « s'allume » : son contour néon se dessine, puis une lueur scintille. À côté du titre, trois **feux de départ** néon s'allument : 3, 2, 1, GO. Une **roue de roller verte** se met à tourner, puis s'élance vers la droite en laissant une traînée lumineuse. Le H1 « Visibilité terrain & roller dans tous les quartiers d'Abidjan et partout en Côte d'Ivoire » s'allume **lettre par lettre**, comme une enseigne. Juste dessous, le **bandeau des communes** défile en continu (noms en néon séparés par une roue de roller). Puis : sous-titre, double bouton des univers, « suivez la course ↓ ». |
| **Intro (minuterie, pas de défilement)** | Durée totale ≤ 2,2 s. t = 0 : DrawSVG du contour du cartouche (0,6 s, léger scintillement). t = 0,3 : feux 3-2-1 (0,4 s chacun). t = 1,5 : GO, élan de la roue, allumage des lettres (`stagger: 0.03`). **Jouée une seule fois par session** (`sessionStorage`). **Sautée** si `prefers-reduced-motion`, si la page est déjà défilée ou ouverte sur une ancre, ou dès la première interaction (`pointerdown`, `keydown`, `wheel`, `touchstart`) : `tl.progress(1)`. Bouton visible « Passer l'intro ». |
| **Déclencheur ScrollTrigger** | `trigger: #depart`, `start: "top top"`, `end: "bottom top"`, **pas d'épinglage**, `scrub: 0.5`. La roue sort à droite (`x`, `rotation`), le bloc texte remonte légèrement (`yPercent: -15`) et s'estompe à 0,6. |
| **GSAP / plugins** | `SplitText` (`type: "chars"`, `autoSplit: true`, `aria: "hidden"`) appliqué **sur un calque lumineux dupliqué en `aria-hidden`** posé exactement sur le H1. Le H1 réel est visible **dès le premier affichage**, en blanc « éteint ». Seule l'opacité du calque néon s'anime, donc **le LCP n'est pas retardé**. `DrawSVGPlugin` pour le contour du logo (seul usage de DrawSVG hors scène 4, chargé avec l'intro). |
| **Images / 3D** | Aucune photo, **aucune vidéo** : une image plein écran deviendrait le candidat LCP et le retarderait. Logo : `media/optimise/logo-header.*` (déjà présent). Roue : `HeroScene` (géométrie procédurale, §6), montée par `ThreeSlot` après `requestIdleCallback` (délai max 2 s) en niveau `full`. Avant cela, et en `lite`/`static`, une **roue SVG inline** de même silhouette (≈ 2 Ko) occupe la place réservée. Fondu enchaîné SVG vers canvas à la première image rendue. |
| **Mobile (360 px)** | Ordre : surtitre « Abidjan · Côte d'Ivoire », H1 sur 3 lignes, sous-titre de 2 lignes, deux boutons empilés pleine largeur (≥ 48 px). Ils doivent tenir **au-dessus de la ligne de flottaison** sur un écran 360×640. Feux et roue sous les boutons, carré de 70 vw (partiellement sous la ligne). |
| **Bandeau des communes** | Liste SSR `<ul>` de 13 liens vers `/zones/[commune]`, dans l'ordre de CLAUDE.md §8 bis (source unique `src/content/communes.ts`). Défilement infini : la liste est dupliquée une fois (copie en `aria-hidden`, `tabindex=-1`), `xPercent` de 0 à −50 en boucle (`repeat: -1`, `ease: "none"`). La vitesse suit le scroll : `ScrollTrigger.getVelocity()` → `timeScale` (1 à 4, signe = sens du défilement) via `quickTo`, retour à 1 à l'arrêt. Pause au survol et au focus clavier. Séparateur : petite roue SVG en `aria-hidden`. Mobile : même bandeau, texte 18 px. Reduced motion : liste fixe qui passe à la ligne, sans défilement. |
| **Reduced motion** | Pas d'intro, pas de feux. H1 directement allumé (calque néon à opacité 1). Roue SVG fixe avec lueur. Aucun effet au défilement. |
| **HTML accessible** | `<section aria-labelledby="titre-accueil">` contenant `<p>` (surtitre), `<h1 id="titre-accueil">`, `<nav aria-label="Communes desservies">` (bandeau), `<p>` (sous-titre citant les deux activités), `<nav aria-label="Choisir un univers">` avec 2 liens, lien d'ancre `#glisse`. Feux, roue et calque néon en `aria-hidden`. |

### Scène 2 — LA GLISSE (`#glisse`)

| | |
|---|---|
| **Ce que voit le visiteur** | Une rue d'Abidjan de nuit. Le défilement vertical fait **avancer un rolleur de profil**, de gauche à droite, à travers 4 couches en parallaxe : vidéo de rue assombrie au fond, silhouette des tours du Plateau, lampadaires néon et **panneaux publicitaires lumineux** (qui affichent nos vraies photos), puis la chaussée avec les marquages au sol. Trois messages courts s'impriment sur les panneaux au passage. Plus on défile vite, plus les **lignes de vitesse** apparaissent et plus le rolleur se penche. Quand on remonte, il se redresse comme au freinage. |
| **Déclencheur** | Conteneur `h-[250svh]` sur ordinateur, `h-[180svh]` sur mobile ; scène intérieure `sticky top-0 h-svh`. `trigger: conteneur`, `start: "top top"`, `end: "bottom bottom"`, **épinglage par sticky**, `scrub: 1`. |
| **GSAP** | Timeline scrubée, `xPercent` par couche : vidéo −5, skyline −15, mobilier −45, chaussée −100 (motif répété en modulo). Roues du rolleur : `rotation` proportionnelle à la progression. Messages : `opacity` et `y` à 3 seuils. **Vitesse** : `onUpdate: self => self.getVelocity()`, valeur bornée, puis `gsap.quickTo` (0,3 s) sur `skewX` des lignes de vitesse (±12°), `scaleX`/`opacity` des lignes, et `rotation` du rolleur (±8°). Retour à 0 automatique à l'arrêt. |
| **Images / vidéo** | Vidéo « rue » : proposition **`video-3816`** (patineur qui tend un flyer à un conducteur ; alternatives `video-4277`, `video-4401`), boucle de 6–8 s, ≤ 1,5 Mo (§8), poster AVIF. Étalonnage sombre **intégré à l'encodage** (pas de filtre CSS sur la vidéo). Panneaux (3 sur mobile, 5 sur ordinateur), proposition à valider visuellement : `images/services/distribution-flyers-automobilistes-01`, `equipe-agents-rollers-01`, `agent-flyer-portrait-01`, plus sur ordinateur `visuel-distribution-flyers-01` et `distribution-flyers-automobilistes-02`. Les photos de jour sont présentées comme des panneaux rétroéclairés (cadre néon et léger voile sombre). Décor SVG à produire : skyline, lampadaires, rolleur de profil (roues en groupes séparés), stockés dans `public/images/decor/`. Seul le rolleur est en SVG inline, pour animer ses roues. |
| **Mobile** | 3 couches (sans skyline), 4 lignes de vitesse au lieu de 10, rolleur à 45 vw, conteneur plus court. |
| **Lite** | Poster au lieu de la vidéo si économie de données ou connexion lente. Le reste est conservé (peu coûteux). |
| **Reduced motion** | Pas d'épinglage. Composition fixe : poster, rolleur, 3 panneaux ; les trois messages en liste. |
| **HTML accessible** | `<h2>` « Votre message traverse la ville » + `<p>` + `<ul>` des 3 messages (ex. « Vos flyers remis en main propre », « Au cœur de la circulation », « Dans toutes les communes d'Abidjan »). Bouton **pause vidéo** (`aria-pressed`). Calques en `aria-hidden`. |

### Scène 3 — LA PLUIE DE FLYERS (`#services`)

| | |
|---|---|
| **Ce que voit le visiteur** | Des **flyers verts** jaillissent du haut de l'écran, retombent avec la gravité, se percutent, rebondissent et s'empilent au sol. En continuant à défiler, chaque flyer s'envole vers sa place et **devient une carte** de la grille des prestations PUB. |
| **Prestations** | Les **8** prestations de `src/content/services.ts` (la trame en cite 6, à confirmer, §9). 8 flyers pour 8 cartes. |
| **Déclencheur** | Conteneur `h-[200svh]`, scène intérieure en sticky. **Phase A** (minuterie, non scrubée) : au `onEnter` (`start: "top top"`), lancement de la physique pendant 1,5 s maximum, ou jusqu'à ce que tous les corps soient immobiles. **Phase B** (`scrub: 0.6`, progression 0,35 → 0,9) : capture des positions des flyers, puis tween vers le rectangle de chaque carte (`x`, `y`, `rotation: 0`, `scale`). À 0,9 : fondu flyers → vraies cartes. En remontant, la phase B s'inverse jusqu'à la pile, sans relancer la physique. Si la progression dépasse 0,35 avant la fin de la physique, on fige immédiatement. |
| **Physique** | `matter-js` importé quand `#services` est à un écran (IntersectionObserver). Gravité 1, `restitution: 0.5`, `frictionAir: 0.02`, rotation initiale aléatoire. Le monde est borné par la scène (sol et murs statiques). Aucun moteur de rendu Matter : `Engine.update` est appelé dans `gsap.ticker`, puis les positions sont recopiées en `transform` sur des `div`. Moteur détruit après la phase A. Si Matter n'est pas encore chargé à l'arrivée, on bascule sur la pluie GSAP. |
| **Corps / objets** | Mobile : 8 flyers. Ordinateur : 8 + 10 flyers décoratifs qui s'effacent en phase B. Au total ≤ 18 corps et 4 parois. |
| **Images** | Mobile : **cartes sans photo** (titre, pictogramme, « Voir ») pour tenir en 2 × 4 sur un seul écran. Ordinateur : vignette 16:9 `-640` par carte. Proposition : distribution-flyers → `distribution-flyers-automobilistes-03` ; street-marketing → `visuel-distribution-flyers-01` ; activation-marque → `equipe-agents-rollers-02` ; animation-commerciale → `equipe-agents-rollers-03` ; sensibilisation → `campagne-sensibilisation-flyer-01` ; collecte-donnees → `distribution-porte-a-porte-01` ; **parade-camions et hotesses : aucune photo disponible**, pictogramme en attendant (§9). |
| **Mobile** | Grille 2 colonnes × 4 cartes compactes (~160 × 110 px). Si la hauteur d'écran est inférieure à 600 px : pas de sticky, pluie GSAP simple. |
| **Lite** | Pluie GSAP sans collision : `y` depuis −120 vh, `rotation` aléatoire, `ease: "bounce.out"`, durée 1,1 s, `stagger: 0.06`. Puis même phase B. |
| **Reduced motion** | Grille affichée directement, aucun flyer. |
| **HTML accessible** | `<h2>` « Nos prestations terrain » + grille SSR (`ServicesGrid`) de liens `<a href="/pub/services/[slug]">` avec titre et phrase courte. Les flyers sont des clones `aria-hidden`. Les cartes ne sont rendues invisibles par JS que juste avant la pluie, et seulement si elles sont hors écran (§2.1). |

### Scène 4 — LA TOURNÉE DANS ABIDJAN (`#tournee`)

| | |
|---|---|
| **Ce que voit le visiteur** | Un **plan schématique d'Abidjan** façon plan de métro : la lagune Ébrié en surface sombre, les communes en « stations ». Au défilement, un **tracé néon se dessine** et un petit flyer (ou une roue) le parcourt. Chaque station s'allume au passage. Un bandeau affiche « Prochain arrêt : Cocody ». À la fin : « Demander un devis ». |
| **Itinéraire (un seul tracé continu, les 13 communes de CLAUDE.md §8 bis)** | Ordre géographique du tracé : Songon → Yopougon → Attécoubé → Adjamé → Abobo → Anyama → Cocody → Bingerville → Plateau → Treichville → Marcory → Koumassi → Port-Bouët. Riviera, Angré, Deux-Plateaux et Saint-Jean sont cités sous l'arrêt Cocody. **Chaque arrêt est un lien texte** vers `/zones/[commune]` (élément `<a>` HTML superposé à la carte, pas du texte SVG). |
| **Déclencheur** | Conteneur `h-[300svh]` sur ordinateur, `h-[250svh]` sur mobile, sticky. `start: "top top"`, `end: "bottom bottom"`, `scrub: 1`. |
| **GSAP / plugins** | `DrawSVGPlugin` : `drawSVG: "0% 0%"` → `"0% 100%"` sur `#route`. `MotionPathPlugin` : `motionPath: { path: "#route", align: "#route", alignOrigin: [0.5, 0.5], autoRotate: true }`, même durée. Stations : à l'initialisation, on échantillonne le tracé (`getPointAtLength`, environ 200 points) pour calculer la fraction de passage de chaque station, puis on anime l'`opacity` d'un cercle néon dupliqué à cette position de la timeline. Les deux plugins sont importés dynamiquement avec la scène. |
| **Images** | SVG inline `CarteAbidjan` (≤ 12 Ko), format presque carré (1:1,1) lisible de 360 px à l'ordinateur. **À produire**, de préférence schématique dessiné à la main, ce qui évite l'attribution OpenStreetMap et reste plus lisible qu'un fond de carte réel. Données dans `src/content/carte-abidjan.ts` (coordonnées des stations et `d` du tracé). |
| **Mobile** | Même SVG, étiquettes Inter 12 px en `--color-text`. Bandeau « Prochain arrêt » sous la carte. Conteneur plus court. |
| **Reduced motion** | Pas de sticky. Tracé entièrement dessiné, toutes les stations allumées, marqueur à l'arrivée. |
| **HTML accessible** | `<h2>` « Toute la ville, quartier par quartier » + `<p>` + `<ul>` des 13 communes dans l'ordre de CLAUDE.md §8 bis, chaque commune étant un lien `/zones/[commune]`. Sur ordinateur, ces liens sont positionnés sur la carte ; sur mobile, en pastilles sous la carte. Le SVG (lagune, tracé) est en `aria-hidden`. Boutons « Demander un devis » (`/pub/devis`) et « Voir les zones » (`/pub/zones`). |

### Scène 5 — LE TABLEAU DE SCORE (`#score`)

| | |
|---|---|
| **Ce que voit le visiteur** | Un **panneau de stade** à fond noir, aspect LED (trame de points en CSS) : 4 compteurs dont les chiffres **défilent comme des rouleaux** avant de se caler. Exemples : flyers distribués, communes couvertes, élèves formés, campagnes réalisées. Sur ordinateur, un petit « écran géant » à côté diffuse une boucle vidéo. |
| **Déclencheur** | `trigger: #score`, `start: "top 70%"`, `once: true`, **pas d'épinglage, pas de scrub** (animation à la minuterie, 1,6 s). |
| **GSAP** | Chaque chiffre est une colonne 0–9 animée en `yPercent: -chiffre × 10` (transform uniquement, pas de réécriture du texte, donc pas de recalcul de mise en page). `stagger` de droite à gauche, `ease: "power2.out"`. Allumage du panneau en `opacity` avec scintillement. |
| **Valeurs** | Dans `src/content/chiffres.ts` sous la forme `{ label, value, suffix, aConfirmer: boolean }`. Valeurs fournies dans `docs/contenue/infos-entreprise.md` §2 (6+ ans, 1 000 000+ flyers, 400+ élèves, 200+ agents, 50+ coachs) ; « campagnes réalisées » reste à compléter. **Les autres valeurs sont provisoires** : badge visible « valeur à confirmer » tant que `aConfirmer` vaut `true`, et point bloquant de la mise en ligne (étape 12). |
| **Vidéo** | Ordinateur uniquement : proposition **`video-3392`** (camionnette publicitaire « KORI », bonne illustration des parades), boucle ≤ 1,5 Mo, avec bouton pause. Rien sur mobile. |
| **Mobile** | Grille 2 × 2, chiffres en Bebas avec `tabular-nums`, pas de vidéo. |
| **Reduced motion** | Valeurs finales fixes. |
| **HTML accessible** | `<h2>` « Le tableau de score » + `<dl>` : `<dt>` libellé, `<dd>` avec la valeur finale en texte (ex. « 500 000+ », séparateur de milliers comme `src/lib/format.ts`) en `sr-only`, et les colonnes animées en `aria-hidden`. **Les colonnes sont rendues côté serveur sur la valeur finale** : sans JS, le score est juste. |

### Scène 6 — LE CHANGEMENT DE PISTE (`#piste`)

| | |
|---|---|
| **Ce que voit le visiteur** | Un vrai **changement de voie** : l'asphalte et ses pointillés blancs glissent vers la gauche, tandis que le **terrain d'entraînement** arrive par la droite (sol vert-noir, lignes néon, plots de slalom). Le gros titre « CHANGEMENT DE PISTE » passe au centre. La barre de piste bascule de PUB à ROLLER. Ensuite, en défilement normal : photos d'enfants, 4 formules de cours, « Réserver un cours ». |
| **Déclencheur (partie A, transition)** | Conteneur `h-[200svh]` sur ordinateur, `h-[170svh]` sur mobile, sticky. `scrub: 0.8`. Couche rue `xPercent: 0 → -100`, couche terrain `100 → 0`, titre en `scale`/`opacity`, calque de teinte en `opacity` (pas d'animation de `background-color`). À la progression 0,5 : événement vers `UniverseBar`. |
| **Partie B (contenu)** | Pas d'épinglage. Apparition `opacity` + `y: 20` via `ScrollTrigger.batch` (`start: "top 85%"`, `once: true`). |
| **Images** | `images/cours/enfant-roller-01..05` en **`-640`** dans des cartes **moyennes** (≤ 280 px de large). La charte interdit les visages d'enfants en grand sur l'accueil sans accord explicite (§9). Mobile : 3 photos dans un carrousel CSS natif (`scroll-snap`, sans JS). Ordinateur : 5 photos. Plots et lignes en SVG à produire. Vidéo d'entraînement possible sur ordinateur **si** l'une des vidéos montre des cours (planche contact, §8). |
| **Mobile** | Transition plus courte, carrousel natif, formules en liste verticale. |
| **Reduced motion** | Pas de sticky. Bande décorative fixe « Changement de piste », puis contenu. |
| **HTML accessible** | `<h2>` « Roller Training : apprendre à glisser » + `<p>` + `CoursesList` (4 formules de `src/content/cours.ts`, en mentionnant que l'adresse et la zone sont requises pour le cours à domicile) + texte alternatif descriptif pour chaque photo. Boutons « Réserver un cours » (`/roller/reservation`) et « Voir les cours » (`/roller/cours`). |

### Scène 7 — LA VITRINE (`#vitrine`)

| | |
|---|---|
| **Ce que voit le visiteur** | Un **roller 3D** noir aux roues vertes lumineuses, posé sur un halo, qui **tourne sur lui-même au défilement**. Ses roues tournent selon la vitesse de défilement. À côté : 4 emplacements de la boutique (Rollers, Protections, Casques, Roues & pièces) et « Voir la boutique ». |
| **Déclencheur** | Ordinateur : conteneur `h-[200svh]`, sticky, `scrub: 1`, `rotation.y` de 0 à 2π. Mobile : pas de sticky, `trigger: #vitrine`, `start: "top bottom"`, `end: "bottom top"`, `scrub: 1`, rotation de 0 à 1,5π. |
| **3D** | `ShowcaseScene` + `RollerModel` procédural (§6), monté par `ThreeSlot` quand la scène est à un demi-écran et démonté quand elle est à plus d'un écran. Le canvas de la scène 1 est démonté depuis longtemps. La rotation est appliquée par la timeline GSAP sur l'objet three (via ref), avec `invalidate()`. |
| **Images** | **Aucune photo produit pour l'instant** (`public/images/boutique/` est vide). Tuiles en `aspect-ratio: 1` avec pictogramme néon SVG et mention « Bientôt en ligne ». Elles seront remplacées sans changer la mise en page par `images/boutique/<categorie>-01-{640,1080}.{avif,webp}`. Repli 3D : illustration SVG « roller » en tracé néon (à produire). |
| **Mobile** | Roller dans un carré de 80 vw, tuiles 2 × 2 en dessous. |
| **Lite** | SVG du roller avec flottement léger (`y`) et parallaxe. Pas de canvas. |
| **Reduced motion** | SVG fixe. |
| **HTML accessible** | `<h2>` « La boutique : équipez-vous » + `<ul>` de 4 liens catégories (vers `/boutique` tant que les filtres n'existent pas) + bouton « Voir la boutique ». Canvas en `aria-hidden`. |

### Scène 8 — L'ARRIVÉE (`#arrivee`)

| | |
|---|---|
| **Ce que voit le visiteur** | Une **ligne d'arrivée en damier néon** arrive vers le visiteur. Le rolleur de la scène 2 la franchit. Flash bref et petite gerbe de 8 flyers. Grand titre « PRENEZ LE DÉPART », deux boutons côte à côte, la boutique en lien secondaire. La barre de piste disparaît. |
| **Déclencheur** | `trigger: #arrivee`, `start: "top 80%"`, `end: "top 30%"`, **pas d'épinglage**, `scrub: 0.6` (damier en `xPercent`, rolleur en `x`). Franchissement (progression 0,8) : flash `opacity` à 0,15 et gerbe de flyers GSAP sans physique, `once`. |
| **Images** | Damier : un seul élément (motif SVG ou `conic-gradient` répété). Rolleur : même SVG que la scène 2. |
| **Mobile** | Boutons empilés pleine largeur, gerbe réduite à 5 flyers. |
| **Reduced motion** | Damier fixe, pas de flash ni de gerbe. |
| **HTML accessible** | `CallToAction` : `<h2>` « Prenez le départ » + `<p>` + « Demander un devis » (`/pub/devis`), « Réserver un cours » (`/roller/reservation`), « Voir la boutique » (`/boutique`). Décor en `aria-hidden`. |

> `Testimonials` n'apparaît pas sur l'accueil tant qu'il n'y a pas de vrais témoignages.

---

## 4. Détails transversaux

### 4.1 Transitions de page « whoosh »
- `src/app/(site)/template.tsx` (remonté à chaque navigation) contient `PageWhoosh` : une **bande néon** balaie l'écran (`xPercent: 0 → 100`, 300 ms) à l'arrivée de la nouvelle page.
- Au clic sur un lien interne (écoute déléguée sur `document`, sans touche modificatrice ni `target`), la bande **entre** (250 ms) **en parallèle** de la navigation normale de `<Link>`. Aucun blocage, aucune interception du routeur. Si la page tarde, la bande reste affichée avec une mini-roue de chargement.
- Avant de coder : vérifier si la prise en charge des View Transitions de Next 16 (`experimental.viewTransition` / `<ViewTransition>` de React) est stable. Si oui, la préférer.
- Reduced motion : pas de bande.

### 4.2 Boutons magnétiques
- `MagneticButton` (client) enveloppe `Button` sans le transformer en composant client.
- Actif seulement si `(hover: hover) and (pointer: fine)` et sans reduced motion.
- `gsap.quickTo` sur `x`/`y`, force 0,25, décalage max 12 px, retour `elastic.out(1, 0.4)` en 0,6 s.
- Réservé aux CTA principaux (≈ 8 boutons sur l'accueil).

### 4.3 Curseur roue (ordinateur uniquement)
- `WheelCursor` est chargé par import dynamique, après inactivité, **seulement** si `(pointer: fine)` et sans reduced motion.
- Roue SVG de 28 px, `position: fixed`, `pointer-events: none`, suivie par `quickTo` (0,15 s). Sa `rotation` est proportionnelle au déplacement horizontal : la roue roule. Elle grossit (×1,6) au survol des liens et boutons, et se masque au-dessus des champs de saisie et hors de la fenêtre.
- **Recommandation : roue « suiveuse » qui laisse le curseur système visible**, meilleure pour l'accessibilité. Un remplacement complet (`cursor: none`) reste possible si le client le préfère (§9).

### 4.4 Sons (désactivés par défaut)
- Bouton `SoundToggle` dans l'en-tête : icône haut-parleur, `aria-pressed`, libellé « Activer les sons ». Préférence mémorisée en `localStorage`.
- **Sons synthétisés avec la Web Audio API native**, donc **zéro fichier téléchargé** :
  - bips du compte à rebours : `OscillatorNode` ;
  - whoosh : bruit filtré ;
  - roulement continu dans la scène 2 : bruit filtré dont le volume suit la vitesse de défilement ;
  - carillon à l'arrivée.
- `AudioContext` créé seulement au clic d'activation (politique d'autoplay des navigateurs). Volume 0,2, coupure automatique si l'onglet est caché.
- L'intro se jouant avant toute activation, elle reste muette à la première visite.

### 4.5 Préchargement (pas d'écran de chargement)
| Ressource | Moment |
|---|---|
| Polices (next/font), logo de l'en-tête | Immédiat (déjà en place) |
| Intro scène 1 (SplitText, DrawSVG) | Au montage |
| three + R3F + `HeroScene` | `requestIdleCallback` après le premier affichage, niveau `full` uniquement |
| Vidéo d'une scène | `preload="none"`, `src` posé quand la scène est à un écran, lecture seulement si visible |
| Matter.js | `#services` à un écran |
| MotionPath + DrawSVG (scène 4) | `#tournee` à un écran |
| `ShowcaseScene` | `#vitrine` à un demi-écran |
| `/pub`, `/roller`, `/pub/devis`, `/roller/reservation` | Préchargement par défaut de `<Link>` |

---

## 5. Dépendances à ajouter (accord du client requis, CLAUDE.md §4)

| Paquet | Poids approx. (min + gzip, dans le bundle) | Justification | Remarques |
|---|---|---|---|
| `three` | ≈ 140–170 Ko (partie réellement utilisée) | Moteur 3D des scènes 1 et 7 | Chargé **en différé**, niveau `full` uniquement. `@types/three` en devDependency. |
| `@react-three/fiber` 9.x | ≈ 40–55 Ko | Prévu par la stack. 3D déclarative intégrée au cycle React : libération automatique de la mémoire au démontage | La v9 est requise pour React 19. Versions exactes à vérifier à l'installation. |
| `@react-three/drei` 10.x | ≈ 3–8 Ko **importés à la carte** | `PerformanceMonitor`, `AdaptiveDpr`, plus tard `useGLTF` | Toujours `import { PerformanceMonitor } from "@react-three/drei"`, jamais d'import global de composants lourds (`Text`, `Environment`…). Le dossier `node_modules` est volumineux mais le bundle reste léger. Paquet facultatif : ces deux outils se recodent en ~60 lignes. |
| `matter-js` 0.20 | ≈ 25–28 Ko (non découpable) | Vraie gravité et vraies collisions des flyers (scène 3, demandé par le client) | Chargé en différé. `@types/matter-js` en devDependency. **Alternative** : mini-physique maison sans collision entre flyers (~1 Ko), qui est de toute façon le repli `lite`. |

**Déjà présents, rien à ajouter** : GSAP 3.15 (SplitText, DrawSVG, MotionPath et ScrollTrigger sont inclus gratuitement), `@gsap/react`, `lenis`.

**Envisagés et écartés** :
- `framer-motion` (≈ 35–50 Ko) : doublon de GSAP.
- `howler` : la Web Audio API native suffit.
- `@react-three/postprocessing` / `postprocessing` (≥ 60 Ko) : bloom simulé par `GlowSprite`.
- `lottie-web` : inutile.
- `react-countup` : les rouleaux GSAP suffisent.
- Leaflet / Mapbox : la carte est un SVG schématique.
- `lenis/react` : `SmoothScroll.tsx` suffit.

**Outils hors bundle** :
- `r3f-perf` : facultatif, en développement seulement.
- `gltf-transform` : via `npx`, plus tard, pour compresser d'éventuels `.glb`. Préférer la compression **meshopt** (décodeur ≈ 20 Ko) à Draco (décodeur WASM de plusieurs centaines de Ko).
- Analyse du bundle : l'analyseur intégré à Next 16 si disponible, sinon `@next/bundle-analyzer` en devDependency.

---

## 6. Composants

Légende : **S** = serveur, **C** = client, **D** = chargé en différé (`import()` / `next/dynamic` avec `ssr: false`).

### 6.1 `src/components/three/`
| Fichier | Rôle | Type | Existant |
|---|---|---|---|
| `ThreeSlot.tsx` | Emplacement à taille réservée : IntersectionObserver, verrou « un seul canvas », montage/démontage, affiche `SceneFallback` tant que la 3D n'est pas prête ou en `lite`/`static` | C | Nouveau |
| `SceneCanvas.tsx` | `<Canvas>` commun : DPR `[1, 1.5]` sur mobile et `[1, 2]` sur ordinateur, `antialias` désactivé sur mobile, `frameloop="demand"`, `PerformanceMonitor` (passage en `lite` en cas d'échec), `aria-hidden` | C, D | Nouveau |
| `HeroScene.tsx` | Scène 1 : roue + traînée + halo, réagit à l'intro et au défilement | C, D | **Réutilise** le fichier vide |
| `ShowcaseScene.tsx` | Scène 7 : roller + halo au sol | C, D | Nouveau |
| `WheelModel.tsx` | Roue procédurale : bandage `LatheGeometry` (profil arrondi, 48 segments), moyeu `ExtrudeGeometry` à 6 branches, roulement `TorusGeometry`. Environ 3 à 4 000 triangles. Géométries mémoïsées et partagées | C, D | Nouveau |
| `RollerModel.tsx` | Chaussure `ExtrudeGeometry` (profil 2D avec biseau), liseré néon (`EdgesGeometry`), platine, 4 roues en **`InstancedMesh`** (2 appels de dessin : bandage et moyeu). Environ 10 à 15 000 triangles. Remplaçable plus tard par un `.glb` via `useGLTF` sans changer l'interface | C, D | Nouveau |
| `NeonLights.tsx` | Éclairage commun : ambiante, 2 points verts, contre-jour | C, D | **Réutilise** |
| `GlowSprite.tsx` | Faux bloom : plan additif avec texture de dégradé radial générée (`CanvasTexture`, libérée au démontage) | C, D | Nouveau |
| `SceneFallback.tsx` | Repli SVG (`variant: "roue" \| "roller"`) à la taille exacte du canvas | S | **Réutilise** |
| `FloatingObjects.tsx` | Absent de la trame. **À supprimer**, ou à garder pour 4 à 6 mini-roues flottantes en `InstancedMesh` (1 appel de dessin) autour du roller de la scène 7 si le client veut plus de décor | — | À trancher |

### 6.2 `src/components/sections/` (scènes regroupées dans `sections/accueil/`)
| Fichier | Rôle | Type |
|---|---|---|
| `accueil/SceneDepart.tsx` | Balisage scène 1 (H1, sous-titre, double CTA, emplacements des feux et de la roue) | S |
| `accueil/DepartIntro.tsx` | Intro (feux, SplitText, contour du logo, saut, `sessionStorage`) et effet au défilement | C |
| `accueil/SceneGlisse.tsx` + `GlisseAnimator.tsx` | Scène 2 | S + C (timeline en D) |
| `accueil/SceneServices.tsx` + `FlyerRain.tsx` | Scène 3 (`FlyerRain` : Matter ou repli GSAP) | S + C, D |
| `accueil/SceneTournee.tsx` + `TourAnimator.tsx` | Scène 4 | S + C, D |
| `accueil/Scoreboard.tsx` + `ScoreAnimator.tsx` | Scène 5 | S + C, D |
| `accueil/SceneChangementPiste.tsx` + `TrackChangeAnimator.tsx` | Scène 6 | S + C, D |
| `accueil/SceneVitrine.tsx` | Scène 7 (contient `ThreeSlot` et les tuiles boutique) | S (+ C via `ThreeSlot`) |
| `accueil/SceneArrivee.tsx` + `FinishLine.tsx` | Scène 8 | S + C, D |
| `HeroVideo.tsx` | **Réutilisé** et généralisé en vidéo de fond différée : poster, `preload="none"`, lecture si visible, bouton pause, sources fournies en props | C |
| `ServicesGrid.tsx` | **Réutilisé** : grille SSR des prestations (accueil scène 3 et `/pub`) | S |
| `ZonesMap.tsx` | **Réutilisé** : SVG schématique + liste des zones (accueil scène 4 et `/pub/zones`) | S |
| `CoursesList.tsx` | **Réutilisé** : 4 formules (scène 6 et `/roller/cours`) | S |
| `CallToAction.tsx` | **Réutilisé** : appel à l'action final, deux boutons (scène 8) | S |
| `ShopTeaser.tsx` | Tuiles catégories boutique avec emplacements photo | S |
| `Testimonials.tsx` | Inchangé, hors accueil pour l'instant | — |

### 6.3 Autres
| Fichier | Rôle | Type |
|---|---|---|
| `layout/UniverseSwitcher.tsx` | **Réutilisé**, ajout de `variant: "compact" \| "cards"` (compact = double bouton de la scène 1) | S |
| `layout/UniverseBar.tsx` | Barre de piste persistante (§2.7) | C |
| `layout/Container.tsx` | Conteneur `max-w-7xl` sorti du layout (§2.8) | S |
| `layout/SmoothScroll.tsx` | **Conservé**. Ajouter : instance exposée via `src/lib/lenis.ts` et `ScrollTrigger.config({ ignoreMobileResize: true })` | C |
| `layout/PageWhoosh.tsx` | Bande de transition (§4.1) | C |
| `layout/WheelCursor.tsx` | Curseur roue (§4.3) | C, D |
| `layout/SoundToggle.tsx` | Bouton des sons (§4.4), dans `Header` | C |
| `ui/MagneticButton.tsx` | Effet magnétique autour de `Button` | C |
| `ImmersionProvider.tsx` (dans `components/layout/`) | Contexte : niveau d'immersion, sons, intro déjà jouée | C |
| `src/lib/gsap.ts`, `device-tier.ts`, `lenis.ts`, `sound.ts` | Enregistrement des plugins, détection, instance Lenis, synthèse sonore | C |
| `src/content/accueil.ts`, `chiffres.ts`, `carte-abidjan.ts` | Textes des scènes, chiffres clés, données de la carte | — |
| `src/app/(site)/page.tsx` | **Remplacé** : composition des 8 scènes + `UniverseBar` dans `ImmersionProvider` | S |
| `src/app/(site)/template.tsx` | Nouveau, porte `PageWhoosh` | S |

---

## 7. Budget de performance

Valeurs approximatives (gzip), **à mesurer** avec l'analyseur de bundle et Lighthouse à chaque scène. Médias = mobile, niveau `full`.

| Scène | JS initial propre | JS différé | Médias mobile | 3D / objets animés | FPS visé | LCP / CLS |
|---|---|---|---|---|---|---|
| 1 Départ | ≈ 8 Ko (intro + SplitText ≈ 7 Ko + DrawSVG ≈ 3 Ko, en partie partagés) | three + R3F + scène ≈ 190–230 Ko (`full`, après inactivité) | ≈ 2 Ko (SVG roue) | ≤ 6 appels de dessin, ≤ 5 000 triangles | 60 (mobile ≥ 45) | **LCP = texte du H1, au premier affichage** ; CLS 0 |
| 2 Glisse | ≈ 1 Ko | ≈ 4 Ko | Vidéo ≤ 1,5 Mo (poster ≤ 40 Ko seul en `lite`) + 3 photos ≈ 120 Ko + SVG ≤ 15 Ko | 0 WebGL ; ≤ 25 couches DOM | 60 | 0 |
| 3 Flyers | ≈ 1 Ko | Matter ≈ 26 Ko + scène ≈ 4 Ko | 0 (ordinateur : 6 × ≈ 40 Ko) | ≤ 18 corps / 18 `div` | ≥ 50 | 0 |
| 4 Tournée | ≈ 1 Ko | MotionPath ≈ 11 Ko + DrawSVG (déjà chargé) + scène ≈ 3 Ko | SVG ≤ 12 Ko (inline, dans le HTML) | 1 SVG, 13 arrêts | 60 | 0 |
| 5 Score | ≈ 1 Ko | ≈ 2 Ko | 0 (ordinateur : vidéo ≤ 1,5 Mo) | 4 compteurs | 60 | 0 |
| 6 Piste | ≈ 1 Ko | ≈ 3 Ko | 3 photos ≈ 120 Ko (lazy) | 3 couches | 60 | 0 |
| 7 Vitrine | ≈ 1 Ko | ≈ 6 Ko (three déjà en cache) | SVG ≈ 6 Ko | ≤ 8 appels de dessin, ≤ 15 000 triangles | 60 (mobile ≥ 45) | 0 |
| 8 Arrivée | ≈ 1 Ko | ≈ 2 Ko | 0 | ≤ 10 éléments | 60 | 0 |

**Socle commun déjà chargé par le layout** : GSAP core ≈ 27 Ko, ScrollTrigger ≈ 17 Ko, Lenis ≈ 5 Ko.

**Budget global de l'accueil (mobile, 4G simulée)**
| Indicateur | Cible |
|---|---|
| LCP | ≤ 2,0 s (marge sous les 2,5 s exigées) |
| CLS | ≤ 0,05 (objectif 0) |
| TBT (Lighthouse) / INP | ≤ 200 ms / ≤ 200 ms |
| Score Lighthouse mobile | ≥ 85 (objectif 90) |
| JS au chargement, framework compris | ≤ 180 Ko gzip |
| JS différé maximum (`full`) | ≤ 300 Ko gzip |
| Poids du premier écran (HTML, CSS, polices, logo, JS initial) | ≤ 350 Ko |
| Poids total après défilement complet, `full` | ≤ 2,5 Mo (une seule vidéo sur mobile) |
| Poids total après défilement complet, `lite` | ≤ 900 Ko |
| Longueur de défilement sur mobile | ≈ 12–14 hauteurs d'écran au maximum (sticky raccourcis sur mobile) |

---

## 8. Tâches préalables

### 8.1 Vidéos (`media-optimiseur`, avant les scènes 2 et 5)
État au 25/11/2026 : les 9 vidéos sont encodées dans `public/media/optimise/` (`-1080.mp4`, `-720.mp4`, posters WebP/AVIF). **Toutes les sources sont en portrait 720×1280** : les versions « 1080 » et « 720 » ont donc la même résolution et pèsent 3 à 16 Mo, beaucoup trop pour un fond. Les posters de `4029` et `4377` sont quasi noirs (fondu d'ouverture) et doivent être repris à 2–3 s.

Contenu repéré sur les posters :
| Vidéo | Durée | Contenu |
|---|---|---|
| `3388` | 52 s | Visuel graphique (mégaphone, icônes réseaux sociaux), pas une scène de rue |
| `3392` | 97 s | Camionnette publicitaire « KORI » |
| `3816` | 37 s | Patineur qui tend un flyer à un conducteur |
| `4029` | 30 s | Début noir avec logo Rollers Sport (contenu à voir) |
| `4082` | 25 s | Patineur devant une porte d'immeuble |
| `4090` | 25 s | Bandeau « Treichville - Marcory, Octobre rose », flyer remis à une passante |
| `4277` | 33 s | Patineur devant une voiture, sur la route |
| `4377` | 25 s | Début noir avec logo Rollers Sport (contenu à voir) |
| `4401` | 20 s | Patineur casqué devant une voiture rouge |

Reste à faire :

1. **Planche contact** de chaque vidéo (le contenu n'a été vu que sur une image par vidéo) (une image toutes les 2 s en mosaïque), pour que le client et l'équipe voient le contenu et choisissent. Fichiers de travail **hors de `public/`**.
   ```bash
   ffmpeg -i public/media/video-4029.mov -vf "fps=1/2,scale=320:-1,tile=4x3" -frames:v 1 planche-4029.jpg
   ```
2. Relever l'**orientation** de chaque vidéo. Les `.mov` de téléphone sont souvent en portrait, ce qui convient bien au fond mobile.
3. Pour chaque vidéo retenue : **boucle de 6–8 s**, 540 × 960 (portrait) pour le mobile, 720 × 1280 pour l'ordinateur, H.264 High, `yuv420p`, sans piste audio, `+faststart`, **≤ 1,5 Mo**, étalonnage sombre intégré. Nom : `video-XXXX-boucle-540.mp4` / `-boucle-720.mp4`.
   ```bash
   ffmpeg -ss 2 -t 7 -i public/media/video-3816.mov \
     -vf "scale=540:-2,eq=brightness=-0.12:saturation=0.7,fps=30" \
     -c:v libx264 -profile:v high -preset slow -crf 28 -maxrate 1.6M -bufsize 3.2M \
     -pix_fmt yuv420p -an -movflags +faststart public/media/optimise/video-3816-boucle-540.mp4
   ```
4. **Poster** extrait de la **première image de la boucle** (enchaînement sans saut) en AVIF ≤ 40 Ko, avec repli WebP.
5. Refaire les posters de `4029` et `4377` à 2–3 s. Les originaux restent intacts.
6. Mettre à jour `public/media/LISEZMOI.md` (nom, poids, dimensions, durée, rôle).

**Rôles proposés, à confirmer après la planche contact** :
| Emplacement | Vidéo proposée | Mobile |
|---|---|---|
| Scène 2, fond de rue | `video-3816` (ou `4277`, `4401`) | Oui (boucle ≤ 1,5 Mo, ou poster si `lite`) |
| Scène 5, écran géant | `video-3392` | Non |
| Scène 6, entraînement | Une vidéo montrant des cours, s'il y en a | Non |
| Pages `/pub` et `/roller` (étape 3) | Les autres (`3388` plutôt pour une section « marketing digital », `4090` pour les campagnes de sensibilisation) | — |
| Scène 1 | **Aucune** (protection du LCP) | — |

### 8.2 SVG à produire (`designer-immersif`)
- **Logo vectoriel** : idéalement fourni par le client (AI, PDF ou SVG). En attendant, l'allumage néon porte sur le **contour du cartouche** du logo existant (fond blanc).
- Roue (repli scène 1 et curseur), rolleur de profil (roues séparées, scènes 2 et 8), roller en tracé néon (repli scène 7).
- Skyline du Plateau, lampadaires, marquages au sol, plots et lignes du terrain.
- **Carte schématique d'Abidjan** (13 arrêts, lagune, tracé unique) et `src/content/carte-abidjan.ts`.
- Pictogrammes : 8 prestations et 4 catégories boutique.
- Rangement : décor statique dans `public/images/decor/` (fichiers mis en cache), SVG animés en composants inline.

### 8.3 Sons
Rien à produire : synthèse Web Audio (§4.4). Des sons enregistrés libres de droits (CC0) restent possibles plus tard.

### 8.4 Contenus
`src/content/accueil.ts` (textes des 8 scènes), `src/content/chiffres.ts` (valeurs à fournir), photos à fournir (parades camions, hôtesses, collecte de données, produits).

---

## 9. Questions ouvertes pour le client

1. ~~Titre H1~~ **Tranché (25/11)** : « Visibilité terrain & roller dans tous les quartiers d'Abidjan et partout en Côte d'Ivoire », suivi du bandeau des 13 communes (CLAUDE.md §8 bis).
2. **Chiffres du tableau de score** : valeurs réelles pour flyers distribués, élèves formés, campagnes réalisées (communes couvertes = 14). Sans réponse, elles restent marquées « à confirmer » et **bloquent la mise en ligne**.
3. **Vidéos** : après la planche contact, quelle vidéo pour quel emplacement ? L'une d'elles montre-t-elle des cours d'enfants ?
4. **Photos d'enfants sur l'accueil** : la charte interdit les visages en grand sans accord explicite. Accord pour des cartes moyennes (≤ 280 px) ? Pour plus grand ?
5. **Prestations** : afficher les 8 de `services.ts` ou en regrouper pour arriver aux 6 de la trame ? Photos à fournir pour **parades camions**, **hôtesses** et **collecte de données**.
6. **Logo** : existe-t-il une version vectorielle ?
7. **Sons** : d'accord pour des sons synthétisés, coupés par défaut ?
8. **Curseur roue** : roue qui suit le curseur (recommandé) ou remplacement complet du curseur ?
9. **Boutons de choix d'univers** : vers les pages `/pub` et `/roller` (proposé) ou vers les scènes de l'accueil ? Jusqu'aux étapes 5 et 6, `/pub/devis` et `/roller/reservation` n'afficheront qu'une version vitrine.
10. **Intro** : d'accord pour une intro jouée une fois par session, ≤ 2,2 s, sautable, qui ne cache jamais le titre ni les boutons ?
11. **Carte** : l'itinéraire proposé convient-il ? Quelles « autres villes » ajouter ?
12. **Boutique** : à quelle date arrivent les photos produits ?
13. **Mise en page** (point technique) : accord pour sortir le conteneur du layout (§2.8) et, sur l'accueil mobile, retirer le flou de l'en-tête ?
14. **Dépendances** : accord pour `three`, `@react-three/fiber`, `@react-three/drei` (à la carte) et `matter-js` (§5) ?

---

## 10. Ordre de réalisation proposé

Une scène à la fois, dans l'ordre du récit. Après chaque scène : captures à 360 px (Firefox sans interface), Lighthouse mobile, vérification en reduced motion, puis validation du client avant la suivante.

| # | Lot | Agent conseillé | Fichiers principaux |
|---|---|---|---|
| 0a | Planche contact et encodage des vidéos retenues, posters | `media-optimiseur` | `public/media/optimise/`, `public/media/LISEZMOI.md` |
| 0b | Socle : `Container` et layout, `lib/gsap`, `device-tier`, `lenis`, `ImmersionProvider`, contenus | `developpeur-front` | `src/app/(site)/layout.tsx`, `src/components/layout/Container.tsx`, `src/lib/*.ts`, `src/content/*.ts` |
| 1 | Scène 1 **sans 3D** (SVG, intro, SplitText, double CTA) + `UniverseBar` + `UniverseSwitcher` compact. Mesure du LCP | `designer-immersif` (`developpeur-front` pour la barre) | `src/components/sections/accueil/SceneDepart.tsx`, `DepartIntro.tsx`, `src/components/layout/UniverseBar.tsx`, `src/app/(site)/page.tsx` |
| 1b | Installation de three/R3F/drei (après accord) : `ThreeSlot`, `SceneCanvas`, `WheelModel`, `HeroScene`, `NeonLights`, `GlowSprite`. Vérifier que le LCP ne bouge pas | `designer-immersif` | `src/components/three/*` |
| 2 | Scène 2 La Glisse + `HeroVideo` | `designer-immersif` | `sections/accueil/SceneGlisse.tsx`, `GlisseAnimator.tsx`, `sections/HeroVideo.tsx` |
| 3 | Scène 3, d'abord le repli GSAP, puis Matter (après accord) | `designer-immersif` | `SceneServices.tsx`, `FlyerRain.tsx`, `sections/ServicesGrid.tsx` |
| 4 | Scène 4 (SVG carte, DrawSVG, MotionPath) | `designer-immersif` | `SceneTournee.tsx`, `TourAnimator.tsx`, `sections/ZonesMap.tsx`, `src/content/carte-abidjan.ts` |
| 5 | Scène 5 Tableau de score | `developpeur-front` | `Scoreboard.tsx`, `ScoreAnimator.tsx`, `src/content/chiffres.ts` |
| 6 | Scène 6 Changement de piste | `designer-immersif` | `SceneChangementPiste.tsx`, `TrackChangeAnimator.tsx`, `sections/CoursesList.tsx` |
| 7 | Scène 7 Vitrine (`RollerModel`, `ShowcaseScene`, `ShopTeaser`) | `designer-immersif` | `three/RollerModel.tsx`, `three/ShowcaseScene.tsx`, `sections/ShopTeaser.tsx` |
| 8 | Scène 8 Arrivée | `designer-immersif` | `SceneArrivee.tsx`, `FinishLine.tsx`, `sections/CallToAction.tsx` |
| 9 | Transversaux : whoosh, magnétique, curseur, sons | `designer-immersif` | `src/app/(site)/template.tsx`, `layout/PageWhoosh.tsx`, `ui/MagneticButton.tsx`, `layout/WheelCursor.tsx`, `layout/SoundToggle.tsx`, `src/lib/sound.ts` |
| 10 | Passe finale de performance et d'accessibilité, mise à jour de `docs/decisions.md` | `developpeur-front` | — |

**Vérifications à chaque lot**
- `npm run build`, `npm run lint`, `npm run typecheck` sans erreur.
- Captures à 360 px en `?immersion=full`, `?immersion=lite` et `?immersion=static` : aucun débordement horizontal, boutons ≥ 44 px, CTA de la scène 1 visibles sans défiler sur un écran 360×640.
- **JavaScript désactivé** : tout le texte, les liens et les chiffres finaux sont présents.
- Reduced motion activé (préférence Firefox `ui.prefersReducedMotion = 1`) : rien ne bouge, aucune zone vide ou démesurée.
- Lighthouse mobile (4G simulée) : LCP ≤ 2,0 s, CLS ≤ 0,05, score ≥ 85. L'élément LCP doit être le H1.
- Navigation au clavier sur toute la page (ordre logique, focus visible, « Passer l'intro » atteignable) et rapide passage au lecteur d'écran (titres, listes, pas de lecture des éléments décoratifs).
- Panneau Performance : ≥ 50 images/s au défilement sur un mobile moyen (ralentissement processeur ×4) et un seul contexte WebGL actif à la fois.
