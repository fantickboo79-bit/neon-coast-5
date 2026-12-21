@echo off
title GTA VI Web Edition - server
where node >nul 2>nul
if %errorlevel%==0 (
  node "%~dp0server.mjs"
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
)
pause
