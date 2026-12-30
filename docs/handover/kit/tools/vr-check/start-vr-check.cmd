@echo off
rem Opens the VR check in Chrome. Close this window to stop it.
cd /d "%~dp0"
title VR check
node serve.mjs 8095
if errorlevel 1 pause
