# One-line Windows x64 Installer for HJ COMMAND DECK v4.2 PRO
# Usage: irm https://raw.githubusercontent.com/HimanshuJangid555/HJ-SOC-Platform/main/install-windows.ps1 | iex

$ErrorActionPreference = "Stop"
$Repo = "HimanshuJangid555/HJ-SOC-Platform"
$Version = "v1.0.0"
$ExeName = "HJ-SOC-Platform-1.0.0-Windows-x64.exe"
$Url = "https://github.com/$Repo/releases/download/$Version/$ExeName"

$InstallDir = Join-Path $env:LOCALAPPDATA "HJCommandDeck"
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
$DestExe = Join-Path $InstallDir $ExeName

Write-Host "[HJ] Downloading $ExeName..." -ForegroundColor Cyan
Invoke-WebRequest -Uri $Url -OutFile $DestExe -UseBasicParsing
Unblock-File -Path $DestExe -ErrorAction SilentlyContinue

# Create Desktop shortcut
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "HJ Command Deck.lnk"
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $DestExe
$Shortcut.WorkingDirectory = $InstallDir
$Shortcut.Description = "HJ COMMAND DECK v4.2 PRO - Unified Offline SOC Platform"
$Shortcut.Save()

Write-Host "[HJ] Installed to $DestExe and created Desktop shortcut." -ForegroundColor Green
Start-Process -FilePath $DestExe
