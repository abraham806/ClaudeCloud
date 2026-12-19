"""Diagnostic de ta machine : processeur, mémoire, carte graphique, disque, Ollama...
et recommandation du modèle le mieux adapté.

Utilisation :  python verifier_machine.py         (rapport lisible)
               python verifier_machine.py --json  (rapport pour les scripts)
"""

from __future__ import annotations

import json
import os
import platform
import re
import shutil
import subprocess
import sys
from pathlib import Path

# Modèles proposés (famille Qwen3 : bons en français, en code, et compatibles avec les outils).
# Taille = téléchargement en quantification 4 bits.
CATALOGUE = {
    "qwen3:0.6b": (0.5, "très petit, pour machines modestes"),
    "qwen3:1.7b": (1.4, "petit, rapide, assez limité"),
    "qwen3:4b": (2.6, "bon compromis pour 4 Go de mémoire graphique"),
    "qwen3:8b": (5.2, "bon niveau général et en code"),
    "qwen3:14b": (9.3, "plus intelligent, demande 12 Go de mémoire graphique"),
    "qwen3:30b": (19.0, "MoE 30B (3B actifs) : très bon et rapide pour sa taille"),
    "gpt-oss:20b": (14.0, "modèle ouvert d'OpenAI (MoE), très bon raisonnement, lourd"),
}


def _executer(cmd, delai=30) -> str:
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, errors="replace", timeout=delai)
        return res.stdout.strip() if res.returncode == 0 else ""
    except (OSError, subprocess.SubprocessError):
        return ""


# ====================================================================== collecte

_PS_WINDOWS = r"""
$cs = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object { @{ nom = [string]$_.Name; ram = [int64]$_.AdapterRAM } })
$vram = @()
try {
  Get-ItemProperty -Path 'HKLM:\SYSTEM\ControlSet001\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0*' -ErrorAction SilentlyContinue | ForEach-Object {
    $taille = $_.'HardwareInformation.qwMemorySize'
    if ($taille) { $vram += @{ nom = [string]$_.DriverDesc; ram = [int64]$taille } }
  }
} catch {}
$bd = $null
if ($bios.ReleaseDate) { $bd = $bios.ReleaseDate.ToString('yyyy-MM-dd') }
@{ fabricant = [string]$cs.Manufacturer; modele = [string]$cs.Model; bios_date = $bd;
   cpu = [string]$cpu.Name; coeurs = $cpu.NumberOfCores; threads = $cpu.NumberOfLogicalProcessors;
   gpus = $gpus; vram = $vram } | ConvertTo-Json -Depth 4 -Compress
"""


def _ram_windows() -> float:
    import ctypes

    class MEMORYSTATUSEX(ctypes.Structure):
        _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]

    etat = MEMORYSTATUSEX()
    etat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
    ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(etat))
    return etat.ullTotalPhys / 1024 ** 3


def _gpus_nvidia() -> list:
    sortie = _executer(["nvidia-smi", "--query-gpu=name,memory.total,driver_version",
                        "--format=csv,noheader,nounits"])
    gpus = []
    for ligne in sortie.splitlines():
        parties = [p.strip() for p in ligne.split(",")]
        if len(parties) >= 2:
            try:
                gpus.append({"nom": parties[0], "vram_go": round(float(parties[1]) / 1024, 1),
                             "pilote": parties[2] if len(parties) > 2 else "", "source": "nvidia-smi"})
            except ValueError:
                pass
    return gpus


