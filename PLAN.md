# PLAN.md — Plan d'attaque

Lire d'abord `CLAUDE.md` (règles d'or). Travailler phase par phase et s'arrêter à la fin de chacune pour faire valider.

---

## Vue d'ensemble du flux

```
Créer le tournoi (barème, nb de parties, mode)
  → Équipes + joueurs (remplaçants inclus, pseudos approximatifs acceptés)
  → Pour chaque partie : envoyer les captures (les 2 fenêtres, plusieurs captures si la liste défile)
      → Extraction IA (lecture brute en JSON)
      → Validation Zod + contrôles de cohérence
      → Rattachement des pseudos aux équipes (src/core/matching)
      → Écran de vérification (l'organisateur confirme / corrige)
      → Enregistrement
  → Classement cumulé recalculé automatiquement
  → Affiche PNG
```

---

## Le système de pseudos (version revue)

Problème réel : les joueurs changent de pseudo entre l'inscription et le tournoi, et des remplaçants arrivent au dernier moment. On ne peut ni imposer un pseudo, ni exclure quelqu'un pour ça.

Principes :
1. **Le roster est une aide, pas une contrainte.** À l'inscription on saisit les pseudos tels qu'on les connaît, même approximatifs. On peut ajouter des remplaçants (nombre configurable, 2 par défaut) et modifier l'équipe entre deux parties.
2. **Le pseudo du jour fait foi.** C'est le pseudo vu en jeu (lu par l'IA, puis validé par l'organisateur) qui va sur l'affiche. Option du tournoi : afficher plutôt le pseudo d'inscription.
3. **L'équipe se reconnaît par ses coéquipiers.** Si l'IA reconnaît 2 ou 3 joueurs d'un groupe, l'équipe est identifiée. Le pseudo inconnu du groupe est alors proposé comme « nouveau pseudo de X ? » ou « remplaçant de l'équipe Y ? », à confirmer en un geste.
4. **Pseudo totalement inconnu** (équipe non identifiée) : l'organisateur choisit l'équipe dans une liste. Seul ce cas bloque la validation de la partie.
5. **Chaque pseudo validé devient un alias** du joueur : l'app reconnaît de mieux en mieux les joueurs d'un tournoi à l'autre.
6. **Corriger les caractères bizarres sans les taper** : dans l'écran de vérification, champ « coller le pseudo exact » (le joueur l'envoie par WhatsApp), et suggestion du pseudo exact déjà connu quand la lecture contient « � » ou une confiance faible.
7. Plus tard (phase 6) : lien d'équipe où le capitaine met à jour lui-même ses joueurs et pseudos avant le tournoi.

---

## Phase 0 — Mise en place

- Projet Next.js (App Router) + TypeScript strict + Tailwind, ESLint, Prettier, Vitest.
- Structure :
  ```
  src/core/          # TypeScript pur : types, barème, classement, matching, validation
  src/server/        # appels IA (providers), accès Supabase
  src/app/           # pages Next.js
  src/components/
  prompts/           # prompts d'extraction versionnés
  bench/cases/       # cas de test réels (captures + résultat attendu)
  scripts/           # banc d'essai, outils
  ```
