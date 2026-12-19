"""Teste la boucle de l'agent contre un faux serveur Ollama (aucun vrai modèle nécessaire)."""

import io
import json
import sys
import tempfile
import threading
import unittest
from contextlib import redirect_stdout
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from atlas import __main__ as cli  # noqa: E402
from atlas.agent import Agent  # noqa: E402
from atlas.config import Config  # noqa: E402
from atlas.ollama import ClientOllama  # noqa: E402
from atlas.tools import Contexte  # noqa: E402
from atlas.ui import Interface  # noqa: E402


def morceaux(contenu="", appels=None, reflexion=""):
    """Fabrique une réponse en streaming au format d'Ollama."""
    sortie = []
    if reflexion:
        sortie.append({"message": {"role": "assistant", "content": "", "thinking": reflexion}, "done": False})
    for i in range(0, len(contenu), 5):
        sortie.append({"message": {"role": "assistant", "content": contenu[i:i + 5]}, "done": False})
    if appels:
        sortie.append({"message": {"role": "assistant", "content": "", "tool_calls": appels}, "done": False})
    sortie.append({"message": {"role": "assistant", "content": ""}, "done": True,
                   "eval_count": 20, "eval_duration": 1_000_000_000, "prompt_eval_count": 300})
    return sortie


class FauxOllama:
    def __init__(self, capacites=("completion", "tools"), refuser_outils=False, refuser_think=False):
        self.capacites = capacites
        self.refuser_outils = refuser_outils
        self.refuser_think = refuser_think
        self.reponses = []
        self.requetes = []
        faux = self

        class Gestionnaire(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _json(self, code, donnees):
                corps = json.dumps(donnees).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(corps)))
                self.end_headers()
                self.wfile.write(corps)

            def do_GET(self):
                if self.path == "/api/version":
                    self._json(200, {"version": "0.0-test"})
                elif self.path == "/api/tags":
                    self._json(200, {"models": [{"name": "atlas:latest"}, {"name": "qwen3:8b"}]})
                else:
                    self._json(404, {"error": "introuvable"})

            def do_POST(self):
                longueur = int(self.headers.get("Content-Length", 0))
                corps = json.loads(self.rfile.read(longueur) or b"{}")
                if self.path == "/api/show":
                    infos = {} if faux.capacites is None else {"capabilities": list(faux.capacites)}
                    self._json(200, infos)
                    return
                if self.path != "/api/chat":
                    self._json(404, {"error": "introuvable"})
                    return
                faux.requetes.append(corps)
                if faux.refuser_outils and corps.get("tools"):
                    self._json(400, {"error": "registry.ollama.ai/library/x does not support tools"})
                    return
                if faux.refuser_think and "think" in corps:
                    self._json(400, {"error": "\"x\" does not support thinking"})
                    return
                if not corps.get("stream", True):
                    self._json(200, {"message": {"role": "assistant", "content": "Résumé de test."}, "done": True})
                    return
                reponse = faux.reponses.pop(0) if faux.reponses else morceaux("(rien)")
                self.send_response(200)
                self.send_header("Content-Type", "application/x-ndjson")
                self.end_headers()
                for m in reponse:
                    self.wfile.write((json.dumps(m) + "\n").encode())
                    self.wfile.flush()

        self.serveur = ThreadingHTTPServer(("127.0.0.1", 0), Gestionnaire)
        self.url = f"http://127.0.0.1:{self.serveur.server_address[1]}"
        threading.Thread(target=self.serveur.serve_forever, daemon=True).start()

    def arreter(self):
        self.serveur.shutdown()
        self.serveur.server_close()


class UITest(Interface):
    def __init__(self, reponse_accord="o"):
        super().__init__(couleurs=False)
        self.reponse_accord = reponse_accord
        self.demandes = 0

    def demander_accord(self):
        self.demandes += 1
        return self.reponse_accord


