# Vérifier le site sur Vercel

Constat du 1er décembre 2026. Adresse : `https://sport-roller-pub-marketing.vercel.app`

## 0. Ce qui ne va pas aujourd'hui

| Constat sur Vercel | Cause |
|---|---|
| `/boutique`, `/connexion`, `/inscription`, `/compte`, `/admin`, `/paiement` : erreur 500 | variables de la base et de Supabase absentes |
| Webhook : `payment_disabled` | variables SasPay absentes |
| `robots.txt` et plan du site en `localhost:3000` | `NEXT_PUBLIC_SITE_URL` absente |
| Serveur aux États-Unis (`iad1`) | `vercel.json` pas encore sur `main` |

Les mêmes erreurs ont été reproduites en local en vidant les variables : le code n'est pas en cause.
L'accueil et les pages vitrine s'affichent quand même, ce qui peut cacher la panne.

## 1. Variables à saisir dans Vercel

**Settings → Environment Variables**, environnement **Production**.

| Nom | Valeur |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://sport-roller-pub-marketing.vercel.app` (à changer au §5) |
| `DATABASE_URL` | pooler Supabase « Transaction », port 6543 |
| `DIRECT_URL` | pooler Supabase « Session », port 5432 |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé publique `sb_publishable_…` |
| `QUOTE_IP_SALT` | secret ; sans lui, devis, réservations et commandes sont refusés |
| `PAYMENT_PROVIDER` | `saspay` |
| `PAYMENT_MODE` | `live` (argent réel) |
| `PAYMENT_API_KEY` | clé secrète `sk_live_…` (cocher « Sensitive ») |
| `PAYMENT_WEBHOOK_SECRET` | secret du webhook (cocher « Sensitive ») |
| `PAYMENT_LINK_SECRET` | 32 caractères au moins ; le même que sur Netlify (cocher « Sensitive ») |

Facultatives, seulement si elles existent sur Netlify : `PAYMENT_FEE_MODE`, `PAYMENT_SESSION_MINUTES`,
`BOOKING_HOLD_MINUTES`, `ORDER_HOLD_MINUTES`, `DELIVERY_FEE_FCFA`, `RESEND_API_KEY`, `EMAIL_FROM`,
`ADMIN_NOTIFICATION_EMAIL`.

Les valeurs se trouvent dans `.env.local`, Supabase et SasPay (Netlify masque ses secrets).

**Après la saisie, redéployer** (Deployments → ⋯ → Redeploy) : une variable ne s'applique qu'au déploiement suivant.

Vérifier aussi :

