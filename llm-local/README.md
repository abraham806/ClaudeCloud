# Atlas : ton assistant IA local

Atlas est un assistant comme Claude Code, mais qui tourne **entièrement sur ton ordinateur** :
pas d'internet nécessaire après l'installation, pas d'abonnement, et tes fichiers ne quittent jamais ta machine.

Il est fait de deux parties :

```
Toi ──► Atlas (programme Python, ce dossier) ──► Ollama + ton modèle « atlas »
           ▲                                          │
           │      « je veux lire calcul.py »           │
           └──── Atlas exécute l'outil et renvoie ◄───┘
                 le résultat au modèle, qui continue
```

- **Le modèle** (le « cerveau ») est un modèle open source (Qwen3) que l'installateur télécharge
  et personnalise sous le nom **atlas** (sa personnalité est dans le fichier `Modelfile`).
- **L'agent** (ce dossier) donne des **outils** au modèle : lire, créer et modifier des fichiers,
  chercher dans un projet, lancer des commandes. Il te demande ton accord avant chaque action risquée.

## Ce qu'il te faut

- Windows 10/11, macOS ou Linux
- Au moins 8 Go de RAM (16 Go conseillés), plus une carte graphique NVIDIA si possible
- Entre 3 et 10 Go d'espace disque libre, selon le modèle
- Une connexion internet **uniquement pendant l'installation**, pour télécharger Python, Ollama et le modèle

## Installation sous Windows (3 étapes)

1. **Récupérer ce dossier** : sur GitHub, ouvre le dépôt, choisis la branche `claude/focused-sagan-0n4ojw`,
   clique sur **Code → Download ZIP**, puis décompresse le ZIP et ouvre le dossier `llm-local`.
   Si tu as Git :
   ```
   git clone -b claude/focused-sagan-0n4ojw https://github.com/abraham806/ClaudeCloud.git
   cd ClaudeCloud\llm-local
   ```
2. **(Facultatif) Double-clique sur `verifier_machine.bat`** : il affiche le modèle exact de ton PC,
   son processeur (et son année), ta RAM, ta carte graphique, et le modèle d'IA conseillé.
3. **Double-clique sur `installer.bat`**. Il :
   - installe Python et Ollama s'ils manquent (avec `winget`). Si Python vient d'être installé,
     relance `installer.bat` ;
   - analyse ta machine et te propose un modèle (appuie sur Entrée pour accepter) ;
   - télécharge le modèle (de 2 à 5 Go, plusieurs minutes) ;
   - crée **ton modèle « atlas »** et fait un premier essai.

Si Windows affiche « Windows a protégé votre ordinateur », clique sur *Informations complémentaires → Exécuter quand même*
(ces fichiers sont de simples scripts texte : tu peux les ouvrir avec le Bloc-notes pour les lire).

