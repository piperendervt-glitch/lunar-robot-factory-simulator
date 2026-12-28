@echo off
rem Opens the VR visit to the base in Chrome and records it: head, hands and
rem microphone go into the folder recordings on this PC. Close this window to stop.
cd /d "%~dp0"
chcp 65001 >nul
title Lunar Robot Factory Simulator - VR visit, recording
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
node serve-vr.mjs 8087 --visit --record
if errorlevel 1 pause
