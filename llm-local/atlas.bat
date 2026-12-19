@echo off
rem ===== Lance Atlas, l'assistant IA local =====
rem Utilisation : atlas.bat                      (travaille dans le dossier courant)
rem               atlas.bat --dossier C:\MonProjet
rem               atlas.bat --modele qwen3:4b
setlocal
set "PYTHONPATH=%~dp0.;%PYTHONPATH%"
where py >nul 2>nul
if errorlevel 1 (
  python -m atlas %*
) else (
  py -3 -m atlas %*
)
if errorlevel 1 pause