Sous **macOS / Linux** : installe Ollama (https://ollama.com/download), puis lance `./installer.sh` et `./atlas.sh`.

## Utilisation

- **Double-clique sur `atlas.bat`** : Atlas travaille alors dans le dossier `llm-local`.
- **Pour travailler sur un projet**, ouvre un terminal et tape :
  ```
  chemin\vers\llm-local\atlas.bat --dossier C:\chemin\de\mon\projet
  ```
- **Pour discuter sans outils**, comme un ChatGPT local : `ollama run atlas`

### Idées de premiers tests

```
Bonjour ! Explique-moi en 3 phrases ce qu'est un LLM.
Crée un fichier jeu.py : un jeu où l'ordinateur choisit un nombre entre 1 et 100 et je dois le deviner.
Vérifie que jeu.py n'a pas d'erreur avec la commande : python -m py_compile jeu.py
Ajoute un compteur d'essais dans jeu.py.
Liste les fichiers de ce dossier et dis-moi à quoi sert chacun.
```

Avant chaque écriture de fichier ou commande, Atlas te montre ce qu'il va faire et te demande :
`[o]ui / [n]on / [t]oujours`. Les lectures et les recherches se font sans demander.

### Commandes

| Commande | Effet |
|---|---|
| `/aide` | liste des commandes |
| `/nouveau` | nouvelle conversation |
| `/modele qwen3:8b` | changer de modèle sans quitter |
| `/modeles` | modèles installés |
| `/auto` | approuver toutes les actions sans demander (prudence) |
| `/reflexion on` | le modèle réfléchit avant de répondre : plus intelligent, mais plus lent |
| `/contexte` | occupation de la mémoire de travail |
| `/compacter` | résumer la conversation pour libérer de la mémoire |
| `/init` | Atlas analyse le projet et écrit `ATLAS.md`, sa mémoire du projet |
| `/quitter` | sortir |

`Ctrl+C` interrompt une réponse. Pour coller un long texte, mets une ligne `"""` avant et une après.

## Choisir un autre modèle

| Mémoire de ta carte graphique | Modèle conseillé | Taille |
|---|---|---|
| pas de carte NVIDIA | `qwen3:4b` (lent) ou `qwen3:1.7b` | 1,4 à 2,6 Go |
| 4 Go (GTX 1650, 1050 Ti, RTX 3050...) | `qwen3:4b` | 2,6 Go |
| 6 à 8 Go (RTX 2060, 2070, 3060, 3070...) | `qwen3:8b` | 5,2 Go |
| 12 Go et plus | `qwen3:14b` | 9,3 Go |
| 24 Go et plus | `qwen3:30b` | 19 Go |

Pour essayer un modèle : `ollama pull qwen3:8b`, puis dans Atlas `/modele qwen3:8b`.
Pour en faire ton modèle par défaut, relance `installer.bat` (ou `installer.py --modele qwen3:8b`).
De nouveaux modèles sortent souvent : regarde https://ollama.com/library (filtre « tools »).
Atlas fonctionne avec n'importe quel modèle d'Ollama, mais ceux qui gèrent les « tools » sont bien plus fiables.

## Personnaliser ton modèle

Le fichier `Modelfile` (créé par l'installateur) est la recette de ton modèle :

```
FROM qwen3:8b             # le cerveau de base
PARAMETER num_ctx 8192    # taille de sa mémoire de travail
SYSTEM """Tu es Atlas...""" # sa personnalité
```

Modifie-le (par exemple pour lui donner un autre nom ou un autre style), puis recrée le modèle :
`ollama create atlas -f Modelfile`.

Les réglages de l'agent sont dans `config.json` : modèle, taille de la mémoire (`num_ctx`),
réflexion, délai des commandes, etc.

## Dépannage

- **« Impossible de joindre Ollama »** : lance l'application Ollama (menu Démarrer), puis réessaie.
- **Très lent** : prends un modèle plus petit (`qwen3:4b`). Vérifie aussi que ton pilote NVIDIA est à jour :
  la commande `ollama ps` doit afficher « GPU » et non « CPU ».
- **Le modèle n'utilise pas les outils, ou se répète** : c'est la limite des petits modèles.
  Reformule plus simplement, découpe la tâche, ou passe à un modèle plus gros.
- **Il oublie le début de la conversation** : sa mémoire de travail est limitée.
  Utilise `/nouveau` entre deux tâches différentes.
- **Lancer les tests du code d'Atlas** : `python -m unittest discover -s tests`

## Organisation du dossier

```
llm-local/
├── installer.bat / installer.sh   installation (Windows / macOS-Linux)
├── installer.py                   diagnostic + téléchargement + création du modèle « atlas »
├── atlas.bat / atlas.sh           lancer l'assistant
├── verifier_machine.py / .bat     diagnostic de la machine et recommandation
├── atlas/
│   ├── __main__.py   ligne de commande et commandes /...
│   ├── agent.py      la boucle agent : modèle ⇄ outils, mémoire, résumés
│   ├── tools.py      les outils : read_file, write_file, edit_file, list_dir, find_files, search, run_command
│   ├── ollama.py     client de l'API d'Ollama
│   ├── ui.py         affichage dans le terminal
│   └── config.py     réglages
└── tests/            tests automatiques (avec un faux serveur Ollama)
```

Tout est écrit en Python standard : aucune bibliothèque à installer.

## Pour aller plus loin

1. **RAG** : Atlas consulte tes propres documents (PDF, notes) pour répondre.
2. **Fine-tuning (LoRA)** : apprendre au modèle ton style ou ton domaine à partir de tes exemples.
3. **Interface web** façon ChatGPT, avec Open WebUI.
4. **Un mini-GPT entraîné de zéro**, pour comprendre comment un LLM apprend (projet pédagogique).
