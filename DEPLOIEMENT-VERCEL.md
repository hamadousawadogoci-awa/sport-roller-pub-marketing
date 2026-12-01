# Mettre le site sur Vercel

> Le projet est maintenant importé dans Vercel : suivre **`VERIFICATION-VERCEL.md`**, qui fait foi
> (variables, test de paiement, DNS). Ce fichier-ci reste le guide d'une première installation.

Préparé le 1er décembre 2026. Netlify continue de fonctionner : rien n'a été retiré.

## À savoir avant de commencer

1. **Offre payante.** L'offre gratuite de Vercel (« Hobby ») est réservée à un usage non commercial
   ([règles Vercel](https://vercel.com/docs/limits/fair-use-guidelines)). Pour ce site, il faut l'offre **Pro**
   (environ 20 $ par mois ; vérifier le tarif au moment de souscrire).
2. **Le domaine n'est pas encore relié au site.** Au 1er décembre 2026, `sportrollerpub.com` affiche la page
   d'attente de LWS (« Notre site web arrive bientôt »). Le vrai site est sur
   `https://sport-roller-pub-marketing.netlify.app`.
3. **La base de données est la même.** Netlify et Vercel utilisent le même projet Supabase : une commande ou un
   compte créé pendant un essai sur Vercel est un **vrai** enregistrement.

## 1. Réglages à saisir dans Vercel

| Réglage | Valeur |
|---|---|
| Framework Preset | Next.js |
| Build Command | `npm run build` |
| Output Directory | **laisser vide / par défaut** (Vercel gère `.next` seul) |
| Install Command | par défaut |
| Root Directory | `./` |
| Node.js Version | 24.x |

La région du serveur (Dublin, `dub1`) est déjà fixée dans `vercel.json`, près de la base Supabase (Irlande).

## 2. Variables d'environnement à recopier

Dans Vercel : **Settings → Environment Variables**. Cocher **Production** seulement (les aperçus de branches
n'ont ainsi pas accès à la vraie base ni au paiement).

### Obligatoires

| Nom | Remarque |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | **Ne pas recopier celle de Netlify** : mettre l'adresse Vercel (puis le domaine, voir §6) |
| `DATABASE_URL` | pooler « Transaction », port 6543 |
| `DIRECT_URL` | pooler « Session », port 5432 |
| `NEXT_PUBLIC_SUPABASE_URL` | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé publique |
| `QUOTE_IP_SALT` | secret ; sans lui, devis, réservations et commandes sont refusés |

### Paiement SasPay (secrets, cocher « Sensitive »)

| Nom | Remarque |
|---|---|
| `PAYMENT_PROVIDER` | `saspay` |
| `PAYMENT_MODE` | `live` pour de vrais paiements |
| `PAYMENT_API_KEY` | secret |
| `PAYMENT_WEBHOOK_SECRET` | secret |
| `PAYMENT_LINK_SECRET` | secret ; le même que sur Netlify, sinon les liens « Payer » déjà envoyés ne marchent plus |

### Facultatives (recopier seulement si elles existent sur Netlify)

`PAYMENT_FEE_MODE`, `PAYMENT_SESSION_MINUTES`, `BOOKING_HOLD_MINUTES`, `ORDER_HOLD_MINUTES`,
`DELIVERY_FEE_FCFA`, `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL`

`SUPABASE_SECRET_KEY` figure dans `.env.example` mais le site ne l'utilise pas : inutile de l'ajouter.
`NODE_VERSION` (dans `netlify.toml`) est remplacée par le réglage « Node.js Version ».

### Attention aux valeurs masquées

Netlify **n'affiche plus** les variables enregistrées comme « secret ». Il faut donc les reprendre à la source :

- votre fichier `.env.local` sur l'ordinateur (vérifier que ce sont bien les valeurs de production) ;
- le tableau de bord Supabase (adresses de la base et clé publique) ;
- le tableau de bord SasPay pour la clé API.

Le secret du webhook SasPay n'est affiché qu'**une seule fois**. Si vous devez en créer un nouveau, il faut le
mettre à jour **sur Netlify et sur Vercel**, sinon les paiements ne sont plus confirmés.

Ne jamais envoyer ces valeurs par message ni les écrire dans un fichier du dépôt.

## 3. Mettre le code sur GitHub

La préparation est sur la branche `preparation-vercel`. Pour la mettre sur `main` :

```bash
git switch main
git merge preparation-vercel
git push
```

Ce `git push` relance aussi une construction sur Netlify (elle consomme des crédits). Le site Netlify reste le
même : Netlify ignore `vercel.json`.

## 4. Importer le dépôt dans Vercel

1. Aller sur [vercel.com](https://vercel.com) et se connecter avec GitHub.
2. Choisir l'offre Pro.
3. **Add New → Project**, puis importer `sport-roller-pub-marketing` (autoriser l'accès au dépôt si demandé).
4. Vérifier les réglages du §1.
5. Ajouter les variables du §2 **avant** de lancer le déploiement.
6. Pour le premier essai, **laisser `PAYMENT_PROVIDER` vide** : le paiement est désactivé, aucun risque d'argent réel.
7. Cliquer sur **Deploy**.
8. Noter l'adresse obtenue (`https://….vercel.app`), la mettre dans `NEXT_PUBLIC_SITE_URL`, puis **redéployer**
   (Deployments → ⋯ → Redeploy). Toute modification d'une variable demande un redéploiement.

### À tester sur l'adresse `.vercel.app`

- [ ] Accueil, pages PUB, roller, boutique, quelques pages `/zones/…`, sur téléphone
- [ ] Images et vidéos affichées
- [ ] Connexion, espace client, `/admin` (refusé à un compte client)
- [ ] Une demande de devis (puis l'annuler dans l'admin)
- [ ] `…/api/webhooks/paiement` ouvert dans le navigateur : doit répondre `method_not_allowed`

## 5. Webhook SasPay

Chemin (inchangé) : `/api/webhooks/paiement`
Événements : `transaction.success`, `transaction.failed`, `transaction.cancelled`

| Moment | URL à déclarer chez SasPay |
|---|---|
| Aujourd'hui (Netlify) | à vérifier dans SasPay → Développeur → Webhooks (normalement `https://sport-roller-pub-marketing.netlify.app/api/webhooks/paiement`) |
| Pendant l'essai Vercel | voir `VERIFICATION-VERCEL.md` §2 |
| Après la bascule du domaine | `https://sportrollerpub.com/api/webhooks/paiement` |

Utiliser exactement cette adresse, **sans `www`** : un webhook ne suit pas les redirections.

Un essai de paiement lancé depuis Vercel avant ce changement serait confirmé par Netlify (même base) : il ne
prouverait pas que le webhook Vercel fonctionne. Après la bascule : réactiver `PAYMENT_PROVIDER=saspay`,
redéployer, mettre à jour l'URL chez SasPay, puis faire **un paiement réel au plus petit montant** et vérifier
que la commande passe à « payée ».

## 6. Basculer le domaine (DNS chez LWS)

**Seulement après avoir testé l'adresse `.vercel.app`.**

1. Dans Vercel : **Settings → Domains**, ajouter `sportrollerpub.com` (principal) et `www.sportrollerpub.com`
   (redirigé vers le principal).
2. Vercel affiche les valeurs exactes à saisir : **ce sont elles qui font foi**.
3. Chez LWS, ouvrir la zone DNS de `sportrollerpub.com` et faire une capture d'écran avant de modifier.

| Nom | Type | Valeur actuelle (à garder pour revenir en arrière) | Nouvelle valeur |
|---|---|---|---|
| `@` | A | `91.216.107.201` | adresse affichée par Vercel (souvent `76.76.21.21`) |
| `@` | AAAA | `2a00:7ee0:1:0:3:2811:0:8c1` | **supprimer** |
| `www` | CNAME | `sportrollerpub.com` | cible affichée par Vercel (`….vercel-dns-….com`) |

### Ne pas toucher (emails)

| Nom | Type | Valeur |
|---|---|---|
| `@` | MX | `10 mail.sportrollerpub.com` |
| `mail` | A | `213.255.195.66` |
| `smtp`, `imap`, `pop` | CNAME | `mail.sportrollerpub.com` |
| `@` | TXT | `v=spf1 mx:sportrollerpub.com a:mail.sportrollerpub.com a:mailphp.lws-hosting.com -all` |
| `_dmarc` | TXT | `v=DMARC1; p=quarantine;` |

Ne pas changer les serveurs DNS (`ns21` à `ns24.lwsdns.com`).

`ftp.sportrollerpub.com` pointe vers `@` : il suivra le site vers Vercel. Si vous utilisez le FTP de LWS,
remplacer son CNAME par un enregistrement A vers `91.216.107.201`.

### Après la bascule (quelques minutes à quelques heures)

1. Vercel indique « Valid Configuration » et le cadenas HTTPS apparaît.
2. `NEXT_PUBLIC_SITE_URL` = `https://sportrollerpub.com`, puis redéployer.
3. Supabase → **Authentication → URL Configuration** : Site URL `https://sportrollerpub.com`
   (ajouter aussi `https://sportrollerpub.com/**` aux Redirect URLs).
4. Mettre à jour le webhook SasPay (§5) et faire le paiement d'essai.
5. Garder Netlify quelques jours en secours. Pour revenir en arrière : remettre l'ancienne URL de webhook chez
   SasPay et, si besoin, les anciennes valeurs DNS (la page d'attente LWS reviendra).
