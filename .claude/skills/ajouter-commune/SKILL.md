---
name: ajouter-commune
description: Ajouter ou réécrire la page d'une commune (/zones/[commune]) avec un texte réellement unique. À utiliser dès que l'utilisateur parle d'une nouvelle commune, d'une nouvelle zone desservie, d'une page de quartier ou de référencement local.
---

# Ajouter une commune

## Avant d'écrire
- Un quartier de Cocody (Riviera, Angré, Deux-Plateaux, Saint-Jean…) n'est pas une commune : l'ajouter au texte de Cocody.
- La liste et son ordre sont imposés par CLAUDE.md §8 bis. Pour une commune hors liste, faire confirmer qu'elle est desservie et sa place dans l'ordre.
- Lire `docs/contenue/infos-entreprise.md` : seule source des faits sur l'entreprise.

## Fichiers
1. `src/content/communes.ts` : slug, nom, `hasCourses` (vrai seulement si le lieu figure au §4). Ne jamais recopier la liste ailleurs.
2. `src/content/communes-textes.ts` : tous les champs du type `CommuneTexte`. Sans texte, la page répond 404.
3. `src/content/carte-abidjan.ts` : position sur la carte.
4. `public/images/villes/<slug>.jpg` si une photo est fournie (skill `ranger-images`).
5. CLAUDE.md §8 bis si la liste change.
6. Chercher les mentions en dur : `grep -rn "Yopougon" src --exclude-dir=generated` (FAQ, pages roller et zones).
7. La table `Zone` : `npm run db:seed` crée la commune manquante. Vérifier quelle base `.env.local` vise et demander avant d'écrire en production.

## Texte unique
Google pénalise les pages qui ne diffèrent que par le nom. Partir d'un angle propre à la commune (qui y passe, où, quand), choisir les prestations en conséquence, varier la structure des phrases, le titre et la description. Repères géographiques généraux seulement ; les lister à l'utilisateur pour validation. Aucun chiffre, client, lieu de cours ou délai inventé.

## Vérifier
- Comparer avec les textes existants : aucune phrase reprise (hors fait commun obligatoire comme la liste des lieux de cours).
- `npx tsc --noEmit`, `npm run lint`, puis la page à 360 px : titre, bouton devis, bouton WhatsApp, lien depuis la carte.
