"""Installation d'Atlas : diagnostic, téléchargement du modèle, création de TON modèle "atlas".

Lancé automatiquement par installer.bat (Windows) ou installer.sh (macOS / Linux).
Options : --modele qwen3:8b   choisir le modèle de base sans question
          --oui               accepter la recommandation sans question
          --nom atlas         nom de ton modèle dans Ollama
"""

from __future__ import annotations

import argparse
import os
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))

import verifier_machine  # noqa: E402
from atlas.config import charger_config, sauver_config  # noqa: E402
from atlas.ollama import ClientOllama, OllamaErreur  # noqa: E402
from atlas.ui import Interface  # noqa: E402

MODELFILE = '''# Modelfile d'Atlas : la "recette" de TON modèle.
#  - FROM      : le modèle de base (le "cerveau" téléchargé)
#  - PARAMETER : ses réglages (num_ctx = taille de sa mémoire de travail, en tokens)
#  - SYSTEM    : sa personnalité, utilisée quand tu discutes avec `ollama run {nom}`
# Après une modification, recrée le modèle avec :  ollama create {nom} -f Modelfile

FROM {base}
PARAMETER num_ctx {num_ctx}

SYSTEM """Tu es Atlas, un assistant IA qui tourne en local, directement sur l'ordinateur de l'utilisateur, sans connexion à internet.
Tu réponds en français, de façon claire, précise et concise. Tu es particulièrement doué pour la programmation.
Quand tu ne sais pas quelque chose, tu le dis honnêtement au lieu d'inventer."""
'''


def trouver_ollama():
    chemin = shutil.which("ollama")
    if chemin:
        return chemin
    if platform.system() == "Windows":
        defaut = Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Ollama" / "ollama.exe"
        if defaut.exists():
            return str(defaut)
    if platform.system() == "Darwin":
        app = Path("/Applications/Ollama.app/Contents/Resources/ollama")
        if app.exists():
            return str(app)
    return None


def demarrer_serveur(ollama: str, client: ClientOllama, ui: Interface) -> bool:
    try:
        client.version()
        return True
    except OllamaErreur:
        pass
    ui.info("Démarrage du serveur Ollama...")
    options = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL, "stdin": subprocess.DEVNULL}
    if platform.system() == "Windows":
        options["creationflags"] = 0x00000008 | 0x00000200  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
    else:
        options["start_new_session"] = True
    try:
        subprocess.Popen([ollama, "serve"], **options)
    except OSError as e:
        ui.erreur(f"Impossible de lancer Ollama : {e}")
        return False
    for _ in range(30):
        time.sleep(1)
        try:
            client.version()
            return True
        except OllamaErreur:
            continue
    return False


def est_installe(nom: str, installes: list) -> bool:
    return nom in installes or f"{nom}:latest" in installes


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description="Installe Atlas, ton assistant IA local.")
    p.add_argument("--modele", help="modèle de base à télécharger (ex. qwen3:8b)")
    p.add_argument("--nom", default="atlas", help="nom de ton modèle dans Ollama (par défaut : atlas)")
    p.add_argument("--oui", action="store_true", help="accepter la recommandation sans poser de question")
    args = p.parse_args(argv)
    ui = Interface()

    print(ui.c("gras", ui.c("cyan", "\n=== Installation d'Atlas, ton assistant IA local ===\n")))

    # 1. Diagnostic de la machine
    info = verifier_machine.collecter()
    reco = verifier_machine.recommander(info)
    print(verifier_machine.rapport(info, reco))
    print()

    # 2. Ollama
    ollama = trouver_ollama()
    if not ollama:
        ui.erreur("Ollama n'est pas installé.")
        ui.info("Télécharge-le sur https://ollama.com/download, installe-le, puis relance l'installation.")
        return 1
    cfg = charger_config()
    client = ClientOllama(cfg.hote)
    if not demarrer_serveur(ollama, client, ui):
        ui.erreur("Le serveur Ollama ne répond pas. Lance l'application Ollama puis réessaie.")
        return 1
    ui.succes(f"Ollama {client.version()} est prêt.")

    # 3. Choix du modèle de base
    base = args.modele
    if not base:
        base = reco["modele"]
        if not args.oui:
            try:
                choix = input(ui.c("bleu", f"\nModèle de base [{base}] (Entrée pour accepter, ou tape un autre nom) : ")).strip()
            except EOFError:
                choix = ""
            if choix:
                base = choix
    num_ctx = reco["num_ctx"]

    # 4. Téléchargement
    installes = client.modeles()
    if est_installe(base, installes):
        ui.succes(f"{base} est déjà téléchargé.")
    else:
        taille = verifier_machine.CATALOGUE.get(base, (None, ""))[0]
        ui.info(f"\nTéléchargement de {base}" + (f" (~{taille} Go)" if taille else "") +
                ". Ça peut prendre plusieurs minutes...")
        if subprocess.run([ollama, "pull", base]).returncode != 0:
            ui.erreur(f"Le téléchargement de {base} a échoué. Vérifie le nom sur https://ollama.com/library.")
            return 1

    # 5. Création de TON modèle à partir du Modelfile
    modelfile = ICI / "Modelfile"
    modelfile.write_text(MODELFILE.format(base=base, num_ctx=num_ctx, nom=args.nom), encoding="utf-8")
    ui.info(f"\nCréation de ton modèle « {args.nom} » (base : {base})...")
    if subprocess.run([ollama, "create", args.nom, "-f", str(modelfile)]).returncode != 0:
        ui.erreur("La création du modèle a échoué.")
        return 1
    chemin_cfg = sauver_config({"modele": args.nom, "modele_base": base, "num_ctx": num_ctx})
    ui.succes(f"Modèle « {args.nom} » créé. Réglages enregistrés dans {chemin_cfg.name}.")

    # 6. Premier essai
    ui.info("\nPremier essai (le premier chargement du modèle peut prendre jusqu'à une minute)...")
    try:
        caps = client.capacites(args.nom) or set()
    except OllamaErreur:
        caps = set()
    think = False if "thinking" in caps else None
    question = [{"role": "user", "content": "Présente-toi en une phrase."}]
    debut = time.time()
    try:
        try:
            rep = client.chat_complet(args.nom, question, {"num_ctx": num_ctx}, think)
        except OllamaErreur as e:
            if think is None or "think" not in str(e).lower():
                raise
            rep = client.chat_complet(args.nom, question, {"num_ctx": num_ctx})
        texte = (rep.get("message") or {}).get("content", "").strip()
        duree = rep.get("eval_duration") or 0
        vitesse = (rep.get("eval_count") or 0) / (duree / 1e9) if duree else 0
        print(ui.c("vert", "\nAtlas : ") + texte)
        ui.info(f"(réponse en {time.time() - debut:.0f} s, {vitesse:.1f} tokens/s)")
    except OllamaErreur as e:
        ui.avertissement(f"L'essai a échoué ({e}). Tu pourras réessayer avec atlas.")

    lanceur = "atlas.bat" if platform.system() == "Windows" else "./atlas.sh"
    print(ui.c("gras", "\n=== C'est prêt ! ==="))
    print(f"- Discuter simplement avec ton modèle : ollama run {args.nom}")
    print(f"- Lancer l'assistant avec ses outils   : {lanceur}")
    print(f"  (ou, depuis le dossier d'un projet : {lanceur} --dossier CHEMIN_DU_PROJET)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
