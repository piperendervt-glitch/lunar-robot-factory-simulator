@echo off
rem Opens developer mode in Chrome. Close this window to stop the local server.
cd /d "%~dp0"
title Lunar Robot Factory Simulator - VR debug
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
node serve-vr.mjs 8089 --debug
if errorlevel 1 pause
