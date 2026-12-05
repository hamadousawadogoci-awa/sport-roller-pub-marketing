# Brief — ouverture animée « SPORT ROLLER PUB MARKETING »

2026-12-05. Analyse seulement : aucun fichier du site n'a été modifié.
Détail des références : `docs/references/references.md` (local, non publié).

## 1. Ce qui ressort

**Vidéos**
- V1, V2, V5 : même idée forte, des **particules qui éclatent puis se recomposent** sur fond noir.
- V3 : **révélations par masque** et bande qui s'ouvre en plein écran, typographie sobre.
- V4 : **couleur et objet qui changent ensemble**, glissement simple et net.
- Les vidéos durent 6 à 29 s : nous avons 3 s, donc **une seule idée**, pas une suite d'effets.

**Sites** (Active Theory non analysé)
- Les sites 3D (Lusion, Igloo, Bruno Simon) font attendre derrière un chargement et pèsent 7 à 15 Mo : à ne pas reprendre.
- Cuberto montre le titre tout de suite : c'est le bon modèle pour la vitesse.
- À reprendre : anneau qui se remplit (la roue), construction depuis un trait, courbe de freinage `cubic-bezier(.16,1,.3,1)`.

Rien n'est copié : ni image, ni code, ni texte, ni marque.

## 2. Dessin animé ou 3D ?

| | Dessin animé (SVG / canvas) | 3D (React Three Fiber) |
|---|---|---|
| Poids ajouté (estimation, compressé) | 6 à 20 Ko | 200 à 300 Ko |
| Prêt au premier affichage | oui (SVG + CSS) | non, risque d'arriver après les 3 s en 4G |
| Téléphone modeste | fluide | saccades possibles, batterie |
| Rendu | net, graphique, lisible | profondeur, plus spectaculaire |

**Le plus léger et le plus beau sur mobile : le dessin animé SVG.** La 3D est plus impressionnante sur un bon
ordinateur, mais pas dans une fenêtre de 3 s sur téléphone.

## 3. Trois propositions

Les poids et effets sur le score sont des **estimations**, à mesurer sur la version construite.

### A. « La roue trace le nom » — SVG + CSS
| Temps | Image |
|---|---|
| 0,0 s | Asphalte noir, « Passer » visible, une roue néon entre par la gauche |
| 0,3 à 1,2 s | La roue traverse en laissant une trace verte et des lignes de vitesse |
| 1,0 à 2,1 s | SPORT, ROLLER, PUB, MARKETING s'impriment un à un, façon affiche collée |
| 2,1 à 2,5 s | Freinage : la roue s'arrête, six flyers jaillissent comme des étincelles |
| 2,5 à 3,0 s | La trace s'élargit et ouvre le rideau sur l'accueil |

- Bibliothèques : aucune (SVG, CSS, quelques lignes de script en ligne).
- Poids : 6 à 10 Ko. Score mobile : effet faible attendu.
- Lite et mouvement réduit : aucune animation, l'accueil s'affiche directement.

### B. « Distribution éclair » — canvas 2D
| Temps | Image |
|---|---|
| 0,0 s | Noir, « Passer », silhouette de patineur au trait néon |
| 0,2 à 0,9 s | Le patineur fonce et lance une poignée de flyers |
| 0,9 à 2,0 s | Les flyers volent puis s'assemblent en mosaïque pour écrire le nom (clin d'œil à V1 et V2) |
| 2,0 à 2,4 s | Le nom se fige, net |
| 2,4 à 3,0 s | Le vent de la roue souffle les flyers et découvre l'accueil |

- Bibliothèques : aucune (canvas natif ; Matter.js inutile ici).
- Poids : 12 à 20 Ko. Score mobile : faible à moyen (calcul au démarrage ; 150 flyers au plus sur mobile).
- Lite et mouvement réduit : aucune animation, l'accueil s'affiche directement.
- Risque : nom moins lisible en mosaïque à 360 px ; silhouette à dessiner avec soin.

### C. « Au cœur de la roue » — 3D React Three Fiber
| Temps | Image |
|---|---|
| 0,0 s | Noir + roue SVG d'attente, « Passer » |
| 0,4 à 1,2 s | Roue 3D en très gros plan qui accélère, reflets verts |
| 1,2 à 2,2 s | La caméra recule : la roue file sur la route, particules, le nom surgit mot par mot |
| 2,2 à 3,0 s | La caméra plonge dans le moyeu et débouche sur l'accueil |

- Bibliothèques : three, @react-three/fiber (déjà installées), formes générées sans modèle à télécharger.
- Poids : 200 à 300 Ko. Score mobile : risque réel (temps de blocage, Speed Index).
- Lite et mouvement réduit : aucune animation, l'accueil s'affiche directement.
- Si la 3D n'est pas prête à 0,8 s, on reste sur le SVG : il faut donc construire deux ouvertures.

## 4. Recommandation : A

- La plus légère, donc la plus sûre pour LCP < 2,5 s et Lighthouse ≥ 85.
- Lisible à 360 px : le nom est le héros.
- Elle réunit les trois idées de la marque : roue, vitesse, flyers.
- Elle peut être enrichie plus tard (flyers plus nombreux de B) sans tout refaire.

## 5. Règles techniques communes
- 3 s maximum, fin pilotée par CSS : l'ouverture disparaît même si le JavaScript est lent.
- Calque posé **au-dessus** d'une page qui se charge normalement ; rien n'attend la fin de l'animation.
- « Passer » présent dans le HTML initial, actif sans attendre React, atteignable au clavier.
- Une fois par session (`sessionStorage`, lu avant le premier affichage pour éviter un clignotement ; stockage bloqué = page directe).
- Nom écrit en vrai texte HTML ; le H1 actuel de l'accueil reste le seul H1.
- Version lite et mouvement réduit : aucune animation.
- Animer seulement `transform` et `opacity` (la trace est révélée par un masque déplacé).
- À mesurer : un calque plein écran dégrade le Speed Index ; vérifier Lighthouse et LCP avant de valider.

## 6. Point à trancher : l'intro existante
L'accueil joue déjà une intro de 2,2 s une fois par session (`src/components/sections/accueil/DepartIntro.tsx` :
feux 3-2-1-GO, roue, allumage du titre). Enchaîner les deux ferait plus de 5 s.
Proposition : la nouvelle ouverture **remplace** cette intro ; l'effet au défilement est conservé.

## 7. À compléter par le client
- Corriger les descriptions des vidéos et remplir « Ce que j'aime » / « À éviter » : rien n'y est noté pour l'instant,
  les propositions pourront être ajustées.
- Confirmer qu'en version lite on n'affiche aucune ouverture (choix retenu ici), plutôt qu'un nom fixe très bref.
