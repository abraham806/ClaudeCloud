"""Le cœur d'Atlas : la boucle "agent".

1. On envoie la conversation au modèle (avec la liste des outils disponibles).
2. Si le modèle demande un outil, on l'exécute et on lui renvoie le résultat.
3. On recommence jusqu'à ce qu'il réponde sans demander d'outil.
"""

from __future__ import annotations

import json
import platform
import re
import shutil
import sys
from datetime import date
from typing import Optional

from . import tools
from .config import Config
from .ollama import ClientOllama, OllamaErreur
from .ui import Interface

FICHIER_MEMOIRE = "ATLAS.md"

PROMPT_SYSTEME = """Tu es Atlas, un assistant de programmation qui tourne en local sur l'ordinateur de l'utilisateur.
Tu l'aides à écrire, comprendre et corriger du code, à manipuler ses fichiers et à répondre à ses questions.

Environnement :
- Dossier de travail : {dossier}
- Système : {systeme} (les commandes passent par {shell})
- Date : {date}
- Python se lance avec la commande : {python}

Règles :
- Réponds en français, de façon claire et concise. Ton texte s'affiche dans un terminal : évite les tableaux et le Markdown chargé, préfère des listes simples.
- Utilise les outils pour agir au lieu de deviner : explore avec list_dir, find_files et search, lis un fichier avec read_file avant de le modifier.
- Pour changer une partie d'un fichier existant, utilise edit_file ; write_file sert à créer un fichier ou à le réécrire entièrement.
- Ne lance pas de commande destructrice (suppression, formatage...) sans que l'utilisateur l'ait demandé.
- Si un outil renvoie une erreur, lis-la et corrige ton approche au lieu de répéter le même appel.
- Pour une simple question, réponds directement sans outil.
- Quand la tâche est finie, résume en une ou deux phrases ce que tu as fait.
- Si tu ne sais pas, dis-le."""

PROMPT_OUTILS_TEXTE = """

# Outils
Tu peux utiliser les outils ci-dessous. Pour appeler un outil, écris exactement :
<tool_call>
{{"name": "nom_de_l_outil", "arguments": {{"param": "valeur"}}}}
</tool_call>
puis arrête-toi : le résultat te sera envoyé dans le message suivant. Un seul appel à la fois.

Outils disponibles :
{outils}"""

PROMPT_RESUME = """Voici une conversation entre un utilisateur et son assistant de programmation.
Résume-la en français, en 15 lignes maximum, en gardant : ce que veut l'utilisateur, les fichiers concernés,
ce qui a été fait, ce qui reste à faire et les décisions importantes.

{transcription}"""


# ====================================================================== filtre de balises

class FiltreBalises:
    """Sépare, dans le texte qui arrive morceau par morceau, les blocs <think>...</think>
    (réflexion) et <tool_call>...</tool_call> (appels d'outils écrits en texte) du texte normal."""

    BALISES = {"think": "reflexion", "tool_call": "outil"}

    def __init__(self):
        self.tampon = ""
        self.courant: Optional[str] = None

    def ajouter(self, morceau: str) -> list:
        self.tampon += morceau
        sortie = []
        while self.tampon:
            if self.courant is None:
                i = self.tampon.find("<")
                if i == -1:
                    sortie.append(("texte", self.tampon))
                    self.tampon = ""
                    break
                if i > 0:
                    sortie.append(("texte", self.tampon[:i]))
                    self.tampon = self.tampon[i:]
                ouvert = False
                for nom in self.BALISES:
                    balise = f"<{nom}>"
                    if self.tampon.startswith(balise):
                        self.courant = nom
                        self.tampon = self.tampon[len(balise):]
                        ouvert = True
                        break
                if ouvert:
                    continue
                if any(f"<{nom}>".startswith(self.tampon) for nom in self.BALISES):
                    break  # balise peut-être coupée en deux : on attend la suite
                sortie.append(("texte", "<"))
                self.tampon = self.tampon[1:]
            else:
                fin = f"</{self.courant}>"
                genre = self.BALISES[self.courant]
                i = self.tampon.find(fin)
                if i == -1:
                    garde = 0
                    for n in range(min(len(fin) - 1, len(self.tampon)), 0, -1):
                        if fin.startswith(self.tampon[-n:]):
                            garde = n
                            break
                    a_envoyer = self.tampon[:len(self.tampon) - garde]
                    if a_envoyer:
                        sortie.append((genre, a_envoyer))
                    self.tampon = self.tampon[len(self.tampon) - garde:]
                    break
                if i > 0:
                    sortie.append((genre, self.tampon[:i]))
                sortie.append(("fin_" + genre, ""))
                self.tampon = self.tampon[i + len(fin):]
                self.courant = None
        return sortie

    def finir(self) -> list:
        sortie = []
        if self.tampon:
            genre = self.BALISES[self.courant] if self.courant else "texte"
            sortie.append((genre, self.tampon))
        if self.courant:
            sortie.append(("fin_" + self.BALISES[self.courant], ""))
        self.tampon, self.courant = "", None
        return sortie


