"""Affichage dans le terminal (couleurs ANSI, compatibles Windows 10+, macOS et Linux)."""

from __future__ import annotations

import difflib
import os
import sys


def _activer_couleurs() -> bool:
    if os.environ.get("NO_COLOR") or not sys.stdout.isatty():
        return False
    if sys.platform == "win32":
        try:  # active le mode "terminal virtuel" de la console Windows
            import ctypes
            noyau = ctypes.windll.kernel32
            poignee = noyau.GetStdHandle(-11)
            mode = ctypes.c_ulong()
            if noyau.GetConsoleMode(poignee, ctypes.byref(mode)):
                noyau.SetConsoleMode(poignee, mode.value | 0x0004)
        except Exception:
            os.system("")
    return True


def _preparer_sortie():
    for flux in (sys.stdout, sys.stderr):
        try:
            flux.reconfigure(errors="replace")
        except (AttributeError, ValueError):
            pass


class Interface:
    def __init__(self, couleurs=None):
        _preparer_sortie()
        self.couleurs = _activer_couleurs() if couleurs is None else couleurs
        self._en_reflexion = False
        self._texte_vu = False
        self._apres_outil = False

    # ------------------------------------------------------------------ couleurs
    def c(self, code: str, texte: str) -> str:
        if not self.couleurs:
            return texte
        codes = {"gris": "90", "rouge": "31", "vert": "32", "jaune": "33", "bleu": "34",
                 "magenta": "35", "cyan": "36", "gras": "1", "dim": "2"}
        return f"\033[{codes[code]}m{texte}\033[0m"

    def _ecrire(self, texte: str):
        sys.stdout.write(texte)
        sys.stdout.flush()

    # ------------------------------------------------------------------ messages
    def banniere(self, modele: str, dossier: str, version_ollama: str, notes: list):
        print()
        print(self.c("gras", self.c("cyan", "  ATLAS")) + self.c("gris", "  - ton assistant IA local"))
        print(self.c("gris", f"  modèle : {modele}   |   Ollama {version_ollama}"))
        print(self.c("gris", f"  dossier : {dossier}"))
        for note in notes:
            print(self.c("jaune", f"  {note}"))
        print(self.c("gris", "  Tape ta demande, ou /aide pour la liste des commandes. /quitter pour sortir."))
        print()

    def info(self, texte: str):
        print(self.c("gris", texte))

    def succes(self, texte: str):
        print(self.c("vert", texte))

    def avertissement(self, texte: str):
        print(self.c("jaune", texte))

    def erreur(self, texte: str):
        print(self.c("rouge", texte))

    # ------------------------------------------------------------------ réponse en direct
    def debut_reponse(self):
        self._en_reflexion = False
        self._texte_vu = False

    def reflexion(self, texte: str, afficher: bool = True):
        if not afficher or not texte:
            return
        if not self._en_reflexion:
            if not self._texte_vu:
                texte = texte.lstrip()
                if not texte:
                    return
            self._ecrire(self.c("gris", "\n  (réflexion) ") if self._texte_vu else self.c("gris", "  (réflexion) "))
            self._en_reflexion = True
        self._ecrire(self.c("gris", texte))

    def texte(self, texte: str):
        if not texte:
            return
        if not self._texte_vu:
            texte = texte.lstrip()
            if not texte:
                return
        if self._en_reflexion:
            self._ecrire("\n\n")
            self._en_reflexion = False
        elif not self._texte_vu and self._apres_outil:
            self._ecrire("\n")
        self._texte_vu = True
        self._apres_outil = False
        self._ecrire(texte)

    def fin_reponse(self):
        if self._texte_vu or self._en_reflexion:
            self._ecrire("\n")
        self._en_reflexion = False

    def stats(self, tokens_par_s, contexte_utilise: int, contexte_max: int):
        morceaux = []
        if tokens_par_s:
            morceaux.append(f"{tokens_par_s:.1f} tokens/s")
        if contexte_utilise:
            pourcent = 100 * contexte_utilise / max(1, contexte_max)
            morceaux.append(f"contexte {contexte_utilise}/{contexte_max} ({pourcent:.0f} %)")
        if morceaux:
            print(self.c("gris", "  [" + " - ".join(morceaux) + "]"))

    # ------------------------------------------------------------------ outils
    def appel_outil(self, nom: str, resume: str):
        print(self.c("cyan", f"  > {nom}") + (" " + self.c("gris", resume) if resume else ""))

    def resultat_outil(self, texte: str, succes: bool):
        lignes = texte.strip().splitlines()
        premiere = lignes[0] if lignes else ""
        if premiere.startswith("Code de sortie") and len(lignes) > 2:
            premiere += " | " + lignes[2].strip()  # aperçu de la sortie de la commande
        self._apres_outil = True
        if len(premiere) > 110:
            premiere = premiere[:110] + "..."
        print(self.c("gris" if succes else "rouge", f"    {premiere}"))

    def apercu_action(self, nom: str, args: dict):
        """Montre ce que l'outil va faire avant de demander l'accord."""
        if nom == "run_command":
            print(self.c("jaune", "    Commande : ") + args.get("command", ""))
        elif nom == "write_file":
            contenu = args.get("content", "")
            lignes = contenu.splitlines()
            print(self.c("jaune", f"    Écrire {args.get('path')} ({len(lignes)} lignes)"))
            for ligne in lignes[:12]:
                print(self.c("vert", "    + " + ligne))
            if len(lignes) > 12:
                print(self.c("gris", f"    ... ({len(lignes) - 12} lignes de plus)"))
        elif nom == "edit_file":
            print(self.c("jaune", f"    Modifier {args.get('path')}"))
            avant = args.get("old_text", "").splitlines()
            apres = args.get("new_text", "").splitlines()
            diff = list(difflib.unified_diff(avant, apres, lineterm="", n=2))[2:]
            for ligne in diff[:30]:
                if ligne.startswith("+"):
                    print(self.c("vert", "    " + ligne))
                elif ligne.startswith("-"):
                    print(self.c("rouge", "    " + ligne))
                elif not ligne.startswith("@@"):
                    print(self.c("gris", "    " + ligne))
            if len(diff) > 30:
                print(self.c("gris", f"    ... ({len(diff) - 30} lignes de plus)"))

    def demander_accord(self) -> str:
        """Renvoie 'o' (oui), 'n' (non) ou 't' (toujours pour cet outil)."""
        while True:
            try:
                rep = input(self.c("jaune", "    Autoriser ? [o]ui / [n]on / [t]oujours : ")).strip().lower()
            except (EOFError, KeyboardInterrupt):
                print()
                return "n"
            if rep in ("o", "oui", "y", "yes", ""):
                return "o"
            if rep in ("n", "non", "no"):
                return "n"
            if rep in ("t", "toujours", "a", "always"):
                return "t"

    # ------------------------------------------------------------------ saisie
    def lire_entree(self) -> str:
        """Lit une demande. Une ligne finissant par \\ continue sur la suivante ;
        un bloc entre deux lignes \"\"\" permet de coller plusieurs lignes."""
        invite = self.c("bleu", self.c("gras", "> "))
        ligne = input(invite)
        if ligne.strip() == '"""':
            lignes = []
            while True:
                suite = input(self.c("gris", ". "))
                if suite.strip() == '"""':
                    break
                lignes.append(suite)
            return "\n".join(lignes)
        lignes = [ligne]
        while lignes[-1].endswith("\\"):
            lignes[-1] = lignes[-1][:-1]
            lignes.append(input(self.c("gris", ". ")))
        return "\n".join(lignes)
