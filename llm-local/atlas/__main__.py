"""Point d'entrée : `python -m atlas` (ou atlas.bat / atlas.sh)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from . import __version__
from .agent import FICHIER_MEMOIRE, Agent
from .config import charger_config, normaliser_hote
from .ollama import ClientOllama, OllamaErreur
from .tools import Contexte
from .ui import Interface

AIDE = """Commandes :
  /aide                 affiche cette aide
  /quitter              quitte Atlas (ou Ctrl+D / Ctrl+Z puis Entrée)
  /nouveau              nouvelle conversation (efface la mémoire de travail)
  /modele [nom]         affiche ou change le modèle utilisé
  /modeles              liste les modèles installés dans Ollama
  /auto                 active/désactive l'approbation automatique des actions
  /reflexion [on|off]   active/désactive la réflexion (modèles compatibles, plus lent)
  /contexte             montre l'occupation de la mémoire de travail
  /compacter            résume la conversation pour libérer de la mémoire
  /init                 analyse le projet et crée ATLAS.md (mémoire du projet)

Astuces :
  - Ctrl+C pendant une réponse l'interrompt.
  - Termine une ligne par \\ pour continuer sur la ligne suivante,
    ou entoure un long texte collé par deux lignes contenant seulement \"\"\"."""

PROMPT_INIT = (
    "Explore ce projet (structure, langages, dépendances, commandes pour le lancer et le tester), "
    f"puis crée à la racine un fichier {FICHIER_MEMOIRE} qui le résume en 30 lignes maximum : "
    "à quoi il sert, organisation des dossiers, commandes utiles, conventions. "
    "Ce fichier te servira de mémoire lors des prochaines sessions."
)


def analyser_arguments(argv=None):
    p = argparse.ArgumentParser(prog="atlas", description="Atlas, un assistant IA local (via Ollama).")
    p.add_argument("-m", "--modele", help="modèle Ollama à utiliser (par défaut : celui de config.json)")
    p.add_argument("-d", "--dossier", help="dossier de travail (par défaut : le dossier courant)")
    p.add_argument("-p", "--prompt", help="pose une seule question puis quitte")
    p.add_argument("--auto", action="store_true", help="approuve automatiquement les actions (prudence)")
    p.add_argument("--hote", help="adresse d'Ollama (par défaut http://127.0.0.1:11434)")
    p.add_argument("--num-ctx", type=int, help="taille de la mémoire de travail en tokens")
    p.add_argument("--reflexion", choices=["on", "off", "low", "medium", "high"],
                   help="active la réflexion des modèles compatibles")
    p.add_argument("--version", action="version", version=f"Atlas {__version__}")
    return p.parse_args(argv)


def valeur_reflexion(texte: str):
    return {"on": True, "off": False}.get(texte, texte)


def traiter_commande(ligne: str, agent: Agent, ui: Interface):
    """Renvoie "quitter" pour sortir, sinon None. Peut renvoyer ("demande", texte)."""
    morceaux = ligne.strip().split(maxsplit=1)
    cmd = morceaux[0].lower()
    arg = morceaux[1].strip() if len(morceaux) > 1 else ""
    cfg = agent.cfg

    if cmd in ("/quitter", "/q", "/exit", "/quit"):
        return "quitter"
    if cmd in ("/aide", "/help", "/?"):
        print(AIDE)
    elif cmd in ("/nouveau", "/reset", "/clear"):
        agent.reinitialiser()
        ui.succes("Nouvelle conversation.")
    elif cmd == "/modele":
        if not arg:
            ui.info(f"Modèle actuel : {cfg.modele}")
        else:
            try:
                for note in agent.changer_modele(arg):
                    ui.avertissement(note)
                ui.succes(f"Modèle : {cfg.modele}")
            except OllamaErreur as e:
                ui.erreur(str(e))
    elif cmd == "/modeles":
        try:
            for nom in agent.client.modeles():
                print(("* " if nom.split(":")[0] == cfg.modele.split(":")[0] else "  ") + nom)
        except OllamaErreur as e:
            ui.erreur(str(e))
    elif cmd == "/auto":
        cfg.auto = not cfg.auto
        if cfg.auto:
            ui.avertissement("Approbation automatique ACTIVÉE : Atlas écrira et lancera des commandes sans demander.")
        else:
            ui.succes("Approbation automatique désactivée : Atlas demandera avant chaque action.")
    elif cmd == "/reflexion":
        if not agent.supporte_reflexion:
            ui.avertissement("Ce modèle ne sait pas réfléchir avant de répondre (ou Ollama ne le signale pas).")
        if arg:
            cfg.reflexion = valeur_reflexion(arg.lower())
        else:
            cfg.reflexion = not bool(cfg.reflexion)
        ui.info(f"Réflexion : {cfg.reflexion}")
    elif cmd == "/contexte":
        estime = max(agent.contexte_utilise, agent.taille_estimee())
        ui.info(f"Mémoire de travail : ~{estime} / {cfg.num_ctx} tokens, {len(agent.messages)} messages.")
    elif cmd == "/compacter":
        agent._debut_tour = len(agent.messages)
        if agent.compacter():
            ui.succes("Conversation résumée.")
        else:
            ui.info("Rien à résumer.")
    elif cmd == "/init":
        return ("demande", PROMPT_INIT)
    else:
        ui.erreur(f"Commande inconnue : {cmd}. Tape /aide.")
    return None


def main(argv=None) -> int:
    args = analyser_arguments(argv)
    cfg = charger_config()
    if args.modele:
        cfg.modele = args.modele
    if args.hote:
        cfg.hote = normaliser_hote(args.hote)
    if args.num_ctx:
        cfg.num_ctx = args.num_ctx
    if args.auto:
        cfg.auto = True
    if args.reflexion:
        cfg.reflexion = valeur_reflexion(args.reflexion)

    ui = Interface()
    dossier = Path(args.dossier).expanduser() if args.dossier else Path.cwd()
    if not dossier.is_dir():
        ui.erreur(f"Le dossier {dossier} n'existe pas.")
        return 1

    client = ClientOllama(cfg.hote)
    agent = Agent(cfg, client, Contexte(dossier, cfg.delai_commande), ui)
    try:
        version = client.version()
        notes = agent.preparer()
    except OllamaErreur as e:
        ui.erreur(str(e))
        return 1

    if args.prompt:
        try:
            agent.tour(args.prompt)
        except OllamaErreur as e:
            ui.erreur(f"Erreur d'Ollama : {e}")
            return 1
        return 0

    ui.banniere(cfg.modele, str(agent.ctx.dossier), version, notes)
    if cfg.auto:
        ui.avertissement("  Mode automatique actif : les actions ne demandent pas d'accord.\n")

    while True:
        try:
            ligne = ui.lire_entree()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not ligne.strip():
            continue
        if ligne.strip().startswith("/"):
            resultat = traiter_commande(ligne, agent, ui)
            if resultat == "quitter":
                break
            if not (isinstance(resultat, tuple) and resultat[0] == "demande"):
                continue
            ligne = resultat[1]
        try:
            agent.tour(ligne)
        except OllamaErreur as e:
            ui.erreur(f"Erreur d'Ollama : {e}")
        except KeyboardInterrupt:
            ui.avertissement("\n  [interrompu]")
        print()
    ui.info("À bientôt !")
    return 0


if __name__ == "__main__":
    sys.exit(main())
