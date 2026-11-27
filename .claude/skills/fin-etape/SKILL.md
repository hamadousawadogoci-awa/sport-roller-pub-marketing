---
name: fin-etape
description: Procédure de clôture d'une étape de la feuille de route (vérification, suivi, résumé). À utiliser à la fin de chaque étape.
---

# Fin d'étape

1. Lancer l'agent `verificateur`. Si le rapport n'est pas OK : présenter les problèmes et proposer les corrections, sans clôturer l'étape.
2. Mettre à jour `docs/avancement.md` : cocher la case de l'étape et ajouter une ligne au journal (date, étape, ce qui a été fait, ce qui reste en attente).
3. Mettre à jour la ligne « **Étape en cours :** » de `CLAUDE.md` vers l'étape suivante, **seulement après validation par l'utilisateur**.
4. Donner à l'utilisateur un résumé simple (sans jargon) : ce qui a été fait, comment le tester (commandes et pages à ouvrir), ce qui reste à fournir.
5. Rappeler de taper `/clear` avant de commencer l'étape suivante.