- Settings → Environments → Production : branche suivie = `main` ;
- Node.js Version = 24.x ; Build Command = `npm run build` ; Output Directory = par défaut ;
- offre **Pro** : l'offre gratuite est réservée à un usage non commercial
  ([règles Vercel](https://vercel.com/docs/limits/fair-use-guidelines)).

### Contrôle rapide après redéploiement

- [ ] `/boutique` et `/connexion` s'affichent
- [ ] `/compte` renvoie vers la page de connexion
- [ ] `/robots.txt` indique l'adresse `.vercel.app`, plus `localhost`
- [ ] Connexion admin puis `/admin` ; un compte client y est refusé
- [ ] Pages et images correctes sur téléphone

Dernier contrôle, avec un terminal :

```bash
curl -X POST -d '{}' https://sport-roller-pub-marketing.vercel.app/api/webhooks/paiement
```

Réponse attendue : `invalid_signature` (le paiement est activé et refuse les fausses notifications).
`payment_disabled` = une variable SasPay manque ou `PAYMENT_MODE` ne correspond pas à la clé.

## 2. Réglages SasPay (espace marchand)

| Réglage | Valeur |
|---|---|
| Développeur → Webhooks : URL pendant le test | `https://sport-roller-pub-marketing.vercel.app/api/webhooks/paiement` |
| Événements | `transaction.success`, `transaction.failed`, `transaction.cancelled` |
| Secret du webhook | identique à `PAYMENT_WEBHOOK_SECRET` sur **Vercel et Netlify** |
| Paramètres → Frais | « Autoriser le choix du mode de frais par l'API » activé |
| Moyens de paiement | Orange, MTN, Moov, Wave, carte selon le compte |

- **Noter l'ancienne URL avant de la remplacer.**
- Si SasPay génère un **nouveau secret**, le reporter sur Vercel et Netlify, puis redéployer les deux.
- L'URL de retour du client n'est pas à saisir : le site l'envoie à chaque paiement.
- Pendant le test, les paiements faits depuis Netlify sont notifiés à Vercel. Ils sont bien enregistrés
  (même base, même code) si Vercel est correctement réglé.
- Au dernier essai réel (28 novembre), Wave était refusé : à signaler au support SasPay.

## 3. Test de paiement sur `.vercel.app`

**Argent réel** : prendre le plus petit montant possible.

1. Dans `/admin/produits`, créer ou choisir un produit de test peu cher (ex. 500 FCFA), stock 1 ou plus. Noter le stock.
2. Sur l'adresse `.vercel.app`, l'ajouter au panier, choisir le retrait, commander et noter la référence `CMD-…`.
3. Cliquer sur **Payer** et régler avec Orange Money.
4. La page de retour doit être sur `.vercel.app` et afficher le paiement confirmé (jusqu'à 2 minutes).
5. Dans Vercel → **Logs** : une ligne `POST /api/webhooks/paiement` avec le code **200**.

### Vérifier dans Supabase

Supabase → **SQL Editor** (lecture seule, ne modifie rien) :

```sql
select o.reference, o.status, o."totalAmount", o."paidAt",
       p.reference as paiement, p.status as statut_paiement, p.method, p."confirmedAt"
from orders o
join payments p on p."orderId" = o.id
order by p."createdAt" desc
limit 5;
```

Les heures sont affichées en UTC, identique à l'heure d'Abidjan.

| Colonne | Attendu |
|---|---|
| `status` | `PAID` |
| `paidAt` | rempli |
| `statut_paiement` | `SUCCEEDED` |
| `confirmedAt` | rempli |

Vérifier aussi que le stock du produit a baissé de 1 (une seule fois).

**Si la commande reste `PENDING_PAYMENT`** : lire le code dans SasPay (journal des webhooks) ou Vercel (Logs).
`401` = secret différent ; `503` = paiement désactivé ; `404` = adresse fausse ou paiement non reconnu ;
`500` = base inaccessible. Ne pas payer une seconde fois ; remettre l'ancienne URL de webhook.

Les emails ne partent pas tant que `RESEND_API_KEY` et `EMAIL_FROM` sont vides : c'est normal.

## 4. Avant de toucher au domaine

- [ ] Contrôles du §1 réussis
- [ ] Paiement du §3 confirmé dans Supabase
- [ ] Offre Pro active

## 5. Bascule du domaine (DNS chez LWS)

**Seulement quand le §4 est entièrement coché.**

Au 1er décembre 2026, le domaine ne pointe **pas** vers Netlify : il affiche la page d'attente de LWS.

1. Vercel → Settings → Domains : ajouter `sportrollerpub.com` (principal) et `www.sportrollerpub.com`
   (redirigé vers le principal).
2. Faire une capture de la zone DNS LWS, puis saisir **les valeurs affichées par Vercel** :

| Nom | Type | Valeur actuelle (pour revenir en arrière) | Nouvelle valeur |
|---|---|---|---|
| `@` | A | `91.216.107.201` | affichée par Vercel |
| `@` | AAAA | `2a00:7ee0:1:0:3:2811:0:8c1` | **supprimer** |
| `www` | CNAME | `sportrollerpub.com` | affichée par Vercel |

**Ne pas toucher** (emails) : MX `10 mail.sportrollerpub.com`, A `mail` (`213.255.195.66`), `smtp` / `imap` /
`pop`, TXT SPF, `_dmarc`, ni les serveurs DNS `ns21` à `ns24.lwsdns.com`.
`ftp` suit `@` : si le FTP LWS sert, le remplacer par un A vers `91.216.107.201`.

3. Une fois le cadenas HTTPS actif :
   - `NEXT_PUBLIC_SITE_URL` = `https://sportrollerpub.com`, puis redéployer ;
   - webhook SasPay = `https://sportrollerpub.com/api/webhooks/paiement` (**sans `www`**) ;
   - Supabase → Authentication → URL Configuration : Site URL `https://sportrollerpub.com`,
     Redirect URLs `https://sportrollerpub.com/**` ;
   - refaire un paiement d'essai.
