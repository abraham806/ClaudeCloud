@echo off
rem ===== Diagnostic de la machine : processeur, RAM, carte graphique... =====
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python verifier_machine.py
) else (
  py -3 verifier_machine.py
)
echo.
pause
