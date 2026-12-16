# LeukCore

Gestion du stock pour les imprimeries : papier, encres, plaques et consommables suivis de la réception jusqu'à la presse.

- **Responsable de production** : tableau de bord (valeur du stock, gâche par machine et par dossier, commandes à passer), dossiers de fabrication, commandes fournisseurs, rapports, sauvegardes, administration.
- **Magasinier** : demandes de l'atelier (valider, préparer, remettre), réceptions, sorties, comptage tournant, nouveaux articles, étiquettes QR.
- **Conducteur** : tablette atelier avec code PIN. Il déclare ses sorties en scannant, même sans réseau : la tablette garde les demandes et les envoie au retour de la connexion.

Next.js 16 (App Router, Cache Components), React 19, Tailwind 4, Drizzle ORM sur PostgreSQL.

## Démarrer en local

Il faut Node 20.9 ou plus récent et PostgreSQL (testé avec la version 16).

```bash
npm install
cp .env.example .env.local      # puis remplir DATABASE_URL et AUTH_SECRET
npm run db:migrate              # crée les tables
npm run db:seed                 # imprimerie de démonstration
npm run dev                     # http://localhost:3000
```

Pour générer `AUTH_SECRET` :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### Comptes de démonstration

Adresse de connexion : `demo`.

| Rôle | Identifiant | Mot de passe ou code |
|---|---|---|
| Responsable de production | responsable@demo.leukcore.app | demo-responsable |
| Magasinier | magasin@demo.leukcore.app | demo-magasin |
| Comptabilité (lecture seule) | compta@demo.leukcore.app | demo-compta |
| Conducteur, presse offset 4 couleurs | code PIN | 1234 |
| Conducteur, presse offset 2 couleurs | code PIN | 5678 |
| Magasinier adjoint | code PIN | 2580 |

`npm run db:seed` remet l'imprimerie de démonstration à zéro. Les autres imprimeries ne sont pas touchées.

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Base PostgreSQL. Sur Supabase, la chaîne du pooler en mode transaction (port 6543). |
| `AUTH_SECRET` | Secret long et aléatoire. Il protège les codes PIN : le changer oblige à redonner tous les codes. |
| `CRON_SECRET` | Secret de la sauvegarde de nuit. Vercel Cron l'envoie tout seul. |
| `DB_POOL_MAX` | Facultatif. Connexions par instance, 5 par défaut. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Facultatif. Adresse affichée sur la page d'accueil. |

## Mise en ligne (Vercel et Supabase)

1. Créer un projet Supabase et copier la chaîne de connexion du pooler, mode transaction.
2. Lancer `npm run db:migrate` une fois avec cette `DATABASE_URL`.
3. Créer le projet Vercel avec `leukcore` comme dossier racine, puis ajouter `DATABASE_URL`, `AUTH_SECRET` et `CRON_SECRET`.
4. `vercel.json` programme la sauvegarde automatique chaque nuit à 23 h UTC (`/api/cron/sauvegarde`). Chaque imprimerie garde 90 jours de sauvegardes.

## Ce qui reste à brancher

- **Alertes et rapport hebdomadaire par WhatsApp, SMS ou e-mail** : les réglages sont enregistrés et les alertes s'affichent dans l'application, mais l'envoi demande un fournisseur payant (WhatsApp Business, SMS, e-mail).
- **Prix des offres** : à fixer dans `src/lib/offres.ts`. Tant qu'un prix vaut `null`, la page d'accueil affiche « Prix sur demande ».
- **Photos des produits** : elles demandent un stockage de fichiers, Supabase Storage par exemple.

## Commandes utiles

```bash
npm run typecheck   # vérification TypeScript
npm run lint        # ESLint
npm run build       # compilation de production
npm run db:generate # nouvelle migration après un changement de src/db/schema.ts
```