def lire_appel_texte(bloc: str) -> Optional[dict]:
    """Transforme le contenu d'un bloc <tool_call> en {"name": ..., "arguments": {...}}."""
    bloc = bloc.strip()
    bloc = re.sub(r"^```(?:json)?\s*|\s*```$", "", bloc)
    candidats = [bloc]
    debut, fin = bloc.find("{"), bloc.rfind("}")
    if debut != -1 and fin > debut:
        candidats.append(bloc[debut:fin + 1])
    for candidat in candidats:
        try:
            donnees = json.loads(candidat)
        except ValueError:
            continue
        if isinstance(donnees, dict) and isinstance(donnees.get("name"), str):
            args = donnees.get("arguments", donnees.get("parameters", {}))
            return {"function": {"name": donnees["name"], "arguments": args}}
    return None


def resumer_args(nom: str, args: dict) -> str:
    if nom in ("read_file", "write_file", "edit_file", "list_dir"):
        texte = str(args.get("path", "."))
    elif nom == "run_command":
        texte = str(args.get("command", ""))
    elif nom in ("find_files", "search"):
        texte = str(args.get("pattern", ""))
        if args.get("path"):
            texte += f"  (dans {args['path']})"
    else:
        texte = json.dumps(args, ensure_ascii=False)
    return texte if len(texte) <= 100 else texte[:100] + "..."


def commande_python() -> str:
    for nom in (("py", "python") if sys.platform == "win32" else ("python3", "python")):
        if shutil.which(nom):
            return nom
    return f'"{sys.executable}"'


# ====================================================================== agent

