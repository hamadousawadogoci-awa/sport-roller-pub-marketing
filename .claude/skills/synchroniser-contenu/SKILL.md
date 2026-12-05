---
name: synchroniser-contenu
description: Reporter docs/contenue/infos-entreprise.md dans src/content. À utiliser dès que l'utilisateur a modifié ce document ou donne une nouvelle information d'entreprise (téléphone, tarif, horaire, service, FAQ, chiffre clé, réseau social).
---

# Synchroniser le contenu

Source : `docs/contenue/infos-entreprise.md` (le dossier s'appelle bien `contenue`). Sens unique : document vers code.

## Correspondance
| Section | Fichier dans `src/content/` |
|---|---|
| §1 coordonnées, réseaux | `contact.ts` |
| §2 chiffres clés | `chiffres.ts` |
| §3 prestations | `services.ts`, `services-detail.ts` |
| §3 zones | `communes.ts` (liste imposée par CLAUDE.md §8 bis, qui prime) |
| §4 cours | `cours.ts` |
| §9 FAQ | `faq.ts` |

## Méthode
1. Comparer section par section et présenter les écarts (document / site) avant de modifier.
2. Ne rien publier de marqué [À COMPLÉTER] ou [À CONFIRMER] : omettre le champ et l'ajouter à « à me demander » dans `docs/avancement.md`. Un tarif « à confirmer » exige l'accord de l'utilisateur.
3. Si le document contredit le code ou CLAUDE.md, demander, ne pas choisir.
4. Modifier seulement les valeurs concernées ; chercher les copies en dur ailleurs dans `src/`.
5. `npx tsc --noEmit` et `npm run lint`.

## Piège : la base de données
Prestations, formules, tarifs et zones sont aussi en base, et `npm run db:seed` ne modifie jamais une ligne existante. Changer `src/content` ne suffit donc pas pour eux : indiquer à l'utilisateur les valeurs à corriger dans l'administration.

## Compte rendu
Valeurs changées, éléments omis car non confirmés, actions à faire dans l'administration.
