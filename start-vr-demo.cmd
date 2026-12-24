@echo off
rem Opens the VR spacewalk trial in Chrome. Close this window to stop it.
cd /d "%~dp0"
title Lunar Robot Factory Simulator - VR spacewalk
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
node serve-vr.mjs 8088 --walk
if errorlevel 1 pause
