@echo off
rem Opens the Earth test yard in Chrome with a link to a rover. Close this window to stop it.
cd /d "%~dp0"
title Lunar Robot Factory Simulator - rover desk
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
node serve-vr.mjs 8090 --rover
if errorlevel 1 pause
