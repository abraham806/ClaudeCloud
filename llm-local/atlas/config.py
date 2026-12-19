"""Réglages d'Atlas.

Ordre de priorité (le dernier gagne) :
valeurs par défaut < config.json < variables d'environnement < options de la ligne de commande.
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass, fields
from pathlib import Path
from typing import Optional, Union
from urllib.parse import urlsplit

# Dossier racine du projet (celui qui contient installer.py, config.json...).
ATLAS_HOME = Path(__file__).resolve().parent.parent
CONFIG_PATH = ATLAS_HOME / "config.json"


@dataclass
class Config:
    # Nom du modèle Ollama à utiliser. "atlas" est créé par installer.py.
    modele: str = "atlas"
    # Adresse du serveur Ollama.
    hote: str = "http://127.0.0.1:11434"
    # Taille de la fenêtre de contexte (en tokens). Plus grand = plus de mémoire utilisée.
    num_ctx: int = 8192
    # Mode "réflexion" des modèles qui savent réfléchir avant de répondre :
    # False = désactivé (plus rapide), True = activé, "low"/"medium"/"high" pour gpt-oss,
    # None = laisser le modèle décider.
    reflexion: Union[bool, str, None] = False
    # Afficher (en gris) la réflexion du modèle quand elle est activée.
    afficher_reflexion: bool = True
    # Température d'échantillonnage. None = valeur par défaut du modèle.
    temperature: Optional[float] = None
    # Nombre maximum d'actions (appels d'outils) enchaînées pour une seule demande.
    max_etapes: int = 25
    # Délai maximum (secondes) pour une commande lancée par l'assistant.
    delai_commande: int = 120
    # Approuver automatiquement les actions (écriture de fichiers, commandes). Prudence !
    auto: bool = False
    # Durée pendant laquelle Ollama garde le modèle en mémoire après une réponse.
    keep_alive: str = "30m"


def normaliser_hote(hote: str) -> str:
    """Accepte "localhost", "127.0.0.1:11434", "0.0.0.0", "http://..." et renvoie une URL propre."""
    hote = (hote or "").strip()
    if not hote:
        return "http://127.0.0.1:11434"
    if "://" not in hote:
        hote = "http://" + hote
    parties = urlsplit(hote)
    nom = parties.hostname or "127.0.0.1"
    if nom in ("0.0.0.0", "::", ""):
        nom = "127.0.0.1"  # adresse d'écoute du serveur, pas une adresse à contacter
    port = parties.port or 11434
    if ":" in nom:  # IPv6
        nom = f"[{nom}]"
    chemin = parties.path.rstrip("/")
    return f"{parties.scheme}://{nom}:{port}{chemin}"


def charger_config(chemin: Optional[Path] = None) -> Config:
    cfg = Config()
    fichier = Path(chemin) if chemin else CONFIG_PATH
    if fichier.exists():
        try:
            donnees = json.loads(fichier.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            raise SystemExit(f"Le fichier {fichier} est illisible : {e}")
        noms = {f.name for f in fields(Config)}
        for cle, valeur in donnees.items():
            if cle in noms:
                setattr(cfg, cle, valeur)
    if os.environ.get("ATLAS_MODELE"):
        cfg.modele = os.environ["ATLAS_MODELE"]
    if os.environ.get("OLLAMA_HOST"):
        cfg.hote = os.environ["OLLAMA_HOST"]
    cfg.hote = normaliser_hote(cfg.hote)
    return cfg


def sauver_config(valeurs: dict, chemin: Optional[Path] = None) -> Path:
    """Fusionne `valeurs` dans config.json (en gardant les autres réglages)."""
    fichier = Path(chemin) if chemin else CONFIG_PATH
    actuel = asdict(Config())
    if fichier.exists():
        try:
            actuel.update(json.loads(fichier.read_text(encoding="utf-8")))
        except (OSError, ValueError):
            pass
    actuel.update(valeurs)
    fichier.write_text(json.dumps(actuel, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return fichier
