#!/usr/bin/env bash
# ===== Installation d'Atlas (assistant IA local) pour macOS et Linux =====
set -e
cd "$(dirname "$0")"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 est introuvable. Installe-le (https://www.python.org/downloads/) puis relance."
  exit 1
fi

if ! command -v ollama >/dev/null 2>&1 && [ ! -x /Applications/Ollama.app/Contents/Resources/ollama ]; then
  echo "Ollama n'est pas installé."
  if [ "$(uname)" = "Darwin" ]; then
    echo "Installe-le depuis https://ollama.com/download (ou : brew install ollama), puis relance."
  else
    echo "Installe-le avec la commande officielle :"
    echo "  curl -fsSL https://ollama.com/install.sh | sh"
    echo "puis relance ce script."
  fi
  exit 1
fi

python3 installer.py "$@"
