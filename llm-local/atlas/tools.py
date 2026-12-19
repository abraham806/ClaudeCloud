"""Les outils que le modèle peut utiliser : lire, écrire, chercher, lancer des commandes.

Chaque outil a :
- une définition (nom, description, paramètres au format JSON Schema) envoyée au modèle ;
- une fonction Python qui l'exécute réellement ;
- un niveau de risque : les outils "risqués" demandent l'accord de l'utilisateur.
"""

from __future__ import annotations

import fnmatch
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

# Nombre maximum de caractères renvoyés au modèle par un outil (pour ne pas saturer
# sa mémoire de travail, qui est petite sur un modèle local).
LIMITE_SORTIE = 8000
# Dossiers ignorés par les recherches.
DOSSIERS_IGNORES = {
    ".git", ".hg", ".svn", "node_modules", "__pycache__", ".venv", "venv", "env",
    ".mypy_cache", ".pytest_cache", ".idea", ".vscode", "dist", "build", ".next",
    ".cache", "target",
}
TAILLE_MAX_LECTURE = 5 * 1024 * 1024


class ErreurOutil(Exception):
    """Erreur "normale" d'un outil : son message est renvoyé au modèle pour qu'il corrige."""


def tronquer(texte: str, limite: int = LIMITE_SORTIE) -> str:
    if len(texte) <= limite:
        return texte
    moitie = limite // 2
    coupe = len(texte) - limite
    return f"{texte[:moitie]}\n\n[... {coupe} caractères coupés ...]\n\n{texte[-moitie:]}"


class Contexte:
    """Ce dont les outils ont besoin : le dossier de travail et quelques réglages."""

    def __init__(self, dossier: Path, delai_commande: int = 120):
        self.dossier = Path(dossier).resolve()
        self.delai_commande = delai_commande

    def chemin(self, chemin: str) -> Path:
        p = Path(os.path.expanduser(str(chemin).strip()))
        if not p.is_absolute():
            p = self.dossier / p
        return p.resolve()

    def est_dans_dossier(self, p: Path) -> bool:
        try:
            p.relative_to(self.dossier)
            return True
        except ValueError:
            return False

    def relatif(self, p: Path) -> str:
        try:
            rel = p.relative_to(self.dossier)
            return str(rel) if str(rel) != "." else "."
        except ValueError:
            return str(p)


def _lire_texte(p: Path) -> str:
    if not p.exists():
        raise ErreurOutil(f"Le fichier '{p}' n'existe pas.")
    if p.is_dir():
        raise ErreurOutil(f"'{p}' est un dossier, pas un fichier (utilise list_dir).")
    if p.stat().st_size > TAILLE_MAX_LECTURE:
        raise ErreurOutil("Fichier trop gros (plus de 5 Mo).")
    donnees = p.read_bytes()
    if b"\x00" in donnees[:8000]:
        raise ErreurOutil("C'est un fichier binaire : impossible de le lire comme du texte.")
    return donnees.decode("utf-8", errors="replace")


# ====================================================================== les outils

def lire_fichier(ctx: Contexte, path: str, offset: int = 1, limit: int = 250) -> str:
    p = ctx.chemin(path)
    texte = _lire_texte(p)
    lignes = texte.splitlines()
    total = len(lignes)
    if total == 0:
        return f"{ctx.relatif(p)} : (fichier vide)"
    debut = max(1, int(offset))
    nombre = max(1, min(int(limit), 1000))
    if debut > total:
        raise ErreurOutil(f"Le fichier n'a que {total} lignes (offset={debut} est trop grand).")
    extrait = lignes[debut - 1:debut - 1 + nombre]
    fin = debut + len(extrait) - 1
    corps = "\n".join(
        f"{i:>5}\t{ligne if len(ligne) <= 500 else ligne[:500] + ' [...]'}"
        for i, ligne in enumerate(extrait, start=debut)
    )
    entete = (f"{ctx.relatif(p)} - lignes {debut} à {fin} sur {total} "
              "(le numéro et la tabulation au début de chaque ligne ne font pas partie du fichier)")
    pied = ""
    if fin < total:
        pied = f"\n[... encore {total - fin} lignes : rappelle read_file avec offset={fin + 1}]"
    return tronquer(f"{entete}\n{corps}{pied}", LIMITE_SORTIE + 4000)


