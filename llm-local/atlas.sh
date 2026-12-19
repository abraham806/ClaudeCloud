#!/usr/bin/env bash
# ===== Lance Atlas, l'assistant IA local =====
# Utilisation : ./atlas.sh                      (travaille dans le dossier courant)
#               ./atlas.sh --dossier ~/MonProjet
ICI="$(cd "$(dirname "$0")" && pwd)"
export PYTHONPATH="$ICI${PYTHONPATH:+:$PYTHONPATH}"
exec python3 -m atlas "$@"
