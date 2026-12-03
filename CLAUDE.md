# CLAUDE.md — App résultats de tournois CODM Battle Royale

## Le projet
Application qui transforme les captures d'écran de fin de partie de Call of Duty: Mobile (mode Battle Royale, salon personnalisé, jusqu'à 100 joueurs) en **classement de tournoi** puis en **affiche de résultats**.
Un tournoi = une série de 3 parties (parfois 5). Il n'existe aucune API Activision pour CODM : la seule source de données, ce sont les captures.

- Version 1 : application web pour **PC** (décision du 2026-12-03 ; une version téléphone viendra plus tard).
- Plus tard : app iOS + Android (Expo) et gestion complète du tournoi.
- Le plan détaillé est dans `PLAN.md`. Le prompt d'extraction est dans `prompts/extraction-v1.md`.

## Règles d'or (ne jamais les enfreindre)
1. **L'IA lit, le code calcule.** L'IA ne fait que lire les captures. Points, totaux, classement et départage des égalités sont calculés par `src/core`, de façon déterministe et testée.
2. **Ne jamais faire confiance à la sortie de l'IA** sans validation Zod + contrôles de cohérence (places uniques, kills ≥ 0, taille d'équipe, totaux affichés).
3. **Pseudos : le roster aide, il n'oblige pas.** Les joueurs changent de pseudo et des remplaçants arrivent à la dernière minute. Un pseudo inconnu n'est jamais une erreur bloquante ni un motif d'exclusion : il se rattache à une équipe en un geste et devient un alias.
4. **Toujours conserver `raw_name`** (ce que l'IA a lu) à côté du pseudo validé. Ne jamais remplacer silencieusement une lecture par un pseudo du roster.
5. **Rien n'est publié sans validation humaine** : les lignes peu sûres sont surlignées et doivent être confirmées.
6. **Clés API uniquement côté serveur**, jamais dans le code client ni dans git. Variables dans `.env.local`, modèle documenté dans `.env.example`.
7. **`src/core` est du TypeScript pur** : aucun import de React, Next.js ou Supabase. Ce dossier sera réutilisé tel quel dans l'app Expo.

## Stack
- Next.js (App Router) + TypeScript strict + Tailwind CSS
- Supabase : Postgres, Storage (captures), Auth (organisateurs)
- Zod pour les schémas, Vitest pour les tests
- IA vision derrière une interface `ExtractionProvider` (au moins Claude et Gemini, pour comparer). Le nom du modèle vient d'une variable d'environnement : vérifier les noms de modèles actuels dans la doc officielle, ne jamais les inventer.
- Déploiement : Vercel

Avant d'installer un paquet, vérifier qu'il existe, qu'il est maintenu, et lire sa doc actuelle.

## Conventions
- Interface et messages pour l'utilisateur en **français**. Code, noms de variables et commits en anglais.
- L'utilisateur développe sous **Windows** : scripts npm multiplateformes (pas de commandes bash-only dans `package.json`).
- Chaque fonction de `src/core` a ses tests. `npm test` doit passer avant de dire qu'une étape est finie.
- Commits petits et clairs, une fonctionnalité à la fois.

## Comment travailler avec moi
- Réponds-moi en français, simplement.
- Avant de créer une ressource payante ou dans le cloud (projet Supabase, déploiement Vercel, clé API), demande-moi.
- À la fin de chaque phase de `PLAN.md` : arrête-toi, montre ce qui marche, ce qui reste, et ce dont tu as besoin de ma part.
- S'il te manque une ressource (captures réelles, barème, clé API, ancienne affiche), demande-la-moi précisément au lieu d'inventer.
