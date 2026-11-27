---
name: charte-srpm
description: Charte visuelle SPORT ROLLER PUB MARKETING (couleurs, polices, logo, usage des photos). À utiliser pour tout travail visuel, page, composant ou choix d'image.
---

# Charte SRPM

## Couleurs (variables CSS, jamais de valeur en dur)
- `--color-bg: #050505` (fond), `--color-surface: #111111` (cartes)
- `--color-neon: #39FF14` (accent, lueurs, boutons), `--color-neon-soft: #00E676`
- `--color-text: #F5F5F5`, `--color-muted: #9CA3AF`
- Le vert néon ne sert jamais pour du petit texte sur fond clair.
- Palette des scènes de l'accueil : `--color-asphalt` (chaussée de nuit), `--color-asphalt-edge` (bordures, marquages), `--color-track` (terrain d'entraînement), `--color-neon-dim` (néon éteint, **décor seulement**), `--color-neon-mid` (tracés, flyers au repos), `--color-on-neon` (texte sur fond néon), `--glow-neon` / `--glow-neon-soft` (halos).

## Polices
- Titres : Bebas Neue (display énergique). Texte : Inter.

## Logo
- Original dans `media-originaux/logo.jpg`, versions optimisées dans `public/media/optimise/` (`logo-header`, `logo-480`, `logo-960` en WebP/AVIF).

## Usage des photos
| Contenu de la photo | Univers | Dossier |
|---|---|---|
| Rollers dans la circulation, en ville (flyers, street marketing) | SPORT ROLLER PUB | `public/images/services/` |
| Enfants (cours, apprentissage) | ROLLER TRAINING | `public/images/cours/` |
| Produits (rollers, protections, casques, roues…) | BOUTIQUE | `public/images/boutique/` |

## Règles
- Chaque image a un texte alternatif en français qui décrit ce qu'on voit.
- Jamais de visage d'enfant en grand sur la page d'accueil sans l'accord explicite du client.
- Toujours utiliser les versions optimisées (WebP/AVIF) via `next/image`, jamais l'original lourd.
