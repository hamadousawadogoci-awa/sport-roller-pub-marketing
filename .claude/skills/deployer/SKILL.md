---
name: deployer
description: Checklist avant mise en ligne du site SPORT ROLLER PUB MARKETING. À utiliser dès que l'utilisateur parle de déployer, publier, mettre en ligne, fusionner vers main ou passer le paiement en réel, même sans dire « checklist ».
disable-model-invocation: true
---

# Déployer

Un envoi sur `main` publie le site (Vercel et Netlify). Cette checklist **prépare** la décision : ne rien pousser, fusionner ni déployer sans un « oui » explicite dans la conversation en cours.

## Contrôles (dans l'ordre, s'arrêter au premier échec)
1. `git status` propre, sur une branche de tâche ; lister les commits qui partiraient.
2. `.env.local` vise la base de **test** (demander à l'utilisateur) : les tests y écrivent. Sinon ne pas lancer `npm test`.
3. `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, `npm test`. Signaler les tests ignorés.
4. `npm run build`, puis agent `verificateur` (360 et 1440 px, console).
5. CI GitHub vert et aperçu Vercel testé par l'utilisateur.
6. Aucun secret suivi : `git ls-files | grep -i env` ne montre que `.env.example`.
7. Migrations : `npm run db:status` sur la base visée. Une migration en production est irréversible : accord séparé.
8. Variables Production (noms seulement, jamais les valeurs) : comparer avec `.env.example` et `VERIFICATION-VERCEL.md`.
9. Paiement : `PAYMENT_MODE=live` seulement à l'étape 12, avec accord séparé.
10. Contenu : aucun [À COMPLÉTER] visible sur le site ; mentions légales et CGV remplies (sinon le signaler comme bloquant).

## Compte rendu
Tableau « contrôle / OK ou échec », ce qui sera publié, comment revenir en arrière (redéployer la version précédente dans Vercel et Netlify), puis la question : « Je publie ? ».
