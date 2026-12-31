@echo off
setlocal
cd /d "%~dp0"
node tools\page.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "$page = [uri]::new((Resolve-Path -LiteralPath 'play\LunarRobotFactorySimulator.html').Path); $url = $page.AbsoluteUri + '#cinematic'; Write-Host $url; Start-Process -FilePath 'chrome.exe' -ArgumentList '--new-window',$url -ErrorAction Stop"
if errorlevel 1 pause
