@echo off
rem Opens the VR visit that begins aboard the crew shuttle in Chrome. Close this window to stop it.
cd /d "%~dp0"
title Lunar Robot Factory Simulator - VR visit
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
node serve-vr.mjs 8087 --arrival
if errorlevel 1 pause