def ecrire_fichier(ctx: Contexte, path: str, content: str) -> str:
    p = ctx.chemin(path)
    if p.is_dir():
        raise ErreurOutil(f"'{path}' est un dossier.")
    existait = p.exists()
    p.parent.mkdir(parents=True, exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(content)
    n = content.count("\n") + (0 if content.endswith("\n") or not content else 1)
    return f"Fichier {ctx.relatif(p)} {'remplacé' if existait else 'créé'} ({n} lignes)."


_NUMERO_LIGNE = re.compile(r"^\s*\d+\t", re.MULTILINE)


def modifier_fichier(ctx: Contexte, path: str, old_text: str, new_text: str,
                     replace_all: bool = False) -> str:
    p = ctx.chemin(path)
    texte = _lire_texte(p)
    if old_text == "":
        raise ErreurOutil("old_text est vide : pour créer un fichier, utilise write_file.")
    if old_text == new_text:
        raise ErreurOutil("old_text et new_text sont identiques : rien à changer.")

    crlf = "\r\n" in texte
    def adapter(s: str) -> str:
        s = s.replace("\r\n", "\n")
        return s.replace("\n", "\r\n") if crlf else s

    ancien, nouveau = adapter(old_text), adapter(new_text)
    nb = texte.count(ancien)
    if nb == 0 and _NUMERO_LIGNE.search(old_text):
        # Le modèle a recopié les numéros de ligne de read_file : on les enlève.
        ancien = adapter(_NUMERO_LIGNE.sub("", old_text))
        nouveau = adapter(_NUMERO_LIGNE.sub("", new_text))
        nb = texte.count(ancien)
    if nb == 0:
        raise ErreurOutil(
            "Texte introuvable dans le fichier. Relis-le avec read_file et recopie "
            "exactement le passage à remplacer (espaces et indentation compris, "
            "sans les numéros de ligne)."
        )
    if nb > 1 and not replace_all:
        raise ErreurOutil(
            f"Ce texte apparaît {nb} fois. Ajoute des lignes autour pour qu'il soit "
            "unique, ou mets replace_all=true pour tout remplacer."
        )
    resultat = texte.replace(ancien, nouveau) if replace_all else texte.replace(ancien, nouveau, 1)
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(resultat)
    return f"Fichier {ctx.relatif(p)} modifié ({nb if replace_all else 1} remplacement(s))."


def lister_dossier(ctx: Contexte, path: str = ".") -> str:
    p = ctx.chemin(path)
    if not p.exists():
        raise ErreurOutil(f"Le dossier '{path}' n'existe pas.")
    if not p.is_dir():
        raise ErreurOutil(f"'{path}' est un fichier, pas un dossier (utilise read_file).")
    entrees = sorted(p.iterdir(), key=lambda e: (not e.is_dir(), e.name.lower()))
    lignes = []
    for e in entrees[:300]:
        if e.is_dir():
            lignes.append(f"{e.name}/")
        else:
            try:
                taille = e.stat().st_size
            except OSError:
                taille = 0
            lignes.append(f"{e.name}  ({_taille_lisible(taille)})")
    if len(entrees) > 300:
        lignes.append(f"[... et {len(entrees) - 300} autres]")
    if not lignes:
        return f"{ctx.relatif(p)} : (dossier vide)"
    return f"Contenu de {ctx.relatif(p)} :\n" + "\n".join(lignes)


def _taille_lisible(octets: int) -> str:
    for unite in ("o", "Ko", "Mo", "Go"):
        if octets < 1024:
            return f"{octets:.0f} {unite}" if unite == "o" else f"{octets:.1f} {unite}"
        octets /= 1024
    return f"{octets:.1f} To"


def _parcourir(racine: Path):
    """Parcourt les fichiers en sautant les dossiers inutiles (node_modules, .git...)."""
    for dossier, sous_dossiers, fichiers in os.walk(racine):
        sous_dossiers[:] = sorted(d for d in sous_dossiers if d not in DOSSIERS_IGNORES)
        for nom in sorted(fichiers):
            yield Path(dossier) / nom


def trouver_fichiers(ctx: Contexte, pattern: str, path: str = ".") -> str:
    racine = ctx.chemin(path)
    if not racine.is_dir():
        raise ErreurOutil(f"'{path}' n'est pas un dossier.")
    motif = pattern.replace("\\", "/")
    if motif.startswith("**/"):
        motif_nom = motif[3:]
    else:
        motif_nom = motif
    trouves = []
    for f in _parcourir(racine):
        rel = f.relative_to(racine).as_posix()
        if "/" in motif_nom:
            ok = fnmatch.fnmatch(rel, motif_nom) or fnmatch.fnmatch(rel, motif)
        else:
            ok = fnmatch.fnmatch(f.name, motif_nom)
        if ok:
            trouves.append(ctx.relatif(f))
            if len(trouves) >= 200:
                break
    if not trouves:
        return f"Aucun fichier ne correspond à '{pattern}'."
    suite = "\n[... limité à 200 résultats]" if len(trouves) >= 200 else ""
    return f"{len(trouves)} fichier(s) :\n" + "\n".join(trouves) + suite


def chercher(ctx: Contexte, pattern: str, path: str = ".", file_pattern: str = "",
             ignore_case: bool = False) -> str:
    racine = ctx.chemin(path)
    if not racine.exists():
        raise ErreurOutil(f"'{path}' n'existe pas.")
    drapeaux = re.IGNORECASE if ignore_case else 0
    note = ""
    try:
        regex = re.compile(pattern, drapeaux)
    except re.error:
        regex = re.compile(re.escape(pattern), drapeaux)
        note = "(expression régulière invalide : recherche du texte exact)\n"
    fichiers = [racine] if racine.is_file() else _parcourir(racine)
    resultats = []
    for f in fichiers:
        if file_pattern and not fnmatch.fnmatch(f.name, file_pattern):
            continue
        try:
            if f.stat().st_size > 2 * 1024 * 1024:
                continue
            donnees = f.read_bytes()
        except OSError:
            continue
        if b"\x00" in donnees[:4000]:
            continue
        for num, ligne in enumerate(donnees.decode("utf-8", "replace").splitlines(), 1):
            if regex.search(ligne):
                ligne = ligne.strip()
                if len(ligne) > 200:
                    ligne = ligne[:200] + " [...]"
                resultats.append(f"{ctx.relatif(f)}:{num}: {ligne}")
                if len(resultats) >= 100:
                    break
        if len(resultats) >= 100:
            break
    if not resultats:
        return note + f"Aucun résultat pour '{pattern}'."
    suite = "\n[... limité à 100 résultats : affine la recherche]" if len(resultats) >= 100 else ""
    return note + "\n".join(resultats) + suite


def lancer_commande(ctx: Contexte, command: str, timeout: int = 0) -> str:
    delai = int(timeout) if timeout else ctx.delai_commande
    delai = max(1, min(delai, 1800))
    try:
        res = subprocess.run(
            command, shell=True, cwd=ctx.dossier, capture_output=True, text=True,
            errors="replace", timeout=delai, stdin=subprocess.DEVNULL,
        )
    except subprocess.TimeoutExpired as e:
        sortie = (e.stdout or "") if isinstance(e.stdout, str) else (e.stdout or b"").decode("utf-8", "replace")
        return tronquer(f"La commande a dépassé le délai de {delai} s et a été arrêtée.\n{sortie}")
    morceaux = [f"Code de sortie : {res.returncode}"]
    if res.stdout.strip():
        morceaux.append("--- sortie ---\n" + res.stdout.rstrip())
    if res.stderr.strip():
        morceaux.append("--- erreurs ---\n" + res.stderr.rstrip())
    if len(morceaux) == 1:
        morceaux.append("(aucune sortie)")
    return tronquer("\n".join(morceaux))


# ====================================================================== registre

@dataclass
class Outil:
    nom: str
    description: str
    parametres: dict
    requis: list
    fonction: Callable
    risque: bool  # True = demande l'accord de l'utilisateur

    def definition(self) -> dict:
        return {
            "type": "function",
            "function": {
                "name": self.nom,
                "description": self.description,
                "parameters": {
                    "type": "object",
                    "properties": self.parametres,
                    "required": self.requis,
                },
            },
        }


def _shell() -> str:
    if sys.platform == "win32":
        return "cmd.exe (Windows)"
    return os.environ.get("SHELL", "/bin/sh")


OUTILS = [
    Outil(
        "read_file",
        "Lit un fichier texte et renvoie son contenu avec les numéros de ligne. "
        "Pour un gros fichier, lis-le par morceaux avec offset et limit.",
        {
            "path": {"type": "string", "description": "Chemin du fichier (relatif au dossier de travail ou absolu)."},
            "offset": {"type": "integer", "description": "Première ligne à lire (commence à 1). Facultatif."},
            "limit": {"type": "integer", "description": "Nombre de lignes à lire (250 par défaut). Facultatif."},
        },
        ["path"], lire_fichier, False,
    ),
    Outil(
        "write_file",
        "Crée un fichier (ou le remplace entièrement) avec le contenu donné. "
        "Les dossiers manquants sont créés. Pour changer une partie d'un fichier existant, utilise plutôt edit_file.",
        {
            "path": {"type": "string", "description": "Chemin du fichier à écrire."},
            "content": {"type": "string", "description": "Contenu complet du fichier."},
        },
        ["path", "content"], ecrire_fichier, True,
    ),
    Outil(
        "edit_file",
        "Modifie un fichier existant en remplaçant un passage exact (old_text) par un nouveau (new_text). "
        "old_text doit être recopié exactement depuis le fichier (indentation comprise) et être unique.",
        {
            "path": {"type": "string", "description": "Chemin du fichier à modifier."},
            "old_text": {"type": "string", "description": "Passage exact à remplacer."},
            "new_text": {"type": "string", "description": "Nouveau texte."},
            "replace_all": {"type": "boolean", "description": "true pour remplacer toutes les occurrences. Facultatif."},
        },
        ["path", "old_text", "new_text"], modifier_fichier, True,
    ),
    Outil(
        "list_dir",
        "Liste le contenu d'un dossier (les sous-dossiers finissent par /).",
        {"path": {"type": "string", "description": "Dossier à lister ('.' par défaut)."}},
        [], lister_dossier, False,
    ),
    Outil(
        "find_files",
        "Trouve des fichiers par leur nom, avec un motif comme '*.py', 'test_*' ou 'src/**/*.js'.",
        {
            "pattern": {"type": "string", "description": "Motif de nom de fichier."},
            "path": {"type": "string", "description": "Dossier où chercher ('.' par défaut)."},
        },
        ["pattern"], trouver_fichiers, False,
    ),
    Outil(
        "search",
        "Cherche un texte ou une expression régulière dans le contenu des fichiers. "
        "Renvoie fichier:ligne: texte pour chaque résultat.",
        {
            "pattern": {"type": "string", "description": "Texte ou expression régulière à chercher."},
            "path": {"type": "string", "description": "Dossier ou fichier où chercher ('.' par défaut)."},
            "file_pattern": {"type": "string", "description": "Limiter à certains fichiers, ex. '*.py'. Facultatif."},
            "ignore_case": {"type": "boolean", "description": "Ignorer majuscules/minuscules. Facultatif."},
        },
        ["pattern"], chercher, False,
    ),
    Outil(
        "run_command",
        "Exécute une commande dans le terminal (dans le dossier de travail) et renvoie sa sortie. "
        f"Le terminal est {_shell()}. Les commandes interactives ne fonctionnent pas.",
        {
            "command": {"type": "string", "description": "La commande à exécuter."},
            "timeout": {"type": "integer", "description": "Délai maximum en secondes. Facultatif."},
        },
        ["command"], lancer_commande, True,
    ),
]

PAR_NOM = {o.nom: o for o in OUTILS}


def definitions() -> list:
    return [o.definition() for o in OUTILS]


def decrire_pour_prompt() -> str:
    """Description texte des outils, pour les modèles sans appel d'outils natif."""
    lignes = []
    for o in OUTILS:
        params = []
        for nom, spec in o.parametres.items():
            marque = "" if nom in o.requis else "?"
            params.append(f"{nom}{marque}: {spec['type']}")
        lignes.append(f"- {o.nom}({', '.join(params)}) : {o.description}")
    return "\n".join(lignes)


def _convertir(valeur, type_json: str):
    if type_json == "integer" and not isinstance(valeur, bool):
        return int(valeur)
    if type_json == "boolean" and isinstance(valeur, str):
        return valeur.strip().lower() in ("true", "1", "oui", "yes")
    if type_json == "string" and not isinstance(valeur, str):
        return json.dumps(valeur, ensure_ascii=False) if isinstance(valeur, (dict, list)) else str(valeur)
    return valeur


def preparer_arguments(nom: str, arguments) -> dict:
    """Vérifie et nettoie les arguments envoyés par le modèle. Lève ErreurOutil si invalide."""
    outil = PAR_NOM.get(nom)
    if outil is None:
        raise ErreurOutil(f"L'outil '{nom}' n'existe pas. Outils disponibles : {', '.join(PAR_NOM)}.")
    if isinstance(arguments, str):
        try:
            arguments = json.loads(arguments) if arguments.strip() else {}
        except ValueError:
            raise ErreurOutil("Les arguments ne sont pas du JSON valide.")
    if not isinstance(arguments, dict):
        raise ErreurOutil("Les arguments doivent être un objet JSON.")
    propres = {}
    for cle, valeur in arguments.items():
        if cle in outil.parametres and valeur is not None:
            try:
                propres[cle] = _convertir(valeur, outil.parametres[cle]["type"])
            except (TypeError, ValueError):
                raise ErreurOutil(f"Le paramètre '{cle}' a une valeur invalide : {valeur!r}.")
    manquants = [r for r in outil.requis if r not in propres]
    if manquants:
        raise ErreurOutil(f"Paramètre(s) manquant(s) pour {nom} : {', '.join(manquants)}.")
    return propres


def executer(ctx: Contexte, nom: str, arguments: dict) -> tuple:
    """Exécute l'outil. Renvoie (texte du résultat, succès)."""
    try:
        return PAR_NOM[nom].fonction(ctx, **arguments), True
    except ErreurOutil as e:
        return f"Erreur : {e}", False
    except PermissionError as e:
        return f"Erreur : permission refusée ({e}).", False
    except Exception as e:  # on renvoie l'erreur au modèle plutôt que de planter
        return f"Erreur inattendue ({type(e).__name__}) : {e}", False
