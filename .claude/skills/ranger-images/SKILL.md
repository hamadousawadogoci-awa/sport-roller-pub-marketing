---
name: ranger-images
description: Classe et range de nouvelles photos du projet (catégorie, nom propre, destination), puis délègue leur optimisation. À utiliser quand l'utilisateur ajoute des photos.
---

# Ranger des images

1. Lister les nouvelles images (sources possibles : `media-originaux/photos/`, racine du projet, ou chemin indiqué). Noter le poids et les dimensions (`magick identify`).
2. Regarder chaque image (outil Read) et proposer sa catégorie selon le skill `charte-srpm` : services (rollers en ville / circulation), cours (enfants), boutique (produits). En cas de doute ou de photo inutilisable (floue, sombre), le signaler.
3. Proposer un nom propre : minuscules, tirets, sans accents ni espaces, descriptif (ex. `distribution-flyers-carrefour-01.jpg`).
4. Présenter un tableau : fichier actuel | ce qu'on voit | catégorie | nouveau nom | destination | texte alternatif proposé. Signaler les photos montrant des visages d'enfants.
5. **Attendre l'accord de l'utilisateur.** Aucun déplacement ni renommage avant.
6. Après accord : copier chaque photo vers sa destination sous son nouveau nom (l'original reste en place sauf instruction contraire), puis déléguer à l'agent `media-optimiseur` la création des versions WebP/AVIF (640, 1080, 1920).
7. Rendre un résumé : fichiers rangés, versions créées, gain de poids.