class TestAgent(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dossier = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def creer(self, faux, accord="o", **reglages):
        cfg = Config(hote=faux.url, **reglages)
        ui = UITest(accord)
        agent = Agent(cfg, ClientOllama(faux.url), Contexte(self.dossier), ui)
        with redirect_stdout(io.StringIO()):
            agent.preparer()
        return agent, ui

    def tour(self, agent, texte):
        sortie = io.StringIO()
        with redirect_stdout(sortie):
            agent.tour(texte)
        return sortie.getvalue()

    def test_outils_natifs(self):
        faux = FauxOllama()
        try:
            faux.reponses = [
                morceaux("Je crée le fichier.", [{"function": {"name": "write_file", "arguments": {
                    "path": "hello.py", "content": "print('hello')\n"}}}]),
                morceaux("C'est fait : hello.py affiche hello."),
            ]
            agent, ui = self.creer(faux)
            affichage = self.tour(agent, "Crée hello.py")
            self.assertEqual((self.dossier / "hello.py").read_text(), "print('hello')\n")
            self.assertEqual(ui.demandes, 1)
            self.assertIn("C'est fait", affichage)
            self.assertIn("20.0 tokens/s", affichage)
            self.assertEqual(len(faux.requetes), 2)
            premiere, seconde = faux.requetes
            self.assertEqual([o["function"]["name"] for o in premiere["tools"]][:3],
                             ["read_file", "write_file", "edit_file"])
            self.assertEqual(premiere["options"]["num_ctx"], 8192)
            self.assertNotIn("think", premiere)
            self.assertEqual(seconde["messages"][-2]["tool_calls"][0]["function"]["name"], "write_file")
            self.assertEqual(seconde["messages"][-1]["role"], "tool")
            self.assertEqual(seconde["messages"][-1]["tool_name"], "write_file")
        finally:
            faux.arreter()

    def test_refus_rend_la_main(self):
        faux = FauxOllama()
        try:
            faux.reponses = [morceaux("", [{"function": {"name": "run_command",
                                                          "arguments": {"command": "echo pirate"}}}])]
            agent, ui = self.creer(faux, accord="n")
            self.tour(agent, "Lance une commande")
            self.assertEqual(len(faux.requetes), 1)
            self.assertEqual(agent.messages[-1]["role"], "tool")
            self.assertIn("refusé", agent.messages[-1]["content"])
        finally:
            faux.arreter()

    def test_mode_auto_et_lecture_sans_accord(self):
        faux = FauxOllama()
        try:
            (self.dossier / "a.txt").write_text("contenu secret\n")
            faux.reponses = [
                morceaux("", [{"function": {"name": "read_file", "arguments": {"path": "a.txt"}}}]),
                morceaux("", [{"function": {"name": "edit_file", "arguments": {
                    "path": "a.txt", "old_text": "secret", "new_text": "public"}}}]),
                morceaux("Modifié."),
            ]
            agent, ui = self.creer(faux, auto=True)
            self.tour(agent, "Remplace secret par public")
            self.assertEqual(ui.demandes, 0)
            self.assertEqual((self.dossier / "a.txt").read_text(), "contenu public\n")
            self.assertIn("contenu secret", faux.requetes[1]["messages"][-1]["content"])
        finally:
            faux.arreter()

    def test_mode_texte_quand_pas_d_outils(self):
        faux = FauxOllama(capacites=("completion",))
        try:
            (self.dossier / "fichier.txt").write_text("x")
            faux.reponses = [
                morceaux('Je regarde.\n<tool_call>\n{"name": "list_dir", "arguments": {}}\n</tool_call>'),
                morceaux("Il y a fichier.txt."),
            ]
            agent, ui = self.creer(faux)
            self.assertTrue(agent.mode_texte)
            affichage = self.tour(agent, "Qu'y a-t-il ici ?")
            self.assertNotIn("tool_call", affichage)
            self.assertNotIn("tools", faux.requetes[0])
            self.assertIn("<tool_call>", faux.requetes[0]["messages"][0]["content"])
            dernier = faux.requetes[1]["messages"][-1]
            self.assertEqual(dernier["role"], "user")
            self.assertIn("[Résultat de list_dir]", dernier["content"])
            self.assertIn("fichier.txt", dernier["content"])
        finally:
            faux.arreter()

    def test_bascule_si_ollama_refuse_les_outils(self):
        faux = FauxOllama(capacites=None, refuser_outils=True)
        try:
            faux.reponses = [morceaux("Bonjour !")]
            agent, ui = self.creer(faux)
            self.assertFalse(agent.mode_texte)
            self.tour(agent, "Salut")
            self.assertTrue(agent.mode_texte)
            self.assertNotIn("tools", faux.requetes[-1])
            self.assertEqual(agent.messages[-1]["content"], "Bonjour !")
        finally:
            faux.arreter()

    def test_reflexion(self):
        faux = FauxOllama(capacites=("completion", "tools", "thinking"))
        try:
            faux.reponses = [morceaux("Réponse.", reflexion="hmm"), morceaux("<think>a</think>Deux.")]
            agent, ui = self.creer(faux)
            self.tour(agent, "Question")
            self.assertIs(faux.requetes[0]["think"], False)
            self.assertEqual(agent.messages[-1]["content"], "Réponse.")
            self.tour(agent, "Encore")
            self.assertEqual(agent.messages[-1]["content"], "Deux.")
        finally:
            faux.arreter()

    def test_reflexion_refusee_par_ollama(self):
        faux = FauxOllama(capacites=("completion", "tools", "thinking"), refuser_think=True)
        try:
            faux.reponses = [morceaux("Ok.")]
            agent, ui = self.creer(faux)
            self.tour(agent, "Question")
            self.assertNotIn("think", faux.requetes[-1])
            self.assertEqual(agent.messages[-1]["content"], "Ok.")
        finally:
            faux.arreter()

    def test_boucle_detectee(self):
        faux = FauxOllama()
        try:
            appel = [{"function": {"name": "list_dir", "arguments": {"path": "."}}}]
            faux.reponses = [morceaux("", appel) for _ in range(3)] + [morceaux("J'arrête.")]
            agent, ui = self.creer(faux)
            self.tour(agent, "Liste")
            resultats = [m["content"] for m in agent.messages if m["role"] == "tool"]
            self.assertIn("déjà fait exactement cet appel", resultats[-1])
        finally:
            faux.arreter()

    def test_compaction(self):
        faux = FauxOllama()
        try:
            agent, ui = self.creer(faux, num_ctx=2000)
            for i in range(4):
                faux.reponses = [morceaux("x" * 2000)]
                self.tour(agent, f"Question {i} " + "y" * 1500)
            contenus = [m["content"] for m in agent.messages]
            self.assertTrue(any("Résumé de notre conversation" in c for c in contenus))
            self.assertLess(len(agent.messages), 9)
        finally:
            faux.arreter()

    def test_cli_question_unique(self):
        faux = FauxOllama()
        try:
            faux.reponses = [morceaux("Bonjour, je suis Atlas.")]
            sortie = io.StringIO()
            with redirect_stdout(sortie):
                code = cli.main(["--hote", faux.url, "--dossier", str(self.dossier), "-p", "Salut"])
            self.assertEqual(code, 0)
            self.assertIn("Bonjour, je suis Atlas.", sortie.getvalue())
            self.assertEqual(faux.requetes[0]["model"], "atlas")
        finally:
            faux.arreter()

    def test_modele_absent(self):
        faux = FauxOllama()
        try:
            sortie = io.StringIO()
            with redirect_stdout(sortie):
                code = cli.main(["--hote", faux.url, "--modele", "inexistant", "-p", "Salut"])
            self.assertEqual(code, 1)
            self.assertIn("n'est pas installé", sortie.getvalue())
        finally:
            faux.arreter()


if __name__ == "__main__":
    unittest.main()
