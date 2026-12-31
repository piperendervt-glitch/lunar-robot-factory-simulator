@echo off
rem Opens the VR visit to the base in Chrome. Close this window to stop it.
cd /d "%~dp0"
title Lunar Robot Factory Simulator - VR visit
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
if /i "%~1"=="--vlog" goto vlog
if not "%~1"=="" (echo Usage: start-vr-trial.cmd [--vlog] & exit /b 1)
node serve-vr.mjs 8087 --visit
if errorlevel 1 pause
exit /b

:vlog
chcp 65001 >nul
title Lunar Robot Factory Simulator - Vlog / motion only
echo Vlog: recording headset and controls only. No microphone.
echo Exit with B twice. Wait for the saved message before closing this window.
node serve-vr.mjs 8087 --visit --vlog
if errorlevel 1 pause
