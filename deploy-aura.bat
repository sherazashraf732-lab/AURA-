@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\deploy-vercel.ps1"
if errorlevel 1 pause