def collecter() -> dict:
    info = {
        "systeme": f"{platform.system()} {platform.release()}",
        "architecture": platform.machine(),
        "python": platform.python_version(),
        "fabricant": "", "modele": "", "bios_date": "",
        "cpu": platform.processor() or "", "coeurs": os.cpu_count(), "threads": os.cpu_count(),
        "ram_go": 0.0, "gpus": [], "apple_silicon": False,
    }
    systeme = platform.system()

    if systeme == "Windows":
        try:
            info["ram_go"] = round(_ram_windows(), 1)
        except Exception:
            pass
        brut = _executer(["powershell", "-NoProfile", "-NonInteractive", "-Command", _PS_WINDOWS], 60)
        try:
            d = json.loads(brut) if brut else {}
        except ValueError:
            d = {}
        for cle in ("fabricant", "modele", "bios_date", "cpu", "coeurs", "threads"):
            if d.get(cle):
                info[cle] = d[cle]
        info["gpus"] = _gpus_nvidia()
        if not info["gpus"]:
            registre = {g["nom"]: g["ram"] for g in (d.get("vram") or []) if isinstance(g, dict)}
            for g in d.get("gpus") or []:
                if not isinstance(g, dict):
                    continue
                ram = registre.get(g.get("nom"), g.get("ram") or 0)
                info["gpus"].append({"nom": g.get("nom", "?"), "vram_go": round(ram / 1024 ** 3, 1),
                                     "source": "Windows"})

    elif systeme == "Linux":
        try:
            for ligne in Path("/proc/meminfo").read_text().splitlines():
                if ligne.startswith("MemTotal:"):
                    info["ram_go"] = round(int(ligne.split()[1]) / 1024 ** 2, 1)
            for ligne in Path("/proc/cpuinfo").read_text().splitlines():
                if ligne.startswith("model name"):
                    info["cpu"] = ligne.split(":", 1)[1].strip()
                    break
        except OSError:
            pass
        dmi = Path("/sys/class/dmi/id")
        for cle, fichier in (("fabricant", "sys_vendor"), ("modele", "product_name"), ("bios_date", "bios_date")):
            try:
                info[cle] = (dmi / fichier).read_text().strip()
            except OSError:
                pass
        info["gpus"] = _gpus_nvidia()

    elif systeme == "Darwin":
        info["modele"] = _executer(["sysctl", "-n", "hw.model"])
        info["fabricant"] = "Apple"
        info["cpu"] = _executer(["sysctl", "-n", "machdep.cpu.brand_string"]) or info["cpu"]
        try:
            info["ram_go"] = round(int(_executer(["sysctl", "-n", "hw.memsize"])) / 1024 ** 3, 1)
        except ValueError:
            pass
        info["apple_silicon"] = platform.machine() == "arm64"

    try:
        libre = shutil.disk_usage(Path(__file__).resolve().anchor or "/").free
        info["disque_libre_go"] = round(libre / 1024 ** 3, 1)
    except OSError:
        info["disque_libre_go"] = None

    info["ollama_installe"] = bool(shutil.which("ollama")) or _ollama_windows_par_defaut() is not None
    return info


def _ollama_windows_par_defaut():
    if platform.system() != "Windows":
        return None
    chemin = Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Ollama" / "ollama.exe"
    return chemin if chemin.exists() else None


# ====================================================================== analyse

def annee_processeur(cpu: str):
    """Estime l'année de sortie du processeur à partir de son nom."""
    cpu = cpu or ""
    m = re.search(r"i[3579]-(\d{4,5})", cpu)
    if m:
        num = m.group(1)
        gen = int(num[:2]) if len(num) == 5 else int(num[0])
        annees = {2: 2011, 3: 2012, 4: 2013, 5: 2015, 6: 2015, 7: 2017, 8: 2018,
                  9: 2019, 10: 2020, 11: 2021, 12: 2022, 13: 2023, 14: 2024}
        if gen in annees:
            return gen, annees[gen], f"Intel Core de {gen}e génération"
    if re.search(r"Core\(TM\) Ultra|Core Ultra", cpu):
        return None, 2023, "Intel Core Ultra"
    m = re.search(r"Ryzen \d+ (\d)\d{3}", cpu)
    if m:
        serie = int(m.group(1))
        annees = {1: 2017, 2: 2018, 3: 2019, 4: 2020, 5: 2021, 6: 2022, 7: 2023, 8: 2024, 9: 2024}
        if serie in annees:
            return serie, annees[serie], f"AMD Ryzen série {serie}000"
    if re.search(r"Apple M(\d)", cpu):
        n = int(re.search(r"Apple M(\d)", cpu).group(1))
        return n, {1: 2020, 2: 2022, 3: 2023, 4: 2024, 5: 2025}.get(n), f"Apple M{n}"
    return None, None, ""


def memoire_graphique(info: dict) -> float:
    """Mémoire utilisable par le modèle sur le GPU (Go)."""
    if info.get("apple_silicon"):
        return round(info.get("ram_go", 0) * 0.65, 1)  # mémoire unifiée partagée
    dediees = [g.get("vram_go", 0) for g in info.get("gpus", [])
               if any(m in g.get("nom", "") for m in ("NVIDIA", "GeForce", "RTX", "GTX", "Radeon RX", "Quadro"))]
    return max(dediees) if dediees else 0.0


