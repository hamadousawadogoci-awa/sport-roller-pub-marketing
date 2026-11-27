---
name: page-immersive
description: Structure type pour créer une page ou une section immersive du site (héros, animations au défilement, bouton néon, appel à l'action). À utiliser pour toute nouvelle page ou section.
---

# Page ou section immersive

Appliquer `charte-srpm`. Structure :

1. **Héros** : image ou vidéo optimisée (WebP/AVIF ou MP4 + poster), titre en Bebas Neue, sous-titre court. L'image du héros est l'élément LCP : `priority`, taille adaptée, pas de 3D bloquante.
2. **Contenu** : blocs courts (avantages, étapes, exemples, tarifs indicatifs en FCFA via `src/lib/format.ts`).
3. **Apparitions au défilement** avec GSAP ScrollTrigger (fondu + léger déplacement). Désactivées si `prefers-reduced-motion`.
4. **Bouton d'action néon** (composant réutilisable de `src/components/ui`), contraste suffisant.
5. **Appel à l'action final** vers le devis (univers PUB) ou la réservation (univers ROLLER).
6. **Vérification mobile** : rendu à 360 px (capture avec Firefox sans interface), aucun débordement horizontal, boutons faciles à toucher (44 px minimum).
