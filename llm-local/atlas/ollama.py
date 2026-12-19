"""Petit client pour l'API HTTP d'Ollama (bibliothèque standard uniquement).

Documentation de l'API : https://github.com/ollama/ollama/blob/main/docs/api.md
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Iterator, Optional
from urllib.parse import urlsplit


class OllamaErreur(Exception):
    def __init__(self, message: str, statut: Optional[int] = None):
        super().__init__(message)
        self.statut = statut


def _est_local(hote: str) -> bool:
    nom = (urlsplit(hote).hostname or "").lower()
    return nom in ("localhost", "127.0.0.1", "::1") or nom.endswith(".localhost")


class ClientOllama:
    def __init__(self, hote: str = "http://127.0.0.1:11434", timeout: float = 600):
        self.hote = hote.rstrip("/")
        self.timeout = timeout
        # Pour un serveur local, on ignore les proxys du système : sinon un proxy
        # d'entreprise (ou celui configuré dans Windows) peut bloquer 127.0.0.1.
        if _est_local(self.hote):
            self._ouvreur = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        else:
            self._ouvreur = urllib.request.build_opener()

    # ------------------------------------------------------------------ bas niveau
    def _requete(self, methode: str, chemin: str, corps: Optional[dict] = None,
                 timeout: Optional[float] = None):
        donnees = json.dumps(corps).encode("utf-8") if corps is not None else None
        req = urllib.request.Request(
            self.hote + chemin,
            data=donnees,
            method=methode,
            headers={"Content-Type": "application/json"},
        )
        try:
            return self._ouvreur.open(req, timeout=timeout or self.timeout)
        except urllib.error.HTTPError as e:
            texte = e.read().decode("utf-8", "replace")
            try:
                texte = json.loads(texte).get("error", texte)
            except ValueError:
                pass
            raise OllamaErreur(texte or f"Erreur HTTP {e.code}", e.code) from None
        except urllib.error.URLError as e:
            raise OllamaErreur(
                f"Impossible de joindre Ollama sur {self.hote} ({e.reason}).\n"
                "Vérifie qu'Ollama est lancé (icône dans la barre des tâches, "
                "ou commande `ollama serve`)."
            ) from None
        except (TimeoutError, OSError) as e:
            raise OllamaErreur(f"Ollama ne répond pas ({e}).") from None

    def _json(self, methode: str, chemin: str, corps: Optional[dict] = None,
              timeout: Optional[float] = None) -> dict:
        with self._requete(methode, chemin, corps, timeout) as rep:
            return json.loads(rep.read().decode("utf-8"))

    # ------------------------------------------------------------------ infos
    def version(self) -> str:
        return self._json("GET", "/api/version", timeout=10).get("version", "?")

    def modeles(self) -> list:
        """Noms des modèles installés localement (ex. ["qwen3:8b", "atlas:latest"])."""
        donnees = self._json("GET", "/api/tags", timeout=30)
        return [m.get("name") or m.get("model") for m in donnees.get("models", [])]

    def infos(self, modele: str) -> dict:
        return self._json("POST", "/api/show", {"model": modele}, timeout=60)

    def capacites(self, modele: str) -> Optional[set]:
        """Ex. {"completion", "tools", "thinking"}. None si la version d'Ollama ne le dit pas."""
        caps = self.infos(modele).get("capabilities")
        return set(caps) if isinstance(caps, list) else None

    # ------------------------------------------------------------------ chat
    @staticmethod
    def _corps_chat(modele, messages, outils, options, think, keep_alive, stream) -> dict:
        corps = {"model": modele, "messages": messages, "stream": stream}
        if outils:
            corps["tools"] = outils
        if options:
            corps["options"] = options
        if think is not None:
            corps["think"] = think
        if keep_alive:
            corps["keep_alive"] = keep_alive
        return corps

    def chat(self, modele: str, messages: list, outils: Optional[list] = None,
             options: Optional[dict] = None, think=None,
             keep_alive: Optional[str] = None) -> Iterator[dict]:
        """Envoie la conversation et renvoie les morceaux de réponse au fil de l'eau."""
        corps = self._corps_chat(modele, messages, outils, options, think, keep_alive, True)
        rep = self._requete("POST", "/api/chat", corps)
        try:
            for ligne in rep:
                ligne = ligne.strip()
                if not ligne:
                    continue
                morceau = json.loads(ligne.decode("utf-8"))
                if morceau.get("error"):
                    raise OllamaErreur(morceau["error"])
                yield morceau
                if morceau.get("done"):
                    break
        finally:
            rep.close()

    def chat_complet(self, modele: str, messages: list, options: Optional[dict] = None,
                     think=None, keep_alive: Optional[str] = None) -> dict:
        """Version sans streaming : renvoie la réponse entière d'un coup."""
        corps = self._corps_chat(modele, messages, None, options, think, keep_alive, False)
        return self._json("POST", "/api/chat", corps)
