# Agence Deveth

Une agence de développement web composée de 14 agents Claude Code.

## Lui confier un dossier

```
/deveth Voici le dossier de mon client : …
```

L'agence choisit les postes utiles et demande une validation à trois moments : la proposition, la maquette, la mise en ligne. Pour reprendre un dossier : `/deveth reprends <nom>`.

## Équipe

```
Direction : l'utilisateur + la conversation principale (/deveth)
├── Pilotage    Cheikh Diop (chef de projet) · Aminata Sow (commerciale)
├── Design      Fatou Ndiaye (UX) · Ousmane Fall (direction artistique)
├── Contenu     Mariama Ba (rédaction) · Ibrahima Sarr (SEO et analytics)
├── Technique   Mamadou Gueye (lead dev) · Awa Diallo (front-end) · Moussa Cissé (back-end)
│               Khady Faye (mobile) · Abdoulaye Mbaye (DevOps)
└── Qualité     Ndeye Thiam (tests) · Modou Seck (sécurité)
                Aïssatou Diouf (performance et accessibilité)
```

## Organisation

- `.claude/agents/` : la fiche de chaque poste
- `.claude/skills/` : les compétences ; `deveth` est le mode d'emploi de l'agence
- `agence/tarifs.md` : la grille tarifaire
- `agence/modeles/` : brief, proposition, rapport de contrôle, livraison
- `clients/` : les dossiers, chacun dans son dépôt **privé** `deveth-<client>` ; exclus de ce dépôt, qui est public
- `skills-lock.json` : l'origine et la version des skills installés
