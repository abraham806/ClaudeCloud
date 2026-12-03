# Banc d'essai de l'extraction

But : mesurer, sur de **vraies** captures, quelle IA lit le mieux les fins de partie, et ajuster le prompt.

## Lancer

```
npm run bench                                        (fournisseur factice, aucune clé)
npm run bench -- --providers mock,claude,gemini      (les 3)
npm run bench -- --providers claude --case tournoi-1-partie-2
npm run bench -- --providers claude:claude-sonnet-5-5,claude:claude-opus-5-5
npm run bench -- --providers claude --prompt v2      (essayer prompts/extraction-v2.md)
```

Les clés et noms de modèles se mettent dans `.env.local` (voir `.env.example`).
Le rapport est écrit dans `bench/reports/` (Markdown + JSON, non commités).

## Préparer un cas réel (une partie = un dossier)

```
bench/cases/private/tournoi-1-partie-1/     ← dans private/ : jamais envoyé sur GitHub
  capture-1.jpg   capture-2.jpg …           les 2 fenêtres de fin de partie (+ captures si la liste défile)
  roster.json                               équipes et joueurs tels qu'inscrits (pseudos approximatifs acceptés)
  expected.json                             le vrai résultat de la partie
  case.json                                 nom du tournoi, n° de partie, mode, joueurs par équipe
```

Les captures sont envoyées à l'IA dans l'ordre alphabétique des noms de fichiers.

`roster.json` :

```json
[
  {
    "id": "t_lions",
    "name": "Lions de Mbao",
    "players": [
      { "id": "p_boss", "displayName": "꧁ᴮᴼˢˢ亗Ndiaye꧂", "aliases": ["BOSS Ndiaye"], "isSub": false }
    ]
  }
]
```

`expected.json` (le pseudo **exact** vu en jeu, caractère par caractère ; `player_id: null` pour un joueur absent du roster) :

```json
{
  "teams": [
    {
      "team_id": "t_lions",
      "placement": 1,
      "players": [{ "name": "꧁ᴮᴼˢˢ亗Ndiaye꧂", "player_id": "p_boss", "kills": 6 }]
    }
  ]
}
```

`case.json` :

```json
{ "tournamentName": "Coupe de Dakar", "matchNumber": 1, "mode": "squad", "teamSize": 4 }
```

Il n'est pas nécessaire de lister les 25 équipes d'une partie dans `expected.json` : seules les équipes listées sont notées. Les lignes lues en plus sont comptées à part (« Lignes en trop »).

## Ce que mesure le rapport

| Mesure | Sens |
| --- | --- |
| Places exactes | place de l'équipe dans la partie |
| Kills exacts | éliminations par joueur |
| Équipes reconnues (app) | l'équipe retrouvée par `src/core` (vote des coéquipiers) |
| Équipes proposées par l'IA justes | l'avis de l'IA seule, pour comparaison |
| Pseudos exacts | égalité caractère par caractère avec le pseudo attendu |
| Similarité moyenne | proximité caractère par caractère (même partielle) |
| Joueurs bien rattachés (app) | le bon joueur du roster (ou « aucun » pour un inconnu) |
| Temps, coût | par partie ; coût estimé avec `bench/pricing.json` |

Le cas `exemple-invente` sert seulement à vérifier que le script marche : sa capture est fausse.
