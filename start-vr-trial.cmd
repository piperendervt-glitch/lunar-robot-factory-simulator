@echo off
rem Guided visit. Saves motion by default, never microphone audio.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
if not "%~1"=="" if /i not "%~1"=="--vlog" (echo Usage: start-vr-trial.cmd & exit /b 1)
chcp 65001 >nul
title Lunar Robot Factory Simulator - Vlog / motion only
echo Vlog: automatic motion saving in VR. No microphone.
echo Press B twice on the right controller to finish at any time.
echo Wait for the saved message before closing this window.
node serve-vr.mjs 8087 --visit --vlog
if errorlevel 1 pause
