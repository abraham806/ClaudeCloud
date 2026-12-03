# Résultats de tournoi CODM

Application web (mobile-first) qui transforme les captures d'écran de fin de partie de
Call of Duty: Mobile (Battle Royale) en classement de tournoi puis en affiche.

- Règles du projet : [`CLAUDE.md`](CLAUDE.md)
- Plan par phases : [`PLAN.md`](PLAN.md)
- Prompt d'extraction : [`prompts/extraction-v1.md`](prompts/extraction-v1.md)

## Démarrer (Windows, macOS ou Linux)

Prérequis : Node.js 22 ou plus récent.

```
npm install
copy .env.example .env.local   (sous macOS/Linux : cp .env.example .env.local)
npm run dev                    → http://localhost:3000
```

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | serveur de développement |
| `npm test` | tests Vitest |
| `npm run test:coverage` | tests + rapport de couverture |
| `npm run lint` | ESLint |
| `npm run typecheck` | vérification TypeScript |
| `npm run format` | formatage Prettier |
| `npm run bench` | banc d'essai de l'extraction IA (voir [`bench/README.md`](bench/README.md)) |

## Structure

```
src/core/      TypeScript pur : types, barème, classement, matching, validation
src/server/    appels IA (providers), accès Supabase
src/app/       pages Next.js
src/components/
prompts/       prompts d'extraction versionnés
bench/cases/   cas de test réels (captures + résultat attendu)
scripts/       banc d'essai, outils
sensi-codm/    ancienne page statique (générateur de sensibilité), indépendante
```
