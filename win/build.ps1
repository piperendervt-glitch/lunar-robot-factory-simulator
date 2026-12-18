param([string]$Zig = 'zig')
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
  & npm.cmd ci
  if ($LASTEXITCODE) { throw 'npm ci failed' }
  & node build.mjs
  if ($LASTEXITCODE) { throw 'HTML build failed' }
  & $Zig cc -target x86_64-windows-gnu -Os -municode '-Wl,--subsystem,windows' -s win/launch.c -lshlwapi -lshell32 -luser32 -o play/LunarRobotFactorySimulator.exe
  if ($LASTEXITCODE) { throw 'Windows launcher build failed' }
  Copy-Item -LiteralPath 'THIRD-PARTY.txt','README.md','LICENSE' -Destination 'play'
} finally { Pop-Location }
