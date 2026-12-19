import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from atlas import tools  # noqa: E402
from atlas.agent import FiltreBalises, lire_appel_texte  # noqa: E402
from atlas.config import normaliser_hote  # noqa: E402


class TestOutils(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dossier = Path(self.tmp.name)
        self.ctx = tools.Contexte(self.dossier)

    def tearDown(self):
        self.tmp.cleanup()

    def test_ecrire_lire(self):
        msg = tools.ecrire_fichier(self.ctx, "src/a.py", "print('a')\nprint('b')\n")
        self.assertIn("créé", msg)
        lu = tools.lire_fichier(self.ctx, "src/a.py")
        self.assertIn("1\tprint('a')", lu)
        self.assertIn("2 sur 2", lu)

    def test_lire_par_morceaux(self):
        tools.ecrire_fichier(self.ctx, "long.txt", "\n".join(f"ligne {i}" for i in range(1, 501)))
        lu = tools.lire_fichier(self.ctx, "long.txt", offset=10, limit=5)
        self.assertIn("10\tligne 10", lu)
        self.assertNotIn("15\tligne 15", lu)
        self.assertIn("offset=15", lu)

    def test_modifier(self):
        tools.ecrire_fichier(self.ctx, "a.py", "x = 1\ny = 2\n")
        tools.modifier_fichier(self.ctx, "a.py", "y = 2", "y = 3")
        self.assertEqual((self.dossier / "a.py").read_text(), "x = 1\ny = 3\n")

    def test_modifier_avec_numeros_de_ligne(self):
        tools.ecrire_fichier(self.ctx, "a.py", "x = 1\ny = 2\n")
        tools.modifier_fichier(self.ctx, "a.py", "    2\ty = 2", "    2\ty = 5")
        self.assertEqual((self.dossier / "a.py").read_text(), "x = 1\ny = 5\n")

    def test_modifier_conserve_crlf(self):
        (self.dossier / "w.txt").write_bytes(b"un\r\ndeux\r\n")
        tools.modifier_fichier(self.ctx, "w.txt", "un\ndeux", "un\nDEUX")
        self.assertEqual((self.dossier / "w.txt").read_bytes(), b"un\r\nDEUX\r\n")

    def test_modifier_erreurs(self):
        tools.ecrire_fichier(self.ctx, "a.py", "a\na\n")
        with self.assertRaises(tools.ErreurOutil):
            tools.modifier_fichier(self.ctx, "a.py", "zzz", "b")
        with self.assertRaises(tools.ErreurOutil):
            tools.modifier_fichier(self.ctx, "a.py", "a", "b")
        tools.modifier_fichier(self.ctx, "a.py", "a", "b", replace_all=True)
        self.assertEqual((self.dossier / "a.py").read_text(), "b\nb\n")

    def test_lister_trouver_chercher(self):
        tools.ecrire_fichier(self.ctx, "src/app.py", "def bonjour():\n    return 'salut'\n")
        tools.ecrire_fichier(self.ctx, "node_modules/x.py", "def bonjour(): pass\n")
        tools.ecrire_fichier(self.ctx, "README.md", "Bonjour\n")
        self.assertIn("src/", tools.lister_dossier(self.ctx, "."))
        trouves = tools.trouver_fichiers(self.ctx, "*.py")
        self.assertIn("app.py", trouves)
        self.assertNotIn("node_modules", trouves)
        self.assertIn("src", tools.trouver_fichiers(self.ctx, "src/**/*.py"))
        res = tools.chercher(self.ctx, r"def \w+")
        self.assertIn("app.py:1:", res)
        self.assertNotIn("node_modules", res)
        self.assertIn("README.md:1", tools.chercher(self.ctx, "bonjour", ignore_case=True))
        self.assertIn("texte exact", tools.chercher(self.ctx, "bonjour("))

    def test_commande(self):
        res = tools.lancer_commande(self.ctx, "echo coucou")
        self.assertIn("Code de sortie : 0", res)
        self.assertIn("coucou", res)

    def test_preparer_arguments(self):
        args = tools.preparer_arguments("read_file", '{"path": "a.py", "offset": "3"}')
        self.assertEqual(args, {"path": "a.py", "offset": 3})
        with self.assertRaises(tools.ErreurOutil):
            tools.preparer_arguments("read_file", {})
        with self.assertRaises(tools.ErreurOutil):
            tools.preparer_arguments("outil_inconnu", {})

    def test_executer_renvoie_erreur(self):
        texte, ok = tools.executer(self.ctx, "read_file", {"path": "absent.txt"})
        self.assertFalse(ok)
        self.assertIn("n'existe pas", texte)


class TestFiltre(unittest.TestCase):
    def morceler(self, texte, taille):
        f = FiltreBalises()
        sortie = []
        for i in range(0, len(texte), taille):
            sortie += f.ajouter(texte[i:i + taille])
        sortie += f.finir()
        res = {}
        for genre, contenu in sortie:
            res[genre] = res.get(genre, "") + contenu
        return res

    def test_reflexion_et_outil_coupes(self):
        texte = "<think>je réfléchis</think>Voici <b>gras</b>.<tool_call>{\"name\": \"list_dir\"}</tool_call>"
        for taille in (1, 2, 3, 7, 100):
            res = self.morceler(texte, taille)
            self.assertEqual(res["reflexion"], "je réfléchis")
            self.assertEqual(res["texte"], "Voici <b>gras</b>.")
            self.assertEqual(res["outil"], '{"name": "list_dir"}')

    def test_lire_appel_texte(self):
        appel = lire_appel_texte('```json\n{"name": "read_file", "arguments": {"path": "a"}}\n```')
        self.assertEqual(appel["function"]["name"], "read_file")
        self.assertEqual(appel["function"]["arguments"], {"path": "a"})
        self.assertIsNone(lire_appel_texte("pas du json"))


class TestConfig(unittest.TestCase):
    def test_hote(self):
        self.assertEqual(normaliser_hote("0.0.0.0"), "http://127.0.0.1:11434")
        self.assertEqual(normaliser_hote("localhost:1234"), "http://localhost:1234")
        self.assertEqual(normaliser_hote("http://127.0.0.1:11434/"), "http://127.0.0.1:11434")


if __name__ == "__main__":
    unittest.main()
