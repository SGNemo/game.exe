@echo off
chcp 65001 >nul
title Kruemelbruch
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js fehlt noch. Das wird einmalig gebraucht, um das Spiel zu starten.
  where winget >nul 2>nul
  if errorlevel 1 (
    echo Bitte die LTS-Version von https://nodejs.org installieren und danach diese Datei erneut doppelklicken.
    start https://nodejs.org
    pause
    exit /b 1
  )
  choice /c JN /m "Node.js jetzt automatisch installieren"
  if errorlevel 2 exit /b 1
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  echo.
  echo Fertig. Bitte dieses Fenster schliessen und Spiel-starten.bat noch einmal doppelklicken.
  pause
  exit /b 0
)
node tools\start.mjs
if errorlevel 1 pause
