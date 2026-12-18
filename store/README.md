# Boutique finger sleeves

Site produit unique (Next.js 16, Tailwind 4, shadcn/ui).

## Lancer

```bash
npm install
npm run dev          # http://localhost:3000
```

## Vérifier

```bash
npx tsc --noEmit     # types
npm run lint         # ESLint
npm run build        # build de production
npm run test:e2e     # tests Playwright, ordinateur et mobile (lance son propre serveur sur le port 3100)
```

## Où modifier

- `lib/product.ts` : coloris, fabricants, packs, prix, vues et textes.
- `components/storefront.tsx` : section produit (choix, prix, ajout au panier) et comparatif.
- `components/product-viewer.tsx` : visionneuse (glisser, inclinaison, clavier, vignettes).
- `components/scroll-story.tsx` : histoire au défilement.
- `components/cart-provider.tsx`, `components/cart-sheet.tsx` : panier, gardé dans le navigateur.

Pour ajouter les vues détourées d'un coloris, déposer `public/images/sleeves/views/<coloris>-{face,dos,profil,paire,maille,porte}.webp` puis ajouter le coloris à `GENERATED` dans `lib/product.ts`.

Les préchoix passent par l'URL : `/?coloris=rose&fabricant=volt&pack=3`.

Le paiement n'est pas branché : le bouton du panier est désactivé.