def recommander(info: dict) -> dict:
    vram = memoire_graphique(info)
    ram = info.get("ram_go", 0) or 0
    alternatives = []
    if vram >= 20:
        modele, ctx, vitesse = "qwen3:30b", 16384, "rapide"
        alternatives = ["qwen3:14b", "gpt-oss:20b"]
    elif vram >= 11:
        modele, ctx, vitesse = "qwen3:14b", 16384 if vram >= 14 else 8192, "rapide"
        alternatives = ["qwen3:8b", "gpt-oss:20b"]
    elif vram >= 7:
        modele, ctx, vitesse = "qwen3:8b", 8192, "rapide"
        alternatives = ["qwen3:4b"] + (["gpt-oss:20b"] if ram >= 15 else [])
    elif vram >= 5.5:
        modele, ctx, vitesse = "qwen3:8b", 8192, "correcte (le modèle déborde un peu sur la RAM)"
        alternatives = ["qwen3:4b"]
    elif vram >= 3.5:
        modele, ctx, vitesse = "qwen3:4b", 8192, "rapide"
        alternatives = ["qwen3:8b (plus intelligent mais plus lent sur ta machine)"]
    elif ram >= 15:  # une machine "16 Go" annonce souvent 15,7 à 15,9 Go
        modele, ctx, vitesse = "qwen3:4b", 8192, "lente (sans carte graphique, tout passe par le processeur)"
        alternatives = ["qwen3:1.7b (plus rapide)"]
    elif ram >= 7.5:
        modele, ctx, vitesse = "qwen3:1.7b", 4096, "lente"
        alternatives = ["qwen3:0.6b"]
    else:
        modele, ctx, vitesse = "qwen3:0.6b", 4096, "lente"
    return {"modele": modele, "num_ctx": ctx, "vitesse": vitesse, "vram_go": vram,
            "taille_go": CATALOGUE.get(modele, (0, ""))[0], "alternatives": alternatives}


# ====================================================================== rapport

def rapport(info: dict, reco: dict) -> str:
    l = []
    l.append("=== Diagnostic de ta machine ===")
    if info.get("modele"):
        l.append(f"Ordinateur      : {info.get('fabricant', '')} {info['modele']}".rstrip())
    l.append(f"Système         : {info['systeme']} ({info['architecture']})")
    l.append(f"Processeur      : {info.get('cpu') or 'inconnu'} ({info.get('coeurs')} cœurs / {info.get('threads')} threads)")
    gen, annee, nom = annee_processeur(info.get("cpu", ""))
    if annee:
        l.append(f"                  -> {nom}, sorti vers {annee}")
    if info.get("bios_date"):
        l.append(f"Date du BIOS    : {info['bios_date']} (date de la dernière mise à jour du BIOS)")
    l.append(f"Mémoire vive    : {info.get('ram_go', 0)} Go (RAM)")
    if info.get("gpus"):
        for g in info["gpus"]:
            vram = f"{g.get('vram_go', 0)} Go de mémoire graphique" if g.get("vram_go") else "mémoire inconnue"
            l.append(f"Carte graphique : {g.get('nom')} - {vram}")
    elif info.get("apple_silicon"):
        l.append(f"Carte graphique : intégrée Apple (mémoire unifiée, ~{reco['vram_go']} Go utilisables)")
    else:
        l.append("Carte graphique : aucune carte NVIDIA détectée")
    if info.get("disque_libre_go") is not None:
        l.append(f"Disque libre    : {info['disque_libre_go']} Go")
    l.append(f"Ollama          : {'installé' if info.get('ollama_installe') else 'pas encore installé'}")
    l.append("")
    l.append("=== Recommandation ===")
    taille = reco["taille_go"]
    l.append(f"Modèle conseillé : {reco['modele']}  (~{taille} Go, {CATALOGUE.get(reco['modele'], (0, ''))[1]})")
    l.append(f"Vitesse attendue : {reco['vitesse']}")
    l.append(f"Mémoire de travail (contexte) : {reco['num_ctx']} tokens")
    if reco["alternatives"]:
        l.append("Autres modèles à essayer : " + ", ".join(reco["alternatives"]))
    if info.get("disque_libre_go") is not None and info["disque_libre_go"] < taille + 5:
        l.append(f"ATTENTION : il te faut au moins {taille + 5:.0f} Go libres sur le disque.")
    if info.get("gpus") and any(g.get("source") == "Windows" for g in info["gpus"]):
        l.append("Remarque : nvidia-smi est introuvable. Installe/actualise le pilote NVIDIA "
                 "(GeForce Experience ou nvidia.com) pour qu'Ollama utilise la carte graphique.")
    return "\n".join(l)


def main():
    info = collecter()
    reco = recommander(info)
    if "--json" in sys.argv:
        print(json.dumps({"machine": info, "recommandation": reco}, ensure_ascii=False, indent=2))
    else:
        print(rapport(info, reco))


if __name__ == "__main__":
    main()
