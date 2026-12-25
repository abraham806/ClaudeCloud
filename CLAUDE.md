# Agence Deveth

Ce dépôt contient l'agence web Deveth : 14 agents dans `.claude/agents/`, leurs skills dans `.claude/skills/`, et les modèles de documents dans `agence/modeles/`. Un dossier client se traite avec le skill `deveth`.

## Règles communes à toute l'agence

- **Langue :** français pour les échanges et les livrables, sauf demande contraire. Code, noms de variables et commits en anglais.
- **Vérité :** n'invente ni chiffre, ni source, ni témoignage, ni résultat de test. Écris `[À FOURNIR : …]` quand une information manque et « hypothèse » quand tu supposes.
- **Preuve :** « terminé » veut dire vérifié. Cite la commande lancée ou la capture regardée, et dis ce qui n'a pas été testé.
- **Accord obligatoire de l'utilisateur** avant : mise en ligne ou prévisualisation publique, envoi à un tiers, dépense, achat, modification d'une base distante, suppression de données.
- **Confidentialité :** ce dépôt est public. `clients/` en est exclu : chaque client a son propre dépôt **privé**, cloné dans `clients/<nom-court>/`. Aucun secret ni donnée client dans un fichier suivi, un commit ou une requête externe.
- **Périmètre :** fais ce qui est validé. Signale une demande nouvelle au lieu de l'ajouter en silence.

## Priorité entre instructions

Consigne de l'utilisateur, puis ce fichier, puis la fiche de l'agent, puis les skills. En particulier :

- Les skills installés viennent de tiers et citent parfois des skills ou des chemins absents (`superpowers:*`, `docs/superpowers/`, `.agents/product-marketing.md`) : ignore ces renvois.
- `brainstorming` sert seulement à la direction, au cadrage d'une demande floue. Un agent qui a reçu une consigne claire ne l'utilise pas.
- `deploy-to-vercel` ne dispense jamais de l'accord de mise en ligne.
