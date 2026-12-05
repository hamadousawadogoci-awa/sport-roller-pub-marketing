# Règle de travail Git

1. `main` = le site en ligne. On n'y travaille jamais directement.
2. Une branche par tâche : `feat/panier-livraison`, `fix/menu-mobile`, `chore/...` (entretien), `docs/...`.
3. Messages de commit courts et clairs, en français : « Boutique : frais de livraison au panier ».
4. Envoyer la branche, ouvrir une pull request, attendre que le contrôle « CI » soit vert, tester l'aperçu, puis fusionner.
5. Fin d'étape validée : un tag sur `main` (`git tag -a etape-8 -m "Étape 8 : paiement en ligne"` puis `git push origin etape-8`).
6. Jamais de secret dans Git : uniquement dans `.env.local` et dans les réglages Vercel.

## Commandes d'une tâche

```bash
git switch main && git pull
git switch -c feat/ma-tache
git add -A && git commit -m "Domaine : ce qui change"
git push -u origin feat/ma-tache
```

## Limite du CI

Les tests qui exigent une base de données (places, stock, paiement, accès /admin) sont ignorés sur GitHub.
Les lancer sur l'ordinateur avant de fusionner une branche qui touche à ces règles.