- `.env.example` : `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `EXTRACTION_PROVIDER`, `EXTRACTION_MODEL`, variables Supabase.
- `git init`, `.gitignore` (inclure `.env*.local`, `bench/cases/**/private`).

**Terminé quand** : `npm run dev`, `npm test`, `npm run lint` marchent sous Windows.

---

## Phase 1 — Le cœur logique (`src/core`, sans interface)

### 1.1 Types et schémas (Zod)
- `Tournament` : nom, date, mode (`solo` | `duo` | `squad`), `teamSize`, `maxSubs`, `matchCount` (3 ou 5, libre), `scoring`, `posterNameSource` (`ingame` | `registered`).
- `Scoring` : table de points par place (plages possibles, ex. 11–14 → 1), points par kill, liste ordonnée de critères de départage.
- `Team`, `Player` (`displayName`, `aliases[]`, `isSub`, `uid?`).
- `ExtractionResult` : schéma exact de la réponse IA (voir `prompts/extraction-v1.md`).
- `MatchResult` validé : par équipe la place, par joueur `rawName`, `playerId | null`, `nameOnPoster`, `kills`.

### 1.2 Barème et classement
- Préréglage par défaut (exemple courant, modifiable) : 1er 15, 2e 12, 3e 10, 4e 8, 5e 7, 6e 6, 7e 5, 8e 4, 9e 3, 10e 2, 11e à 14e 1, au-delà 0 ; 1 point par kill.
- `computeMatchPoints(matchResult, scoring)` et `computeStandings(tournament, matchResults[])`.
- Départage par défaut, dans l'ordre : total de points → nombre de victoires (1ère place) → total de kills → meilleure place sur une partie → place à la dernière partie.
- Sortie du classement : rang, équipe, points de place, points de kills, total, détail par partie, kills par joueur, MVP (plus de kills sur le tournoi).

### 1.3 Matching des pseudos
- `normalizeName(s)` : NFKC (transforme 𝓐, ᴬ, Ａ en A…), table de caractères qui se ressemblent (style Unicode UTS #39 : cyrillique « а » → « a », etc.), minuscules, suppression des symboles décoratifs → une « forme de base ». Garder aussi la chaîne d'origine.
- `matchName(rawName, roster)` → candidats triés avec un score : égalité exacte > égalité de forme de base > similarité (Jaro-Winkler ou Levenshtein normalisé) sur le pseudo et sur tous les alias. Seuils configurables.
- `resolveTeams(extraction, roster)` : vote des joueurs reconnus pour identifier l'équipe de chaque groupe ; conflit (deux équipes dans un même groupe) → signalé ; pseudo inconnu dans une équipe identifiée → proposition « nouveau pseudo » ou « remplaçant ».
- `learnAliases(validatedMatch, roster)` : ajoute les pseudos validés en alias.

### 1.4 Validation de l'extraction
- `validateExtraction(result, tournament)` → liste d'erreurs bloquantes et d'avertissements : places en double, kills null, équipe trop grande, total kills ≠ total affiché, lignes en double venant de deux captures (dédoublonnage).

### Tests (Vitest) — cas obligatoires
- Égalités à plusieurs niveaux ; tournoi en 5 parties ; mode solo.
- Équipe absente d'une partie (0 point) ; équipe qui joue avec un remplaçant.
- Joueur qui a changé de pseudo (reconnu via ses coéquipiers).
- Pseudos difficiles en fixtures : `꧁ᴮᴼˢˢ亗Ndiaye꧂`, `𝕏_𝓡𝓪𝓹𝓽𝓸𝓻`, `ツＳＥＮ★`, `乂Ғ尺乂`, `ᴳᵒᵈ×Killer`, `Lion🔥221`, plus des sosies cyrilliques.
- Lecture partielle avec « � ».

**Terminé quand** : tous les tests passent et je peux lire un petit rapport de couverture des cas ci-dessus.

---

## Phase 2 — Banc d'essai de l'extraction (script, sans interface)

But : choisir l'IA et ajuster le prompt sur de **vraies** captures avant de construire l'interface.

- Interface `ExtractionProvider { extract(images, roster, context): Promise<ExtractionResult> }` dans `src/server/extraction/`, avec une implémentation Claude et une Gemini. Réponse JSON forcée (structured output / tool use selon l'API), puis validation Zod.
- Le prompt est lu depuis `prompts/extraction-v1.md` (SYSTEM + template USER).
- `scripts/bench.ts` : pour chaque dossier `bench/cases/<nom>/` (captures + `roster.json` + `expected.json`), appelle chaque provider, compare au résultat attendu, et produit un rapport : exactitude des places, des kills, des équipes reconnues, des pseudos (exactitude caractère par caractère), temps et coût estimé par partie.
- Construire d'abord avec un provider factice (mock) et un cas inventé pour que le script tourne sans clé.

**À me demander à ce moment-là** :
- Les captures réelles de 2 ou 3 tournois (les 2 fenêtres de chaque partie).
- Le classement final validé de ces tournois (pour écrire `expected.json`) et le barème utilisé.
- Les clés API (je les mettrai moi-même dans `.env.local`).

**Terminé quand** : le rapport compare les providers sur les vrais cas et on a choisi un modèle + une version du prompt.

---

## Phase 3 — MVP web

Web pour PC d'abord (décision du 2026-12-03), en français. Demander avant de créer le projet Supabase. Avant de dessiner les écrans, s'inspirer des tendances d'interface d'apps comparables (Mobbin, 21st.dev).

### Base de données (Supabase)
- `tournaments` (owner_id, nom, date, mode, team_size, max_subs, match_count, scoring jsonb, poster_name_source, status)
- `teams` (tournament_id, nom, tag, logo_url)
- `players` (team_id, display_name, aliases text[], is_sub, uid)
- `matches` (tournament_id, numéro, status : `pending` | `extracted` | `validated`, chemins des captures)
- `extractions` (match_id, provider, modèle, prompt_version, raw_json, created_at) — on garde tout pour déboguer
- `match_team_results` (match_id, team_id, placement)
- `match_player_results` (match_id, team_id, player_id nullable, raw_name, name_on_poster, kills, confidence)
- RLS : chaque organisateur ne voit que ses tournois.

### Écrans
1. Connexion organisateur.
2. Liste des tournois + création (barème : préréglage ou personnalisé).
3. Équipes : ajout rapide (coller une liste « Équipe : pseudo1, pseudo2… »), remplaçants, logo.
4. Partie n : envoi des captures → extraction → **écran de vérification** :
   - une carte par équipe, triée par place ;
   - code couleur : vert (sûr), orange (à confirmer), rouge (bloquant) ;
   - actions en un geste : confirmer le rattachement, « nouveau pseudo de… », « remplaçant de… », choisir l'équipe, coller le pseudo exact, corriger un kill ou une place ;
   - aperçu des captures à côté (zoom) pour vérifier ;
   - bouton « Valider la partie », actif seulement sans erreur bloquante.
5. Classement en direct après chaque partie validée.
6. Affiche (phase 4).

**Terminé quand** : je peux faire un tournoi complet de 3 parties sur mon PC avec de vraies captures.

---

## Phase 4 — Affiche v0

- Un gabarit simple et sobre, en composant React, formats 1080×1350 et 1080×1920.
- Contenu : nom du tournoi, date, top équipes (rang, nom, points de place, kills, total), MVP. Option : détail par partie.
- Export PNG. Comparer deux approches (rendu serveur type Satori, ou capture du DOM côté client) et choisir celle qui gère le mieux les polices de secours.
- **Polices de secours obligatoires** pour éviter les carrés vides : Noto Sans, Noto Sans Symbols 2, Noto Sans Math, Noto Sans JP/SC (caractères chinois/japonais comme 亗), Noto Color Emoji. Tester avec toutes les fixtures de pseudos difficiles.
- Le vrai design de l'affiche sera fait plus tard avec moi : structurer le code pour pouvoir ajouter des gabarits facilement.

---

## Phase 5 — Test réel

- Déployer sur Vercel (me demander avant).
- Faire tourner 2 ou 3 vrais tournois de la communauté.
- Noter : temps gagné, erreurs d'extraction, corrections manuelles les plus fréquentes → ajuster le prompt (`extraction-v2.md`) et l'écran de vérification.

---

## Phase 6 — Plus tard

- App iOS + Android avec Expo, en réutilisant `src/core` (passer en monorepo à ce moment-là). Compilation iOS en ligne avec EAS Build, car je suis sous Windows.
- Lien d'équipe : le capitaine gère lui-même ses joueurs, pseudos et remplaçants.
- Gestion complète du tournoi : inscriptions, ID et mot de passe du salon, check-in, annonces, historique des joueurs.
