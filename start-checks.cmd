@echo off
rem Opens the system tests with the debug saves in Chrome. Close this window to stop it.
cd /d "%~dp0"
title Lunar Robot Factory Simulator - system tests
where node >nul 2>nul || (echo Node.js is needed: https://nodejs.org/ & pause & exit /b 1)
node serve-vr.mjs 8131 --checks
if errorlevel 1 pause