class Agent:
    def __init__(self, cfg: Config, client: ClientOllama, ctx: tools.Contexte, ui: Interface):
        self.cfg = cfg
        self.client = client
        self.ctx = ctx
        self.ui = ui
        self.messages: list = []
        self.supporte_outils = True
        self.supporte_reflexion = False
        self.mode_texte = False
        self.toujours_autorise: set = set()
        self.contexte_utilise = 0
        self._debut_tour = 1
        self._derniers_appels: list = []
        self._vitesse = 0.0

    # ------------------------------------------------------------------ préparation
    def preparer(self) -> list:
        """Vérifie que le modèle existe et ce qu'il sait faire. Renvoie des remarques à afficher."""
        notes = []
        installes = self.client.modeles()
        nom = self.cfg.modele
        if nom not in installes and f"{nom}:latest" not in installes:
            raise OllamaErreur(
                f"Le modèle '{nom}' n'est pas installé dans Ollama.\n"
                f"Modèles installés : {', '.join(installes) or 'aucun'}.\n"
                "Lance installer.py (ou `ollama pull <modèle>`), ou choisis-en un avec --modele."
            )
        try:
            caps = self.client.capacites(nom)
        except OllamaErreur:
            caps = None
        self.supporte_outils = caps is None or "tools" in caps
        self.supporte_reflexion = bool(caps) and "thinking" in caps
        self.mode_texte = not self.supporte_outils
        if self.mode_texte:
            notes.append("Ce modèle ne gère pas les outils nativement : mode texte (moins fiable).")
        self.reinitialiser()
        return notes

    def prompt_systeme(self) -> str:
        texte = PROMPT_SYSTEME.format(
            dossier=self.ctx.dossier,
            systeme=f"{platform.system()} {platform.release()}",
            shell="cmd.exe" if sys.platform == "win32" else "le shell par défaut",
            date=date.today().isoformat(),
            python=commande_python(),
        )
        memoire = self.ctx.dossier / FICHIER_MEMOIRE
        if memoire.is_file():
            try:
                contenu = memoire.read_text(encoding="utf-8", errors="replace").strip()
                texte += f"\n\n# Notes sur ce projet ({FICHIER_MEMOIRE})\n{tools.tronquer(contenu, 4000)}"
            except OSError:
                pass
        if self.mode_texte:
            texte += PROMPT_OUTILS_TEXTE.format(outils=tools.decrire_pour_prompt())
        return texte

    def reinitialiser(self):
        self.messages = [{"role": "system", "content": self.prompt_systeme()}]
        self.contexte_utilise = 0
        self._debut_tour = 1

    def changer_modele(self, nom: str) -> list:
        ancien = self.cfg.modele
        self.cfg.modele = nom
        try:
            historique = self.messages[1:]
            notes = self.preparer()
            self.messages.extend(historique)
            return notes
        except OllamaErreur:
            self.cfg.modele = ancien
            raise

    # ------------------------------------------------------------------ un tour de conversation
    def tour(self, demande: str):
        self.messages.append({"role": "user", "content": demande})
        self._debut_tour = len(self.messages) - 1
        self._derniers_appels = []
        for _ in range(self.cfg.max_etapes):
            self._compacter_si_besoin()
            reponse = self._appeler_modele()
            if reponse is None:  # interrompu par l'utilisateur (Ctrl+C)
                self.messages.append({"role": "assistant", "content": "[réponse interrompue par l'utilisateur]"})
                return
            contenu, appels = reponse
            message = {"role": "assistant", "content": contenu}
            if appels and not self.mode_texte:
                message["tool_calls"] = appels
            self.messages.append(message)
            if not appels:
                self.ui.stats(self._vitesse, self.contexte_utilise, int(self.cfg.num_ctx))
                return
            if not self._executer_appels(appels):
                return  # l'utilisateur a refusé une action : on lui rend la main
        self.ui.avertissement(
            f"J'ai enchaîné {self.cfg.max_etapes} actions sans finir. "
            "Dis-moi si je dois continuer (tape « continue »)."
        )

    # ------------------------------------------------------------------ appel du modèle
    def _options(self) -> dict:
        options = {"num_ctx": int(self.cfg.num_ctx)}
        if self.cfg.temperature is not None:
            options["temperature"] = float(self.cfg.temperature)
        return options

    def _think(self):
        if self.supporte_reflexion and self.cfg.reflexion is not None:
            return self.cfg.reflexion
        return None

    def _appeler_modele(self):
        outils = None if self.mode_texte else tools.definitions()
        think = self._think()
        try:
            return self._streamer(outils, think)
        except OllamaErreur as e:
            message = str(e).lower()
            if outils and "does not support tools" in message:
                self.mode_texte = True
                self.messages[0] = {"role": "system", "content": self.prompt_systeme()}
                self.ui.avertissement("Ce modèle ne gère pas les outils nativement : je passe en mode texte.")
                return self._appeler_modele()
            if think is not None and "think" in message:
                self.supporte_reflexion = False
                return self._appeler_modele()
            raise

    def _streamer(self, outils, think):
        filtre = FiltreBalises()
        texte, blocs_outils, bloc = [], [], []
        appels, final = [], {}
        afficher = bool(self.cfg.afficher_reflexion)

        def traiter(morceaux):
            for genre, contenu in morceaux:
                if genre == "texte":
                    texte.append(contenu)
                    self.ui.texte(contenu)
                elif genre == "reflexion":
                    self.ui.reflexion(contenu, afficher)
                elif genre == "outil":
                    bloc.append(contenu)
                elif genre == "fin_outil":
                    blocs_outils.append("".join(bloc))
                    bloc.clear()

        self.ui.debut_reponse()
        try:
            for morceau in self.client.chat(self.cfg.modele, self.messages, outils,
                                            self._options(), think, self.cfg.keep_alive):
                msg = morceau.get("message") or {}
                if msg.get("thinking"):
                    self.ui.reflexion(msg["thinking"], afficher)
                if msg.get("content"):
                    traiter(filtre.ajouter(msg["content"]))
                if msg.get("tool_calls"):
                    appels.extend(msg["tool_calls"])
                if morceau.get("done"):
                    final = morceau
            traiter(filtre.finir())
        except KeyboardInterrupt:
            self.ui.fin_reponse()
            self.ui.avertissement("  [interrompu]")
            return None
        self.ui.fin_reponse()

        # Appels d'outils écrits en texte (mode texte, ou modèle qui s'est trompé de format).
        if not appels:
            for b in blocs_outils:
                appel = lire_appel_texte(b)
                if appel:
                    appels.append(appel)
        contenu = "".join(texte).strip()
        if self.mode_texte and appels:
            contenu += "".join(
                f"\n<tool_call>\n{json.dumps({'name': a['function']['name'], 'arguments': a['function'].get('arguments', {})}, ensure_ascii=False)}\n</tool_call>"
                for a in appels
            )
        self._noter_stats(final)
        return contenu, appels

    def _noter_stats(self, final: dict):
        evals = final.get("eval_count") or 0
        duree = final.get("eval_duration") or 0
        vitesse = evals / (duree / 1e9) if duree else 0
        rapporte = (final.get("prompt_eval_count") or 0) + evals
        self.contexte_utilise = max(rapporte, self.taille_estimee())
        self._vitesse = vitesse

    # ------------------------------------------------------------------ exécution des outils
    def _executer_appels(self, appels: list) -> bool:
        resultats_texte = []
        for appel in appels:
            fonction = appel.get("function") or {}
            nom = fonction.get("name", "")
            try:
                args = tools.preparer_arguments(nom, fonction.get("arguments", {}))
            except tools.ErreurOutil as e:
                self.ui.appel_outil(nom or "?", "")
                resultat, ok = f"Erreur : {e}", False
                self.ui.resultat_outil(resultat, ok)
                self._ajouter_resultat(nom, resultat, resultats_texte)
                continue

            self.ui.appel_outil(nom, resumer_args(nom, args))
            signature = nom + json.dumps(args, sort_keys=True, ensure_ascii=False)
            self._derniers_appels.append(signature)
            if self._derniers_appels[-3:] == [signature] * 3:
                resultat = ("Tu as déjà fait exactement cet appel plusieurs fois de suite. "
                            "Change d'approche, ou explique le problème à l'utilisateur.")
                self.ui.resultat_outil(resultat, False)
                self._ajouter_resultat(nom, resultat, resultats_texte)
                continue

            if not self._autoriser(nom, args):
                resultat = "L'utilisateur a refusé cette action. Attends ses instructions."
                self._ajouter_resultat(nom, resultat, resultats_texte)
                self._envoyer_resultats_texte(resultats_texte)
                self.ui.info("  Action refusée. Dis-moi ce que tu préfères faire à la place.")
                return False

            resultat, ok = tools.executer(self.ctx, nom, args)
            self.ui.resultat_outil(resultat, ok)
            self._ajouter_resultat(nom, resultat, resultats_texte)
        self._envoyer_resultats_texte(resultats_texte)
        return True

    def _ajouter_resultat(self, nom: str, resultat: str, resultats_texte: list):
        if self.mode_texte:
            resultats_texte.append(f"[Résultat de {nom}]\n{resultat}")
        else:
            self.messages.append({"role": "tool", "content": resultat, "tool_name": nom})

    def _envoyer_resultats_texte(self, resultats_texte: list):
        if self.mode_texte and resultats_texte:
            self.messages.append({"role": "user", "content": "\n\n".join(resultats_texte)})
            resultats_texte.clear()

    def _autoriser(self, nom: str, args: dict) -> bool:
        outil = tools.PAR_NOM[nom]
        if not outil.risque:
            return True
        hors_dossier = False
        if "path" in args:
            hors_dossier = not self.ctx.est_dans_dossier(self.ctx.chemin(args["path"]))
        if (self.cfg.auto or nom in self.toujours_autorise) and not hors_dossier:
            return True
        self.ui.apercu_action(nom, args)
        if hors_dossier:
            self.ui.avertissement("    Attention : ce fichier est en dehors du dossier de travail.")
        choix = self.ui.demander_accord()
        if choix == "t":
            self.toujours_autorise.add(nom)
        return choix in ("o", "t")

    # ------------------------------------------------------------------ gestion de la mémoire
    def taille_estimee(self) -> int:
        """Estimation grossière du nombre de tokens de la conversation (~3,5 caractères par token)."""
        caracteres = 0
        for m in self.messages:
            caracteres += len(m.get("content") or "")
            if m.get("tool_calls"):
                caracteres += len(json.dumps(m["tool_calls"], ensure_ascii=False))
        supplement = 0 if self.mode_texte else 900  # description des outils
        return int(caracteres / 3.5) + supplement

    def _raccourcir_vieux_resultats(self, garder: int = 3, longueur: int = 400):
        indices = [i for i, m in enumerate(self.messages)
                   if m["role"] == "tool" or (self.mode_texte and m["role"] == "user"
                                              and m["content"].startswith("[Résultat de"))]
        for i in indices[:-garder] if garder else indices:
            contenu = self.messages[i]["content"]
            if len(contenu) > longueur:
                self.messages[i] = dict(self.messages[i],
                                        content=contenu[:longueur] + "\n[... résultat raccourci pour gagner de la place]")

    def _compacter_si_besoin(self):
        limite = 0.7 * int(self.cfg.num_ctx)
        if max(self.taille_estimee(), self.contexte_utilise) < limite:
            return
        self._raccourcir_vieux_resultats(garder=3)
        self.contexte_utilise = 0
        if self.taille_estimee() < limite:
            return
        if self._debut_tour > 1:
            self.compacter()
        if self.taille_estimee() >= limite:
            self._raccourcir_vieux_resultats(garder=1, longueur=200)

    def compacter(self) -> bool:
        """Résume les échanges précédents pour libérer de la mémoire de travail."""
        anciens = self.messages[1:self._debut_tour]
        if not anciens:
            return False
        self.ui.info("  (mémoire presque pleine : je résume la conversation...)")
        lignes = []
        for m in anciens:
            contenu = (m.get("content") or "").strip()
            if m.get("tool_calls"):
                contenu += " " + ", ".join(a.get("function", {}).get("name", "?") for a in m["tool_calls"])
            if contenu:
                lignes.append(f"{m['role']} : {contenu[:1200]}")
        transcription = "\n".join(lignes)
        maximum = int(0.5 * int(self.cfg.num_ctx) * 3.5)
        transcription = transcription[-maximum:]
        try:
            rep = self.client.chat_complet(
                self.cfg.modele,
                [{"role": "user", "content": PROMPT_RESUME.format(transcription=transcription)}],
                self._options(),
                False if self.supporte_reflexion else None,
                self.cfg.keep_alive,
            )
            resume = (rep.get("message") or {}).get("content", "")
            resume = re.sub(r"<think>.*?</think>", "", resume, flags=re.DOTALL).strip()
        except OllamaErreur as e:
            self.ui.erreur(f"  Résumé impossible ({e}) : j'efface simplement les anciens échanges.")
            resume = "(résumé indisponible)"
        suite = self.messages[self._debut_tour:]
        self.messages = [
            self.messages[0],
            {"role": "user", "content": f"Résumé de notre conversation jusqu'ici :\n{resume}"},
            {"role": "assistant", "content": "Compris, je reprends à partir de ce résumé."},
        ] + suite
        self._debut_tour = 3
        self.contexte_utilise = 0
        return True
