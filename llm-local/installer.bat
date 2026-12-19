@echo off
rem ===== Installation d'Atlas (assistant IA local) pour Windows =====
setlocal
cd /d "%~dp0"
echo.
echo === Installation d'Atlas ===
echo.

rem --- 1. Python ---
set "PY="
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if not defined PY (
  python --version >nul 2>nul
  if not errorlevel 1 set "PY=python"
)
if not defined PY (
  echo Python est introuvable. Installation de Python 3.12 avec winget...
  winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
  if errorlevel 1 goto pas_python
  echo.
  echo Python est installe. Ferme cette fenetre puis relance installer.bat.
  pause
  exit /b 0
)

rem --- 2. Ollama ---
where ollama >nul 2>nul
if not errorlevel 1 goto lancer
if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" goto ajouter_chemin
echo Ollama est introuvable. Installation d'Ollama avec winget...
winget install -e --id Ollama.Ollama --accept-package-agreements --accept-source-agreements
if errorlevel 1 goto pas_ollama
:ajouter_chemin
set "PATH=%LOCALAPPDATA%\Programs\Ollama;%PATH%"

:lancer
rem --- 3. Diagnostic, telechargement du modele et creation d'Atlas ---
%PY% installer.py %*
echo.
pause
exit /b 0

:pas_python
echo.
echo Impossible d'installer Python automatiquement.
echo Installe-le depuis https://www.python.org/downloads/
echo IMPORTANT : coche la case "Add python.exe to PATH" pendant l'installation.
pause
exit /b 1

:pas_ollama
echo.
echo Impossible d'installer Ollama automatiquement.
echo Installe-le depuis https://ollama.com/download puis relance installer.bat.
pause
exit /b 1
