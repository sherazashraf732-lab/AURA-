@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update-cloudflare.ps1"
pause
