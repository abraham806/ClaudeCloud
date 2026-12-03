# Phase 1 — Rapport : le cœur logique (`src/core`)

`npm test` : **118 tests, tous verts**. `npm run test:coverage` : 100 % des lignes et des fonctions de `src/core`, 96 % des branches.

## Ce que contient `src/core`

| Fichier | Rôle |
| --- | --- |
| `schemas.ts` | Schémas Zod : `Tournament`, `Scoring`, `Team`, `Player`, `ExtractionResult` (format exact du prompt v1), `MatchResult` validé |
| `scoring.ts` | Barème par défaut (15-12-10-8-7-6-5-4-3-2, 11e–14e = 1, 1 pt/kill), `computeMatchPoints` |
| `standings.ts` | `computeStandings` : classement cumulé, départages, détail par partie, kills par joueur, MVP |
| `matching/normalize.ts` | `normalizeName` : forme de base d'un pseudo (NFKC + table de sosies + suppression des décorations) |
| `matching/similarity.ts` | Jaro-Winkler et Levenshtein normalisé, avec « � » comme joker |
| `matching/match-name.ts` | `matchName` : candidats triés (exact > même forme de base > ressemblance) |
| `matching/resolve-teams.ts` | `resolveTeams` : vote des coéquipiers, « nouveau pseudo de X ? », « remplaçant de Y ? », conflits, niveau vert/orange/rouge |
| `matching/learn-aliases.ts` | `learnAliases` : chaque pseudo validé devient un alias |
| `validation.ts` | `validateExtraction` : Zod + contrôles + fusion des lignes vues sur deux captures |

## Cas obligatoires du PLAN → tests

| Cas | Où c'est testé |
| --- | --- |
| Égalités à plusieurs niveaux | `standings.test.ts` › « tie-breakers, level by level » : points → victoires → kills → meilleure place → place à la dernière partie → égalité parfaite (rang partagé, rang suivant sauté) ; ordre des critères configurable |
| Tournoi en 5 parties | `standings.test.ts` › « handles a 5-match tournament given out of order » |
| Mode solo | `standings.test.ts` › « solo mode » ; `resolve-teams.test.ts` › « solo mode » |
| Équipe absente d'une partie (0 point) | `standings.test.ts` › « gives 0 point to a team absent… », « lists a team that played no match at all » |
| Équipe qui joue avec un remplaçant | `standings.test.ts` › « counts kills of registered and unregistered substitutes » ; `resolve-teams.test.ts` › « registered substitute… », « unknown name with nobody missing is proposed as substitute » |
| Joueur qui a changé de pseudo (reconnu via ses coéquipiers) | `resolve-teams.test.ts` › « player who changed name is recognized through teammates » ; `learn-aliases.test.ts` › « makes the next tournament recognize the new name exactly » |
| Pseudos difficiles `꧁ᴮᴼˢˢ亗Ndiaye꧂`, `𝕏_𝓡𝓪𝓹𝓽𝓸𝓻`, `ツＳＥＮ★`, `乂Ғ尺乂`, `ᴳᵒᵈ×Killer`, `Lion🔥221` | `normalize.test.ts` (forme de base de chacun), `match-name.test.ts` (lecture exacte et lecture « simple »), fixtures dans `src/core/fixtures` |
| Sosies cyrilliques | `normalize.test.ts` › « maps Cyrillic look-alikes » (`Кіllеr`, `МОUSSА`, `рор`) ; `match-name.test.ts` et `resolve-teams.test.ts` |
| Lecture partielle avec « � » | `match-name.test.ts` › « handles a partial reading with � » ; `resolve-teams.test.ts` › « reading with � is matched, flagged, and the exact known name is suggested » ; `validation.test.ts` (avertissement, fusion avec la lecture complète) ; `learn-aliases.test.ts` (jamais appris) |

## Règles d'or vérifiées par les tests

- **L'IA lit, le code calcule** : aucun calcul ne lit `displayed_points` ; le total affiché ne sert qu'au contrôle.
- **Ne jamais faire confiance à l'IA** : ses `matched_player_id` / `matched_team_id` sont ignorés pour la décision et une note signale tout désaccord (« never trusts the AI's ids »).
- **Le roster aide, il n'oblige pas** : un pseudo inconnu dans une équipe reconnue est orange (à confirmer), jamais rouge. Seul un groupe dont l'équipe n'est pas identifiée (ou en conflit) bloque.
- **`raw_name` conservé** : vérifié dans les tests de renommage et de lecture partielle.
- **`src/core` pur** : ESLint refuse tout import React / Next / Supabase dans ce dossier.

## Choix à valider

1. **Seuils de matching** (modifiables dans `matching/options.ts`) : reconnu ≥ 0,85 ; sûr (vert) ≥ 0,97 (exact ou même forme de base) ; « nouveau pseudo de X » ≥ 0,75 ; confiance IA < 0,7 → à confirmer. À recalibrer en phase 2 sur de vraies captures.
2. **Décorations** : `乂`, `亗`, `ツ`, `×`, `★`, `꧁꧂` et les emojis sont ignorés dans la forme de base (`乂Ғ尺乂` → `fr`). `尺` est lu comme R, `Ғ` comme F.
3. **Un seul inconnu et un seul titulaire manquant** dans une équipe reconnue → proposé comme « nouveau pseudo de ce titulaire ». L'organisateur peut basculer en « remplaçant » en un geste.
4. **Total des kills ≠ total affiché** : bloquant si l'équipe est complète, simple avertissement si des joueurs ne sont pas visibles.
5. **Même ligne vue sur deux captures avec des kills différents** : bloquant (l'organisateur tranche).
6. **MVP à égalité** : tous les ex æquo sont renvoyés.
7. **Signature** : `computeStandings(tournoi, équipes, parties)` (les équipes sont passées à part, comme en base).
8. **Mode solo** : un joueur qui a changé de pseudo ne peut pas être reconnu par ses coéquipiers → l'organisateur choisit (bloquant).
